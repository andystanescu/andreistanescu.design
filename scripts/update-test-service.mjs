import { createServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { readFileSync, statSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { Readable } from "node:stream";
import { createTestService } from "../src/platform/updates/testService.ts";
import { createRenderUpdateRunner } from "./render-update-runner.mjs";

function required(name) { const value = process.env[name]?.trim(); if (!value) throw new Error(`${name} is required.`); return value; }
function readBounded(path, max) { const stat = statSync(path); if (!stat.isFile() || stat.size < 1 || stat.size > max) throw new Error("Invalid service configuration file."); return readFileSync(path); }
function baselineUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error("Invalid Core baseline HTTPS URL."); }
  if (url.protocol !== "https:" || url.username || url.password || url.hash) throw new Error("The baseline URL must use HTTPS without embedded credentials or a fragment.");
  return url;
}
async function downloadBaseline(url) {
  const limit = 50 * 1024 * 1024;
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(30_000) })
    .catch(() => { throw new Error("Could not retrieve the configured Core baseline."); });
  if (!response.ok || !response.body) throw new Error("Could not retrieve the configured Core baseline.");
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > limit) throw new Error("Configured baseline exceeds 50 MiB.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}
function catalogResolver(path) {
  const catalog = JSON.parse(readBounded(path, 1024 * 1024).toString("utf8"));
  if (catalog.format !== 1 || !catalog.baselines || Array.isArray(catalog.baselines) || typeof catalog.baselines !== "object") throw new Error("Invalid Core baseline catalog.");
  const entries = new Map();
  for (const [version, record] of Object.entries(catalog.baselines)) {
    if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)
      || !record || typeof record.url !== "string" || typeof record.sha256 !== "string"
      || !/^[a-f0-9]{64}$/.test(record.sha256) || !record.signature || typeof record.signature !== "object") throw new Error("Invalid Core baseline catalog entry.");
    entries.set(version, { ...record, url: baselineUrl(record.url) });
  }
  if (!entries.size) throw new Error("The Core baseline catalog is empty.");
  return async (version) => {
    const record = entries.get(version);
    if (!record) return null;
    return { baseline: await downloadBaseline(record.url), baselineHash: record.sha256, baselineEnvelope: record.signature };
  };
}
const catalogPath = process.env.UPDATE_TEST_BASELINE_CATALOG_FILE?.trim();
const baselineConfig = catalogPath ? { resolveBaseline: catalogResolver(catalogPath) } : {
  baseline: process.env.UPDATE_TEST_BASELINE_URL
    ? await downloadBaseline(baselineUrl(required("UPDATE_TEST_BASELINE_URL")))
    : readBounded(required("UPDATE_TEST_BASELINE_FILE"), 50 * 1024 * 1024),
  baselineEnvelope: JSON.parse(process.env.UPDATE_TEST_BASELINE_SIGNATURE_JSON
    || readBounded(required("UPDATE_TEST_BASELINE_SIGNATURE_FILE"), 32768).toString("utf8")),
  baselineHash: required("UPDATE_TEST_BASELINE_SHA256"),
};
const token = required("UPDATE_TEST_SERVICE_TOKEN");
const run = process.env.UPDATE_TEST_RENDER_CLI ? createRenderUpdateRunner({
  cli: required("UPDATE_TEST_RENDER_CLI"),
  group: required("UPDATE_TEST_RENDER_GROUP"),
  image: required("UPDATE_TEST_RENDER_IMAGE"),
}) : undefined;
const db = new DatabaseSync(required("UPDATE_TEST_SERVICE_DB"));
db.exec("PRAGMA busy_timeout = 5000");
const handler = createTestService({
  token,
  ...baselineConfig,
  baselineKey: required("UPDATE_TEST_BASELINE_PUBLIC_KEY").replace(/\\n/g, "\n"),
  updateKey: required("UPDATE_TRUSTED_PUBLIC_KEY").replace(/\\n/g, "\n"),
  nodeVersion: run ? required("UPDATE_TEST_RENDER_NODE_VERSION") : process.versions.node,
  db,
  run,
});
const onRender = process.env.RENDER === "true";
const port = Number(process.env.UPDATE_TEST_SERVICE_PORT || (onRender ? process.env.PORT : "4010"));
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid service port.");
const certificate = process.env.UPDATE_TEST_TLS_CERT_FILE;
const privateKey = process.env.UPDATE_TEST_TLS_KEY_FILE;
if (Boolean(certificate) !== Boolean(privateKey)) throw new Error("Configure both TLS files or use a TLS reverse proxy.");
const handleRequest = async (incoming, outgoing) => {
  if (incoming.method === "GET" && incoming.url === "/healthz") {
    outgoing.writeHead(200, { "content-type": "text/plain", "cache-control": "no-store" });
    outgoing.end("ok");
    return;
  }
  try {
    const method = incoming.method || "GET";
    const request = new Request(`http://127.0.0.1:${port}${incoming.url || "/"}`, { method, headers: incoming.headers, ...(method === "POST" ? { body: Readable.toWeb(incoming), duplex: "half" } : {}) });
    const response = await handler(request);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch { outgoing.writeHead(500, { "content-type": "application/json", "cache-control": "no-store" }); outgoing.end('{"error":"Service request failed."}'); }
};
const server = certificate && privateKey
  ? createHttpsServer({ cert: readBounded(certificate, 64 * 1024), key: readBounded(privateKey, 64 * 1024) }, handleRequest)
  : createServer(handleRequest);
const host = onRender ? "0.0.0.0" : "127.0.0.1";
server.listen(port, host, () => process.stdout.write(`Update test service listening on ${host}:${port}. Render runner ${run ? "enabled" : "disabled"}.\n`));
