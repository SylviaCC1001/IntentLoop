import type { Element, ElementContent, Root } from "hast";
import type { CommentAnchor } from "@/lib/db/schema";

const commentable = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "blockquote", "pre", "table"]);
const tableStructure = new Set(["table", "thead", "tbody", "tfoot", "tr"]);

type Span = { start: number; end: number };
type Highlight = Span & { id: string };

// Index the same text that DOM Range offsets count. Keep line-N IDs for saved reviews.
export function markdownCommentAnchors(comments: { id: string; anchorData: CommentAnchor }[]) {
  return (tree: Root) => {
    const blocks = new Map<string, Span>();
    const runs: { parent: Element; index: number; value: string; start: number }[] = [];
    let offset = 0;

    function indexText(parent: Root | Element, allowMarks = true) {
      const start = offset;
      parent.children.forEach((child, index) => {
        if (child.type === "element") {
          const classes = child.properties.className;
          const generatedContent = child.tagName === "math" || child.tagName === "svg" ||
            (Array.isArray(classes) && classes.includes("language-mermaid"));
          indexText(child, allowMarks && !generatedContent);
        } else if (child.type === "text") {
          // React Markdown omits formatting whitespace between table rows and cells.
          if (parent.type === "element" && tableStructure.has(parent.tagName) && !child.value.trim()) return;
          if (allowMarks && comments.length && parent.type === "element" && child.value.trim()) {
            runs.push({ parent, index, value: child.value, start: offset });
          }
          offset += child.value.length;
        }
      });
      if (parent.type !== "element" || !parent.position || !commentable.has(parent.tagName)) return;
      const id = `line-${parent.position.start.line}`;
      // A paragraph and its enclosing list item or quote can start on the same line.
      if (blocks.has(id)) return;
      blocks.set(id, { start, end: offset });
      parent.properties.dataCommentAnchor = id;
    }

    indexText(tree);
    const highlights: Highlight[] = [];
    for (const { id, anchorData: anchor } of comments) {
      if (anchor.type !== "element" || anchor.kind !== "selection" || !anchor.blockId ||
          anchor.startOffset === undefined || anchor.endOffset === undefined) continue;
      const first = blocks.get(anchor.blockId);
      const last = blocks.get(anchor.endBlockId ?? anchor.blockId);
      if (!first || !last) continue;
      const start = first.start + anchor.startOffset;
      const end = Math.min(last.start + anchor.endOffset, last.end);
      if (start < end) highlights.push({ id, start, end });
    }
    highlights.sort((a, b) => a.start - b.start);

    let next = 0;
    let active: Highlight[] = [];
    // Splice in reverse after indexing so sibling text positions remain stable.
    const changes: { parent: Element; index: number; parts: ElementContent[] }[] = [];
    for (const { parent, index, value, start } of runs) {
      const end = start + value.length;
      active = active.filter((range) => range.end > start);
      while (next < highlights.length && highlights[next].start < end) {
        const range = highlights[next++];
        if (range.end > start) active.push(range);
      }
      if (!active.length) continue;
      const parts: ElementContent[] = [];
      let cursor = 0;
      for (const range of active) {
        const from = Math.max(cursor, range.start - start);
        const to = Math.min(value.length, range.end - start);
        if (from >= to) continue;
        if (from > cursor) parts.push({ type: "text", value: value.slice(cursor, from) });
        parts.push({
          type: "element", tagName: "mark",
          properties: { dataSelectionCommentMark: "true", dataCommentId: range.id },
          children: [{ type: "text", value: value.slice(from, to) }],
        });
        cursor = to;
      }
      if (cursor < value.length) parts.push({ type: "text", value: value.slice(cursor) });
      changes.push({ parent, index, parts });
    }
    for (const { parent, index, parts } of changes.reverse()) {
      parent.children.splice(index, 1, ...parts);
    }
  };
}
