"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { MessageSquareText } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import MarkdownPreview from "@/components/MarkdownPreview";
import ReviewCommentsPanel, {
  type CommentAnchor,
  type ReviewComment,
} from "@/components/ReviewCommentsPanel";

type MarkdownReviewWorkspaceProps = {
  documentId: string;
  content: string;
  versionId: string | null;
  comments: ReviewComment[];
  canComment: boolean;
};

const desktopQuery = "(min-width: 1024px)";

function subscribeToLayout(notify: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

export default function MarkdownReviewWorkspace({
  documentId,
  content,
  versionId,
  comments,
  canComment,
}: MarkdownReviewWorkspaceProps) {
  const [selectedAnchor, setSelectedAnchor] =
    useState<CommentAnchor | null>(null);
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const desktop = useSyncExternalStore(subscribeToLayout, () => window.matchMedia(desktopQuery).matches, () => true);

  const openSelectionComments = useMemo(
    () =>
      comments.filter(
        (comment) =>
          comment.anchorData.type === "element" &&
          comment.anchorData.kind === "selection" &&
          comment.status === "open"
      ),
    [comments]
  );

  function selectAnchor(anchor: CommentAnchor, commentId?: string) {
    if (!canComment) return;
    if (desktop) setPanelOpen(true);
    else setSheetOpen(true);
    if (commentId) {
      setActiveCommentId(commentId);
      setSelectedAnchor(null);
      window.setTimeout(() => {
        document.getElementById(`review-comment-${commentId}`)?.scrollIntoView({
          block: "nearest",
        });
      }, 0);
      return;
    }

    setActiveCommentId(null);
    setSelectedAnchor(anchor);
    window.setTimeout(() => document.getElementById("comment-body")?.focus({ preventScroll: true }), 0);
  }

  if (!canComment) {
    return (
      <section
        data-markdown-readonly-preview="true"
        className="min-w-0 rounded-lg border border-border bg-card"
      >
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-sm font-medium">文档预览</h2>
          <p className="text-xs text-muted-foreground">只读渲染视图</p>
        </div>
        <article className="mx-auto min-h-[680px] max-w-4xl px-4 py-5 sm:px-7 lg:px-9">
          <MarkdownPreview content={content} />
        </article>
      </section>
    );
  }

  const panel = (
    <ReviewCommentsPanel
      documentId={documentId}
      versionId={versionId}
      comments={openSelectionComments}
      selectedAnchor={selectedAnchor}
      activeCommentId={activeCommentId}
      onCollapse={() => desktop ? setPanelOpen(false) : setSheetOpen(false)}
      onFinishDraft={() => {
        setSelectedAnchor(null);
        setSheetOpen(false);
      }}
      className="max-h-full overflow-hidden rounded-lg"
    />
  );
  const openButton = (
    <button
      type="button"
      onClick={() => desktop ? setPanelOpen(true) : setSheetOpen(true)}
      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm shadow-sm hover:bg-muted"
      aria-label="展开注释"
      title="展开注释"
    >
      <MessageSquareText size={16} />
      <span className="lg:hidden">注释</span>
      {openSelectionComments.length > 0 && <span>{openSelectionComments.length}</span>}
    </button>
  );

  return (
    <div
      className={`grid items-start gap-3 ${
        panelOpen ? "lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22vw)]" : "lg:grid-cols-[minmax(0,1fr)_auto]"
      }`}
    >
      <section className="min-w-0 rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h2 className="text-sm font-medium">评审预览</h2>
            <p className="text-xs text-muted-foreground">
              选中文字后添加注释。
            </p>
          </div>
          <span className="rounded border border-border px-2 py-1 text-xs text-muted-foreground">
            {openSelectionComments.length} 条待处理
          </span>
        </div>

        <article className="mx-auto min-h-[680px] max-w-4xl px-4 py-5 sm:px-7 lg:px-9">
          <MarkdownPreview
            content={content}
            selectionComments={openSelectionComments}
            onSelectCommentAnchor={selectAnchor}
          />
        </article>
      </section>

      {desktop ? (
        <aside className="sticky top-3 flex max-h-[calc(100dvh-1.5rem)] flex-col">
          {panelOpen ? panel : openButton}
        </aside>
      ) : (
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <div className="fixed bottom-4 right-4 z-20">
            <SheetTrigger asChild>{openButton}</SheetTrigger>
          </div>
          <SheetContent
            side="bottom"
            aria-describedby={undefined}
            className="max-h-[75dvh] gap-0 rounded-t-lg [&>button:last-child]:hidden"
            onOpenAutoFocus={(event) => {
              const input = document.getElementById("comment-body");
              if (input) {
                event.preventDefault();
                input.focus({ preventScroll: true });
              }
            }}
          >
            <SheetTitle className="sr-only">评审注释</SheetTitle>
            {panel}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
