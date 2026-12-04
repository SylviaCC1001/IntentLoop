import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { ArrowLeft, Info } from "lucide-react";
import { requirePageAuth } from "@/lib/auth";
import {
  canModifySolutions,
  canParticipateInReview,
} from "@/lib/auth/permissions";
import { schema, type TenantDatabase } from "@/lib/db";
import { getRequestContext } from "@/lib/tenants/server";
import { recordProjectRead } from "@/lib/project-reads";
import MarkdownEditor from "@/components/MarkdownEditor";
import MarkdownReviewWorkspace from "@/components/MarkdownReviewWorkspace";
import PrototypeSandbox from "@/components/PrototypeSandbox";
import ResizableJointReviewLayout from "@/components/ResizableJointReviewLayout";
import VersionHistoryPanel from "@/components/VersionHistoryPanel";
import ReviewModeMenu from "@/components/ReviewModeMenu";
import ToolbarDisclosure from "@/components/ToolbarDisclosure";
import { prototypeModeHref } from "@/lib/solution-review/links";

const statusLabels: Record<string, string> = {
  draft: "草稿",
  reviewing: "评审中",
  published: "已发布",
  archived: "已归档",
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getOpenReviewComments(db: TenantDatabase, documentId: string, versionId: string) {
  const { comments, users } = schema;
  return db.select({
    id: comments.id,
    body: comments.body,
    status: comments.status,
    anchorType: comments.anchorType,
    anchorData: comments.anchorData,
    createdAt: comments.createdAt,
    author: { displayName: users.displayName, avatarColor: users.avatarColor },
  })
    .from(comments)
    .leftJoin(users, eq(users.id, comments.createdBy))
    .where(and(eq(comments.documentId, documentId), eq(comments.versionId, versionId), eq(comments.status, "open")))
    .orderBy(desc(comments.createdAt))
    .all()
    .map((comment) => ({ ...comment, createdAt: comment.createdAt.toISOString() }));
}

function prototypeSrc(storagePath: string | null | undefined) {
  if (!storagePath) return "";
  const normalized = storagePath.startsWith("prototypes/")
    ? storagePath.slice("prototypes/".length)
    : storagePath;
  return `/proto/${normalized}`;
}

export default async function DocumentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ mode?: string; version?: string }>;
}) {
  const { id } = await params;
  const query = searchParams ? await searchParams : {};
  const currentUser = await requirePageAuth();
  const { db } = await getRequestContext();
  const canModify = currentUser ? canModifySolutions(currentUser) : false;
  const canReview = currentUser ? canParticipateInReview(currentUser) : false;
  const document = db
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.id, id))
    .get();

  if (!document) {
    notFound();
  }

  const isPrototypeDocument = document.type === "html" || document.type === "html-zip";
  const requestedMode =
    query.mode === "joint" && isPrototypeDocument
      ? "joint"
      : query.mode === "review" || query.mode === "preview"
        ? "review"
        : isPrototypeDocument
          ? "preview"
          : "edit";
  const mode =
    !canReview && isPrototypeDocument && requestedMode !== "preview"
      ? "preview"
      : !canModify && document.type === "md" && requestedMode === "edit"
        ? "review"
        : requestedMode;

  const project = db
    .select()
    .from(schema.projects)
    .where(eq(schema.projects.id, document.projectId))
    .get();
  if (currentUser && project) {
    recordProjectRead(db, project.id, currentUser.id);
  }
  const projectDocuments = db
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.projectId, document.projectId))
    .orderBy(desc(schema.documents.updatedAt))
    .all();
  const linkedPrdDocument = isPrototypeDocument
    ? projectDocuments.find((item) => item.type === "md") ?? null
    : document.type === "md"
      ? document
      : null;
  const linkedPrototypeDocument = isPrototypeDocument
    ? document
    : projectDocuments.find((item) => item.type === "html" || item.type === "html-zip") ?? null;
  const linkedPrdVersion = linkedPrdDocument?.currentVersionId
    ? db
        .select()
        .from(schema.versions)
        .where(and(eq(schema.versions.id, linkedPrdDocument.currentVersionId), eq(schema.versions.documentId, linkedPrdDocument.id)))
        .get()
    : null;
  const currentVersion = document.currentVersionId
    ? db
        .select()
        .from(schema.versions)
        .where(eq(schema.versions.id, document.currentVersionId))
        .get()
    : null;
  const content = currentVersion?.content ?? "";
  const versions = db
    .select()
    .from(schema.versions)
    .where(eq(schema.versions.documentId, document.id))
    .orderBy(desc(schema.versions.createdAt))
    .all();
  const selectedVersion =
    (isPrototypeDocument || mode === "review") && query.version
      ? versions.find((version) => version.id === query.version) ?? currentVersion
      : currentVersion;
  const reviewingPrd = (document.type === "md" && mode === "review") || mode === "joint";
  const reviewedPrdVersion = mode === "joint" ? linkedPrdVersion : selectedVersion;
  const openSelectionComments = canReview && reviewingPrd && linkedPrdDocument && reviewedPrdVersion
    ? getOpenReviewComments(db, linkedPrdDocument.id, reviewedPrdVersion.id).filter(
        ({ anchorData }) => anchorData.type === "element" && anchorData.kind === "selection"
      )
    : [];
  const openPrototypeComments = canReview && isPrototypeDocument && mode !== "preview" && selectedVersion
    ? getOpenReviewComments(db, document.id, selectedVersion.id).filter(
        ({ anchorData }) => anchorData.type === "element" &&
          (anchorData.kind === "prototype-rect" || anchorData.kind === "prototype-element")
      )
    : [];
  const protoSrc = prototypeSrc(selectedVersion?.storagePath);
  const backLabel = project ? `返回 ${project.name}` : "返回需求方案";
  const showReviewMenu = canReview && (mode === "joint" || mode === "review") &&
    (document.type === "md" || isPrototypeDocument);

  return (
    <div className={`min-w-0 px-3 pb-4 pt-2 sm:px-4 ${isPrototypeDocument && mode === "preview" ? "flex h-full flex-col gap-3" : mode === "joint" ? "flex flex-col gap-3 lg:h-dvh" : "space-y-3"}`}>
      <header data-document-toolbar="compact" className="relative flex min-w-0 shrink-0 items-center gap-1.5 border-b border-border pb-2 sm:gap-2">
        <Link
          href={`/solutions/${document.projectId}${query.version && selectedVersion ? `?${isPrototypeDocument ? "prototypeVersion" : "prdVersion"}=${selectedVersion.id}` : ""}`}
          aria-label={backLabel}
          title={backLabel}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft size={17} />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight sm:text-lg" title={document.title}>
          {document.title}
        </h1>
        <ToolbarDisclosure
          label="文档信息"
          trigger={<><Info size={15} /><span className="hidden sm:inline">文档信息</span></>}
          triggerClassName="h-8 w-8 text-xs text-muted-foreground hover:bg-muted hover:text-foreground sm:w-auto sm:px-2"
          panelClassName="w-72 max-w-full p-3 sm:max-w-none"
        >
          <p className="break-words text-sm font-medium">{document.title}</p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
            <dt className="text-muted-foreground">格式</dt><dd>{document.type.toUpperCase()}</dd>
            <dt className="text-muted-foreground">状态</dt><dd>{statusLabels[document.status]}</dd>
            <dt className="text-muted-foreground">优先级</dt><dd>{document.priority}</dd>
            <dt className="text-muted-foreground">更新于</dt><dd>{formatDate(document.updatedAt)}</dd>
          </dl>
          {document.description && (
            <p className="mt-3 whitespace-pre-wrap break-words border-t border-border pt-2 text-sm text-muted-foreground">
              {document.description}
            </p>
          )}
        </ToolbarDisclosure>
        {showReviewMenu && (
          <ReviewModeMenu
            prdId={linkedPrdDocument?.id}
            prototypeId={linkedPrototypeDocument?.id}
            prototypeVersionId={isPrototypeDocument ? selectedVersion?.id : linkedPrototypeDocument?.currentVersionId}
            active={document.type === "md" ? "prd" : mode === "joint" ? "joint" : "prototype"}
          />
        )}
      </header>

      {document.type === "md" && mode === "edit" && (
        <>
          <MarkdownEditor documentId={document.id} initialContent={content} />
          <VersionHistoryPanel
            documentId={document.id}
            currentVersionId={document.currentVersionId}
            canRollback={canModify}
            versions={versions.map((version) => ({
              id: version.id,
              message: version.message,
              size: version.size,
              createdAt: version.createdAt.toISOString(),
              isCurrent: version.id === document.currentVersionId,
              hasTextContent: Boolean(version.content),
            }))}
          />
        </>
      )}

      {document.type === "md" && mode === "review" && (
        <MarkdownReviewWorkspace
          key={selectedVersion?.id ?? document.id}
          documentId={document.id}
          content={selectedVersion?.content ?? ""}
          versionId={selectedVersion?.id ?? null}
          comments={openSelectionComments}
          canComment={canReview}
        />
      )}

      {isPrototypeDocument && mode === "preview" && (
        <PrototypeSandbox
          documentId={document.id}
          title={document.title}
          mode="preview"
          selectedVersionId={selectedVersion?.id ?? null}
          selectedVersionSize={selectedVersion?.size ?? null}
          previewUrl={protoSrc}
          previewHtml={selectedVersion?.content ?? ""}
          comments={[]}
          defaultCommentPanelOpen={false}
          canSaveHtmlVersion={false}
          canEditHtmlText={false}
          versions={versions.map((version) => ({
            id: version.id,
            message: version.message,
            size: version.size,
            createdAt: version.createdAt.toISOString(),
            isCurrent: version.id === document.currentVersionId,
            href: prototypeModeHref(document.id, "preview", version.id),
          }))}
        />
      )}

      {isPrototypeDocument && mode === "review" && (
        <>
          <PrototypeSandbox
            documentId={document.id}
            title={document.title}
            mode="review"
            selectedVersionId={selectedVersion?.id ?? null}
            selectedVersionSize={selectedVersion?.size ?? null}
            previewUrl={protoSrc}
            previewHtml={selectedVersion?.content ?? ""}
            comments={openPrototypeComments}
            canEditHtmlText={canModify}
            canSaveHtmlVersion={canModify && document.type === "html"}
            versions={versions.map((version) => ({
              id: version.id,
              message: version.message,
              size: version.size,
              createdAt: version.createdAt.toISOString(),
              isCurrent: version.id === document.currentVersionId,
              href: prototypeModeHref(document.id, "review", version.id),
            }))}
          />
          <VersionHistoryPanel
            documentId={document.id}
            currentVersionId={document.currentVersionId}
            canRollback={canModify}
            versions={versions.map((version) => ({
              id: version.id,
              message: version.message,
              size: version.size,
              createdAt: version.createdAt.toISOString(),
              isCurrent: version.id === document.currentVersionId,
              hasTextContent: Boolean(version.content),
            }))}
          />
        </>
      )}

      {isPrototypeDocument && mode === "joint" && (
        <ResizableJointReviewLayout
          prd={linkedPrdDocument && (
            <MarkdownReviewWorkspace
              key={linkedPrdVersion?.id ?? linkedPrdDocument.id}
              jointTitle={linkedPrdDocument.title}
              documentId={linkedPrdDocument.id}
              versionId={linkedPrdVersion?.id ?? null}
              content={linkedPrdVersion?.content ?? ""}
              comments={openSelectionComments}
              canComment={canReview && Boolean(linkedPrdVersion)}
            />
          )}
        >
          <PrototypeSandbox
            inJointReview
            documentId={document.id}
            title={document.title}
            mode="review"
            selectedVersionId={selectedVersion?.id ?? null}
            selectedVersionSize={selectedVersion?.size ?? null}
            previewUrl={protoSrc}
            previewHtml={selectedVersion?.content ?? ""}
            comments={openPrototypeComments}
            defaultCommentPanelOpen={false}
            canEditHtmlText={canModify}
            canSaveHtmlVersion={canModify && document.type === "html"}
            versions={versions.map((version) => ({
              id: version.id,
              message: version.message,
              size: version.size,
              createdAt: version.createdAt.toISOString(),
              isCurrent: version.id === document.currentVersionId,
              href: prototypeModeHref(document.id, "joint", version.id),
            }))}
          />
        </ResizableJointReviewLayout>
      )}

      {document.type === "appendix" && (
        <section className="rounded-lg border border-border bg-card p-6">
          <h2 className="text-sm font-medium">附录说明</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            附录文件在需求方案详情页聚合展示和下载，不进入原型沙盘。
          </p>
        </section>
      )}
    </div>
  );
}
