"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { markdownCommentAnchors } from "@/lib/comments/markdown";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import type {
  CommentAnchor,
  ReviewComment,
} from "@/components/ReviewCommentsPanel";

type MarkdownPreviewProps = {
  content: string;
  selectionComments?: ReviewComment[];
  onSelectCommentAnchor?: (anchor: CommentAnchor, commentId?: string) => void;
};

type MermaidDiagramProps = {
  chart: string;
};

type SelectionDraft = {
  anchor: CommentAnchor;
  top: number;
  left: number;
};

function MermaidDiagram({ chart }: MermaidDiagramProps) {
  const reactId = useId();
  const [svg, setSvg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function renderDiagram() {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "default",
        });

        const id = `mermaid-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
        const result = await mermaid.render(id, chart);
        if (!cancelled) {
          setSvg(result.svg);
          setError("");
        }
      } catch {
        if (!cancelled) {
          setSvg("");
          setError("Mermaid 图表渲染失败");
        }
      }
    }

    renderDiagram();

    return () => {
      cancelled = true;
    };
  }, [chart, reactId]);

  return (
    <div
      data-mermaid-diagram="true"
      className="my-4 overflow-x-auto rounded-md border border-border bg-background p-3"
    >
      {svg ? (
        <div
          className="mermaid-diagram"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : error ? (
        <pre className="text-sm text-red-600">{error}</pre>
      ) : (
        <pre className="text-sm text-muted-foreground">Mermaid 图表加载中...</pre>
      )}
    </div>
  );
}

function textHash(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash.toString(16);
}

function selectorForBlock(blockId: string) {
  return `[data-comment-anchor="${blockId.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"]`;
}

function closestCommentBlock(node: Node | null, root: HTMLElement) {
  const element =
    node instanceof Element ? node : node?.parentElement ?? null;
  const block = element?.closest<HTMLElement>("[data-comment-anchor]");
  return block && root.contains(block) ? block : null;
}

function offsetInBlock(block: HTMLElement, container: Node, offset: number) {
  const range = document.createRange();
  range.selectNodeContents(block);
  range.setEnd(container, offset);
  return range.toString().length;
}

function readSelection(root: HTMLElement): SelectionDraft | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  const start = closestCommentBlock(range.startContainer, root);
  const end = closestCommentBlock(range.endContainer, root);
  const blockId = start?.dataset.commentAnchor;
  const endBlockId = end?.dataset.commentAnchor;
  if (!start || !end || !blockId || !endBlockId) return null;

  const selectedText = selection.toString();
  const preview = selectedText.replace(/\s+/g, " ").trim().slice(0, 80);
  if (!preview) return null;

  // Place the action at the visible end of the selection, including reverse drags.
  const edge = range.cloneRange();
  const backward = selection.focusNode === range.startContainer && selection.focusOffset === range.startOffset;
  edge.collapse(backward);
  const rect = edge.getClientRects()[0] ?? range.getBoundingClientRect();
  const rootRect = root.getBoundingClientRect();
  const pane = root.closest("[data-prd-scroll-area]")?.getBoundingClientRect();
  const leftEdge = Math.max(0, pane?.left ?? 0);
  const rightEdge = Math.min(window.innerWidth, pane?.right ?? window.innerWidth);
  const topEdge = Math.max(0, pane?.top ?? 0);
  const bottomEdge = Math.min(window.innerHeight, pane?.bottom ?? window.innerHeight);
  const center = Math.min(rightEdge - 48, Math.max(leftEdge + 48, rect.left));
  const preferredTop = rect.top >= topEdge + 42 ? rect.top - 38 : rect.bottom + 4;
  const top = Math.max(topEdge + 4, Math.min(bottomEdge - 38, preferredTop));
  return {
    anchor: {
      type: "element",
      kind: "selection",
      selector: selectorForBlock(blockId),
      blockId,
      ...(start !== end && { endBlockId }),
      textHash: textHash(start.textContent || ""),
      selectedText,
      startOffset: offsetInBlock(start, range.startContainer, range.startOffset),
      endOffset: offsetInBlock(end, range.endContainer, range.endOffset),
      preview,
    },
    top: top - rootRect.top,
    left: center - rootRect.left,
  };
}

const markdownComponents: Components = {
  table({ children, node: _node, ...rest }) {
    void _node;
    return <div className="overflow-x-auto"><table {...rest}>{children}</table></div>;
  },
  code({ children, className, node: _node, ...rest }) {
    void _node;
    if (className?.split(" ").includes("language-mermaid")) {
      return <MermaidDiagram chart={String(children).replace(/\n$/, "")} />;
    }
    return <code className={className} {...rest}>{children}</code>;
  },
};
const noComments: ReviewComment[] = [];

export default function MarkdownPreview({
  content,
  selectionComments = noComments,
  onSelectCommentAnchor,
}: MarkdownPreviewProps) {
  const previewRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<SelectionDraft | null>(null);
  const interactive = Boolean(onSelectCommentAnchor);
  const markdown = useMemo(() => (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[
        rehypeKatex,
        [rehypeHighlight, { detect: false, ignoreMissing: true }],
        ...(interactive ? [() => markdownCommentAnchors(selectionComments)] : []),
      ]}
      components={markdownComponents}
    >
      {content || "暂无内容"}
    </ReactMarkdown>
  ), [content, interactive, selectionComments]);

  useEffect(() => {
    const root = previewRef.current;
    if (!interactive || !root) return;
    const capture = () => setDraft(readSelection(root));
    document.addEventListener("selectionchange", capture);
    return () => document.removeEventListener("selectionchange", capture);
  }, [interactive]);

  return (
    <div className="relative">
      <div
        ref={previewRef}
        data-selection-comment-root="true"
        className="prose-prd max-w-none"
        onClick={(event) => {
          const mark = (event.target as Element).closest<HTMLElement>("mark[data-comment-id]");
          if (!mark || !window.getSelection()?.isCollapsed) return;
          const comment = selectionComments.find((item) => item.id === mark.dataset.commentId);
          if (comment) onSelectCommentAnchor?.(comment.anchorData, comment.id);
        }}
      >
        {markdown}
      </div>
      {draft && (
        <button
          type="button"
          data-selection-comment-action="true"
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => {
            onSelectCommentAnchor?.(draft.anchor);
            window.getSelection()?.removeAllRanges();
            setDraft(null);
          }}
          className="absolute z-20 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-3 py-1.5 text-xs font-medium text-background shadow-lg"
          style={{ left: draft.left, top: draft.top }}
        >
          添加注释
        </button>
      )}
    </div>
  );
}
