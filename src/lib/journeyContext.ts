const countryNames = new Intl.DisplayNames(["en-GB"], { type: "region", fallback: "none" });

/** Keep only a country-level provider value; unknown or malformed values stay unavailable. */
export function normalizeJourneyCountry(value: string | null | undefined): string {
  const code = (value || "").trim().toUpperCase();
  if (code === "UK") return "GB";
  if (!/^[A-Z]{2}$/.test(code) || ["EU", "EZ", "UN", "XA", "XB", "ZZ"].includes(code)) return "";
  // Avoid assigning obsolete regions to one of several successor countries.
  if (new Intl.Locale("und-" + code).region !== code) return "";
  return countryNames.of(code) ? code : "";
}

export function journeyCountryFromHeaders(headers: Headers): string {
  for (const name of ["cf-ipcountry", "x-vercel-ip-country", "x-country"]) {
    const code = normalizeJourneyCountry(headers.get(name));
    if (code) return code;
  }
  return "";
}

export { normalizeJourneySource } from "./acquisition.ts";

export function displayJourneyCountry(value: string | null | undefined): string {
  const code = normalizeJourneyCountry(value);
  if (!code) return "Country unavailable";
  return countryNames.of(code) ?? "Country unavailable";
}
