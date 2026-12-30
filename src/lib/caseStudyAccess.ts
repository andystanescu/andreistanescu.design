import { createHmac, timingSafeEqual } from "crypto";
import { getSessionSecret } from "@/lib/auth";

export function caseStudyAccessCookieName(slug: string) {
  return `conscept_case_access_${Buffer.from(slug).toString("base64url")}`;
}

function signature(slug: string, hashes: string[]) {
  return createHmac("sha256", getSessionSecret()).update(`${slug}:${hashes.join("|")}`).digest("base64url");
}

export const accessLifetime = 30 * 24 * 60 * 60;

export function passwordEntries(raw: string) {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry, index) => {
      const hash = typeof entry === "string" ? entry : entry?.hash;
      if (typeof hash !== "string" || !hash) return [];
      const name = typeof entry?.name === "string" ? entry.name.trim() : "";
      return [{ hash, name: name || "Password " + (index + 1) }];
    });
  } catch { return []; }
}

export function accessReference(slug: string, hash: string) {
  return createHmac("sha256", getSessionSecret()).update(JSON.stringify(["study-label", slug, hash])).digest("base64url");
}

function signAccess(slug: string, hashes: string[], payload: string) {
  return createHmac("sha256", getSessionSecret()).update(JSON.stringify(["study-access", slug, hashes, payload])).digest("base64url");
}

export function createCaseStudyAccessToken(slug: string, hashes: string[], reference: string) {
  const payload = reference + "." + (Date.now() + accessLifetime * 1000);
  return payload + "." + signAccess(slug, hashes, payload);
}

function matches(value: string, expected: string) {
  const actual = Buffer.from(value);
  const wanted = Buffer.from(expected);
  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}

export function rememberedReference(token: string, slug: string, hashes: string[]) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [reference, expiry, mac] = parts;
  if (!/^\d+$/.test(expiry) || Number(expiry) <= Date.now()) return null;
  if (!matches(mac, signAccess(slug, hashes, reference + "." + expiry))) return null;
  return hashes.some(hash => accessReference(slug, hash) === reference) ? reference : null;
}

export function verifyCaseStudyAccessToken(token: string | undefined, slug: string, hashes: string[]) {
  if (!token || !hashes.length) return false;
  // Existing anonymous grants remain usable until the browser drops them.
  return token.includes(".") ? Boolean(rememberedReference(token, slug, hashes)) : matches(token, signature(slug, hashes));
}
