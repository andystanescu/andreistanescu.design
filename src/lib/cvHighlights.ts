export type CvPurpose = { id: string; name: string };
export type CvHighlight = { id: string; text: string; purposeIds: string[] };

const validId = (value: unknown): value is string => typeof value === "string" && /^[a-zA-Z0-9-]{1,64}$/.test(value);

export function parseCvPurposes(value: unknown): CvPurpose[] {
  if (!Array.isArray(value) || value.length > 100) throw new Error("Invalid purposes.");
  const ids = new Set<string>();
  const names = new Set<string>();
  return value.map((item: unknown) => {
    if (!item || typeof item !== "object") throw new Error("Invalid purpose.");
    const { id, name } = item as Record<string, unknown>;
    if (!validId(id) || typeof name !== "string" || !name.trim() || name.trim().length > 100 || ids.has(id) || names.has(name.trim().toLowerCase())) throw new Error("Purpose names must be unique and contain 1–100 characters.");
    ids.add(id); names.add(name.trim().toLowerCase());
    return { id, name: name.trim() };
  });
}

export function parseCvHighlights(value: unknown): CvHighlight[] {
  if (!Array.isArray(value) || value.length > 200) throw new Error("Invalid highlights.");
  const ids = new Set<string>();
  return value.map((item: unknown) => {
    if (!item || typeof item !== "object") throw new Error("Invalid highlight.");
    const { id, text, purposeIds } = item as Record<string, unknown>;
    if (!validId(id) || ids.has(id) || typeof text !== "string" || text.length > 5000 || !Array.isArray(purposeIds) || purposeIds.length > 100 || !purposeIds.every(validId)) throw new Error("Invalid highlight.");
    ids.add(id);
    return { id, text: text.trim(), purposeIds: [...new Set(purposeIds)] as string[] };
  });
}

export function readCvPurposes(value: string | null | undefined): CvPurpose[] {
  try { return parseCvPurposes(JSON.parse(value || "[]")); } catch { return []; }
}

export function readCvHighlights(value: string | null | undefined): CvHighlight[] {
  try { return parseCvHighlights(JSON.parse(value || "[]")); } catch { return []; }
}
