/** Fixed campaign labels prevent arbitrary query strings entering analytics. */
const engines = {
  Google: ["google.com", "google.co.uk", "google.ca", "google.com.au", "google.co.in", "google.de", "google.fr", "google.es", "google.it", "google.nl", "google.ro", "google.ie", "google.co.jp", "google.com.br"],
  Bing: ["bing.com"],
  DuckDuckGo: ["duckduckgo.com"],
  Yahoo: ["search.yahoo.com"],
  Ecosia: ["ecosia.org"],
  Brave: ["search.brave.com"],
};
const providers = Object.keys(engines);
const campaigns = ["LinkedIn", ...providers, "Email", "Social", "Other"].map(name => "Campaign · " + name);
const labels = new Set(["LinkedIn", ...providers, "Direct", "Other sources", "Source unavailable", ...campaigns]);

function hostname(value: string) {
  return value.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
}

function provider(host: string) {
  const matches = (domain: string) => host === domain || host.endsWith("." + domain);
  if (matches("linkedin.com") || matches("lnkd.in")) return "LinkedIn";
  for (const [name, domains] of Object.entries(engines)) {
    if (domains.some(domain => host === domain || host === "m." + domain || host === "www." + domain)) return name;
  }
}

export function normalizeJourneySource(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) return "Source unavailable";
  const source = value.trim();
  if (labels.has(source)) return source;
  const host = hostname(source);
  if (host.length > 100 || !host.includes(".") || !/[a-z]/.test(host.slice(host.lastIndexOf(".") + 1)) ||
    !host.split(".").every(part => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))) return "Other sources";
  return provider(host) ?? host;
}

export function acquisitionChannel(value: unknown) {
  const source = normalizeJourneySource(value);
  if (campaigns.includes(source)) return "Campaign";
  if (providers.includes(source)) return "Search";
  if (source === "LinkedIn" || source === "Direct") return source;
  return labels.has(source) ? "Unknown" : "Referral";
}

function campaign(params: URLSearchParams) {
  const tag = (key: string) => params.get(key)?.trim().toLowerCase() || "";
  const source = tag("utm_source");
  const medium = tag("utm_medium");
  if (!source && !medium && !tag("utm_campaign")) return;
  const known = providers.find(name => name.toLowerCase() === source);
  const network = source === "linkedin" ? "LinkedIn" : provider(hostname(source));
  if (known || network) return "Campaign · " + (known || network);
  if (["email", "newsletter"].includes(medium) || ["email", "newsletter"].includes(source)) return "Campaign · Email";
  if (["social", "paid_social", "organic_social"].includes(medium)) return "Campaign · Social";
  return "Campaign · Other";
}

export function landingSource(landing: string, referrer: string) {
  try {
    const url = new URL(landing);
    const tagged = campaign(url.searchParams);
    let previous: URL | null;
    try { previous = referrer ? new URL(referrer) : null; }
    catch { return tagged ?? "Other sources"; }
    if (previous && hostname(previous.hostname) === hostname(url.hostname)) return "Direct";
    if (tagged) return tagged;
    if (!previous) return "Direct";
    if (!["http:", "https:"].includes(previous.protocol)) return "Other sources";
    return normalizeJourneySource(previous.hostname);
  } catch { return "Other sources"; }
}
