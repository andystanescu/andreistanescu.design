import test from "node:test";
import assert from "node:assert/strict";
import { acquisitionChannel, landingSource, normalizeJourneySource } from "../src/lib/acquisition.ts";
import { getSessionSource } from "../src/lib/tabSession.ts";

const site = "https://portfolio.example/work";
test("external sources use domain boundaries and discard paths, queries and fragments", () => {
  for (const [referrer, source, channel] of [
    ["https://www.linkedin.com/feed?who=abc", "LinkedIn", "LinkedIn"],
    ["https://lnkd.in/private", "LinkedIn", "LinkedIn"],
    ["https://www.google.co.uk/search?q=test", "Google", "Search"],
    ["https://www.bing.com/", "Bing", "Search"],
    ["https://duckduckgo.com/", "DuckDuckGo", "Search"],
    ["https://www.example.org/private?id=42#part", "example.org", "Referral"],
    ["https://linkedin.com.example.org", "linkedin.com.example.org", "Referral"],
    ["https://notgoogle.com", "notgoogle.com", "Referral"],
    ["https://docs.google.com", "docs.google.com", "Referral"],
    ["https://www.portfolio.example", "Direct", "Direct"],
    ["", "Direct", "Direct"],
    ["malformed", "Other sources", "Unknown"],
  ]) {
    assert.equal(landingSource(site, referrer), source);
    assert.equal(acquisitionChannel(source), channel);
  }
  assert.equal(acquisitionChannel("www.bing.com"), "Search");
  assert.equal(acquisitionChannel(undefined), "Unknown");
  for (const value of ["a..com", "https://test.org?a=b", "a@b.org", "127.0.0.1", "x".repeat(101)+".org"]) {
    assert.equal(normalizeJourneySource(value), "Other sources");
  }
});

test("entry tags override external referrers, with bounded labels only", () => {
  for (const [query, expected] of [
    ["utm_source=LinkedIn&utm_campaign=secret", "LinkedIn"],
    ["utm_source=google&utm_medium=cpc", "Google"],
    ["utm_medium=email&utm_source=private", "Email"],
    ["utm_medium=paid_social", "Social"],
    ["utm_campaign=private", "Other"],
    ["utm_source=person%40example.org", "Other"],
  ]) {
    const source = landingSource(site + "?" + query, "https://bing.com");
    assert.equal(source, "Campaign · " + expected);
    assert.equal(acquisitionChannel(source), "Campaign");
    assert.equal(normalizeJourneySource(source), source);
  }
  assert.equal(landingSource(site + "?utm_source=linkedin", site), "Direct");
  assert.equal(landingSource(site + "?utm_source=", "https://bing.com"), "Bing");
  assert.equal(landingSource(site + "?utm_medium=email", ""), "Campaign · Email");
});

test("landing attribution survives navigation and reload but expires on idle restart", async t => {
  const store = new Map();
  globalThis.sessionStorage = { getItem: k => store.get(k), setItem: (k, v) => store.set(k, v) };
  globalThis.window = { location: { href: site + "?utm_source=linkedin&utm_campaign=private" } };
  globalThis.document = { referrer: "" };
  t.after(() => { delete globalThis.sessionStorage; delete globalThis.window; delete globalThis.document; });
  assert.equal(getSessionSource("first"), "Campaign · LinkedIn");
  assert.ok(![...store.values()].join("").includes("private"));
  window.location.href = site + "?utm_source=google";
  assert.equal(getSessionSource("first"), "Campaign · LinkedIn");
  const reload = await import("../src/lib/tabSession.ts?reload");
  assert.equal(reload.getSessionSource("first"), "Campaign · LinkedIn");
  assert.equal(reload.getSessionSource("second"), "Direct");
});
