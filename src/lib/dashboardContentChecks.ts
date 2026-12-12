export function stripMarkup(value: string) { return value.replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim(); }
export function isValidSlug(value: string) { return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value); }
function isHttpUrl(value: string) { try { const url = new URL(value); return url.protocol === "http:" || url.protocol === "https:"; } catch { return false; } }
function isValidImageReference(value: string) { if (value.startsWith("//")) return false; return /^[a-z][a-z0-9+.-]*:/i.test(value) ? isHttpUrl(value) : true; }
export function metadataIssues(input: { title: string; metaTitle: string; metaDescription: string; sourceDescription: string; canonicalUrl: string; ogImage: string; thumbnail: string; cover: string }) {
  const issues: string[] = [];
  if (input.metaTitle.length > 60) issues.push("SEO title exceeds 60 characters");
  if (input.metaDescription.length > 160) issues.push("SEO description exceeds 160 characters");
  if (input.canonicalUrl && !isHttpUrl(input.canonicalUrl)) issues.push("Canonical URL is invalid · use a full http(s) URL");
  if (input.ogImage && !isValidImageReference(input.ogImage)) issues.push("Social image URL is invalid");
  if (!input.ogImage && !input.thumbnail && !input.cover) issues.push("No social sharing image or fallback is set");
  if (!(input.metaTitle || input.title).trim()) issues.push("Search title is missing");
  if (!(input.metaDescription || input.sourceDescription).trim()) issues.push("Search description is missing");
  return issues;
}
