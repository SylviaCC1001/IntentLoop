export function prototypeModeHref(
  documentId: string,
  mode: "preview" | "review" | "joint",
  versionId?: string | null
) {
  const params = new URLSearchParams({ mode });
  if (versionId) params.set("version", versionId);
  return `/docs/${documentId}?${params}`;
}
