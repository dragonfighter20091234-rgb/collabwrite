export type RevisionInput = { id: string; label: string; savedAt: string; content: object };

export function isDocumentId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{1,80}$/.test(value);
}

export function parseRevision(value: unknown): RevisionInput | null {
  if (typeof value !== "object" || value === null) return null;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.id !== "string" || candidate.id.length === 0 || candidate.id.length > 100) return null;
  if (typeof candidate.label !== "string" || candidate.label.trim().length === 0 || candidate.label.length > 100) return null;
  if (typeof candidate.savedAt !== "string" || Number.isNaN(Date.parse(candidate.savedAt))) return null;
  if (typeof candidate.content !== "object" || candidate.content === null) return null;
  return { id: candidate.id, label: candidate.label.trim(), savedAt: new Date(candidate.savedAt).toISOString(), content: candidate.content as object };
}
