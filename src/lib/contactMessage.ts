import { readCvPurposes } from "./cvHighlights";

export function buildContactMessage(message: string, companyValue: unknown, timingValue: unknown, purposeValues: unknown, storedPurposes: string | undefined): string {
  const selected = Array.isArray(purposeValues) ? new Set(purposeValues.filter((value): value is string => typeof value === "string")) : new Set<string>();
  const purposes = readCvPurposes(storedPurposes).filter((purpose) => selected.has(purpose.id)).map((purpose) => purpose.name);
  if (selected.has("__not_sure")) purposes.push("I’m not sure");
  const company = typeof companyValue === "string" ? companyValue.trim().slice(0, 200) : "";
  const timing = typeof timingValue === "string" ? timingValue.trim().slice(0, 200) : "";
  const context = [company && `Company: ${company}`, timing && `Timing: ${timing}`, purposes.length && `Interests: ${purposes.join(", ")}`].filter(Boolean).join("\n");
  return context ? `${message}\n\n${context}` : message;
}
