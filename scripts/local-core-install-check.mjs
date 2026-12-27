import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, generateKeyPairSync, randomBytes } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { createServer as httpServer } from "node:http";
import { Readable } from "node:stream";
import { basename, dirname, join, resolve } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { setTimeout as wait } from "node:timers/promises";
import { createCoreBaseline } from "./create-core-baseline.mjs";
import { createStoredZip, createUpdatePackage } from "./create-update-package.mjs";
import { signBaseline } from "./sign-core-baseline.mjs";
import { assembleCandidate } from "../src/platform/updates/assembleCandidate.ts";
import { readRestrictedArchive } from "../src/platform/updates/validateUpdatePackage.ts";
import { createTestService } from "../src/platform/updates/testService.ts";
import bcrypt from "bcryptjs";

// This exercise accepts only the fixtures it signs in memory. It is not a
// deployment service and never reads the site's environment or live data.
const project = process.cwd();
const hosted = process.env.UPDATE_DISPOSABLE_RENDER_SMOKE === "1";
const localSmoke = process.argv.includes("--local-hosted-smoke");
const smoke = hosted || localSmoke;
const scratchRoot = join(project, "tmp");
await mkdir(scratchRoot, { recursive: true });
const scratch = await mkdtemp(join(scratchRoot, "core-baseline-install-check-"));
const hostedData = smoke ? join(hosted ? "/var/data/core-update-smoke" : join(scratchRoot, "core-update-smoke-data"), basename(scratch)) : null;
if (hostedData) await mkdir(hostedData, { recursive: true });
const instanceDirectory = (release) => hostedData ? join(hostedData, basename(release)) : join(release, "instance");
const keyOptions = {
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
};
const baselineKeys = generateKeyPairSync("ed25519", keyOptions);
const updateKeys = generateKeyPairSync("ed25519", keyOptions);
const fixtureSecret = randomBytes(32).toString("hex");
const runnerToken = randomBytes(32).toString("hex");
const interactive = process.argv.includes("--interactive");
const checkAdmin = process.argv.includes("--check-admin");
if (smoke && (!checkAdmin || interactive || (hosted && (!process.env.RENDER_EXTERNAL_URL || localSmoke)))) {
  throw new Error("Run the hosted exercise only in disposable smoke-test mode.");
}
const useAdminSetup = interactive && !checkAdmin && process.argv.includes("--admin-setup");
const refreshFrom = interactive && process.argv.find((arg) => arg.startsWith("--refresh-from="))?.slice("--refresh-from=".length);
const fixturePassword = useAdminSetup ? null : "LocalCoreExercise-" + randomBytes(12).toString("hex");
const fixtureCredentials = fixturePassword === null ? {} : {
  ADMIN_USERNAME: "local-core",
  ADMIN_PASSWORD_HASH: bcrypt.hashSync(fixturePassword, 10),
};
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const registry = new DatabaseSync(join(hostedData ?? scratch, "releases.db"));
registry.exec(`
  CREATE TABLE releases (version TEXT PRIMARY KEY, sha256 TEXT, directory TEXT NOT NULL);
  CREATE TABLE active (slot INTEGER PRIMARY KEY CHECK (slot = 1), version TEXT NOT NULL REFERENCES releases(version));
`);
const current = () => registry.prepare("SELECT * FROM releases JOIN active USING(version)").get();
let pendingBaseline;
const appPort = localSmoke ? 3420 : 3410;
const coordinatorPort = localSmoke ? 3421 : 3411;
const origin = `http://127.0.0.1:${appPort}`;
const coordinatorOrigin = `http://127.0.0.1:${coordinatorPort}`;
const next = join("node_modules", "next", "dist", "bin", "next");
let server;
let healthServer;
let hostedResult = { status: "running" };

async function serveHostedHealth() {
  const port = localSmoke ? 3422 : Number(process.env.PORT);
  assert.ok(Number.isInteger(port) && port > 0 && port < 65536);
  healthServer = httpServer((request, response) => {
    if (request.method !== "GET" || request.url !== "/healthz") {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    response.end(JSON.stringify(hostedResult));
  });
  await new Promise((ready, fail) => {
    healthServer.once("error", fail);
    healthServer.listen(port, localSmoke ? "127.0.0.1" : "0.0.0.0", ready);
  });
}

async function checkPortAvailable() {
  const probe = createServer();
  await new Promise((resolveProbe, rejectProbe) => {
    probe.once("error", rejectProbe);
    probe.listen(appPort, "127.0.0.1", () => probe.close(resolveProbe));
  });
}

function run(args, directory, data, onOutput = () => {}) {
  const child = spawn(process.execPath, args, {
    cwd: join(directory, "site"),
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      TEMP: process.env.TEMP,
      TMP: process.env.TMP,
      DATA_DIR: join(data, "db"),
      UPLOADS_DIR: join(data, "uploads"),
      SESSION_SECRET: fixtureSecret,
      PUBLIC_SITE_URL: origin,
      NEXT_TELEMETRY_DISABLED: "1",
      UPDATE_TRUSTED_PUBLIC_KEY: updateKeys.publicKey,
      UPDATE_LOCAL_INSTALL_EXERCISE: "1",
      UPDATE_TEST_SERVICE_URL: coordinatorOrigin,
      UPDATE_TEST_SERVICE_TOKEN: runnerToken,
      ...fixtureCredentials,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", onOutput);
  child.stderr.on("data", onOutput);
  return child;
}

async function stop() {
  if (!server) return;
  const child = server;
  server = undefined;
  if (child.exitCode !== null || child.signalCode !== null) return;
  await new Promise((resolveExit) => {
    child.once("exit", resolveExit);
    child.kill();
  });
}

async function checkPages(directory, data) {
  let output = "";
  server = run([next, "start", "--hostname", "127.0.0.1", "--port", String(appPort)], directory, data, (chunk) => {
    output = (output + chunk).slice(-3000);
  });
  try {
    const deadline = Date.now() + 25_000;
    for (;;) {
      if (server.exitCode !== null) throw new Error(output || "Core server exited.");
      try {
        const response = await fetch(origin + "/", { signal: AbortSignal.timeout(1500) });
        await response.body?.cancel();
        if (response.ok) break;
        if (response.status >= 500) throw new Error("Homepage returned " + response.status, { cause: "unhealthy" });
      } catch (error) {
        if (error.cause === "unhealthy" || Date.now() > deadline) throw error;
      }
      await wait(350);
    }
    const login = await fetch(origin + "/admin/login", { redirect: "error", signal: AbortSignal.timeout(5000) });
    await login.body?.cancel();
    if (!login.ok) throw new Error("Admin sign-in returned " + login.status);
  } catch (error) {
    await stop();
    throw error;
  }
}

async function build(directory, data) {
  const args = [["scripts/build-live-preview.cjs"], [next, "build"]];
  for (const step of args) {
    let output = "";
    const child = run(step, directory, data, (chunk) => {
      output = (output + chunk).slice(-7000);
    });
    const status = await new Promise((done, fail) => {
      child.once("error", fail);
      child.once("exit", done);
    });
    if (status !== 0) throw new Error(output || "Core build failed.");
  }
}

async function materialize(directory, files) {
  for (const [path, bytes] of files) {
    const destination = join(directory, ...path.split("/"));
    await mkdir(dirname(destination), { recursive: true });
    await writeFile(destination, bytes, { flag: "wx" });
  }
  const source = join(project, "node_modules");
  const destination = join(directory, "site", "node_modules");
  if (process.platform !== "win32") {
    await cp(source, destination, { recursive: true });
    return;
  }
  // Next.js has many small dependency files. Copy them in parallel while
  // keeping a separate dependency tree for each build.
  await new Promise((resolveCopy, rejectCopy) => {
    const copy = spawn(join(process.env.SystemRoot, "System32", "robocopy.exe"), [
      source, destination, "/E", "/MT:16", "/SL", "/SJ", "/R:1", "/W:1", "/NFL", "/NDL", "/NJH", "/NJS", "/NP",
    ], { windowsHide: true, stdio: "ignore" });
    copy.once("error", rejectCopy);
    copy.once("exit", (code) => {
      if (code !== null && code < 8) resolveCopy();
      else rejectCopy(new Error(`Dependency copy failed (exit ${code}).`));
    });
  });
}

async function recordArtifact(directory, version, archive) {
  const artifactSha256 = digest(archive);
  const signature = signBaseline(archive, { format: 1, coreVersion: version, artifactSha256, extensions: [] }, baselineKeys.privateKey);
  await writeFile(join(directory, "baseline.zip"), archive);
  await writeFile(join(directory, "baseline.signed.json"), JSON.stringify(signature));
  return artifactSha256;
}

function activate(directory, version, sha256) {
  registry.exec("BEGIN IMMEDIATE");
  try {
    registry.prepare("INSERT INTO releases VALUES (?, ?, ?)").run(version, sha256, directory);
    registry.prepare("INSERT INTO active VALUES (1, ?) ON CONFLICT(slot) DO UPDATE SET version = excluded.version").run(version);
    registry.exec("COMMIT");
  } catch (error) {
    registry.exec("ROLLBACK");
    throw error;
  }
}

async function assemble(zip) {
  const from = await readyBaseline();
  return assembleCandidate({
    baseline: await readFile(join(from.directory, "baseline.zip")),
    baselineEnvelope: JSON.parse(await readFile(join(from.directory, "baseline.signed.json"), "utf8")),
    baselineHash: from.sha256,
    baselineKey: baselineKeys.publicKey,
    update: zip,
    updateKey: updateKeys.publicKey,
    nodeVersion: process.versions.node,
  });
}

async function signedZip(from, version) {
  const inputDir = join(scratch, "input-" + version);
  const app = join(inputDir, "app");
  await mkdir(join(app, "src"), { recursive: true });
  for (const name of ["package.json", "package-lock.json"]) {
    const source = JSON.parse(await readFile(join(project, name), "utf8"));
    source.version = version;
    if (source.packages?.[""]) source.packages[""].version = version;
    await writeFile(join(app, name), JSON.stringify(source), { flag: "wx" });
  }
  await writeFile(join(app, "src", "install-fixture.ts"), `export const installedFixtureVersion = "${version}";\n`);
  const update = await createUpdatePackage({
    inputDir, privateKey: updateKeys.privateKey, packageUrl: "https://example.invalid/update.zip",
    metadata: { format: 2, version, minimumCore: from, supportedCoreVersions: [from], minimumNode: "22.13.0", notes: [] },
  });
  await writeFile(join(scratch, "update-" + version + ".zip"), update.archive);
  return update.archive;
}

async function readyBaseline() {
  const active = current();
  if (active.sha256) return active;
  const pending = pendingBaseline;
  assert.equal(pending?.version, active.version, "The installed version has no baseline source.");
  pending.ready ??= (async () => {
    // Let the installation response complete before packaging the next baseline.
    await new Promise((ready) => setImmediate(ready));
    const archive = createStoredZip([...pending.files].sort(([a], [b]) => a.localeCompare(b)).map(([path, content]) => ({ path, content })));
    const sha256 = await recordArtifact(active.directory, active.version, archive);
    registry.prepare("UPDATE releases SET sha256 = ? WHERE version = ?").run(sha256, active.version);
    pendingBaseline = undefined;
    return { ...active, sha256 };
  })().catch((error) => {
    pending.ready = undefined;
    throw error;
  });
  return pending.ready;
}

async function exerciseInstall(update, simulateFailure = false, prepared, stagedId) {
  const previous = current();
  const candidate = prepared?.candidate ?? await assemble(update);
  assert.equal(candidate.plan.migrations.length, 0);
  const version = candidate.manifest.version;
  const directory = prepared?.directory ?? join(scratch, "release-" + version);
  const data = instanceDirectory(directory);
  if (!prepared) {
    await materialize(directory, candidate.files);
    await build(directory, join(directory, "build-data"));
  }
  await stop();
  try {
    // The old process is stopped before copying SQLite and its sidecars.
    await cp(instanceDirectory(previous.directory), data, { recursive: true, errorOnExist: true, force: false });
    await checkPages(directory, data);
    if (simulateFailure) {
      const candidateDb = new DatabaseSync(join(data, "db", "conscept.db"));
      try {
        candidateDb.exec("DELETE FROM case_studies WHERE slug = 'local-install-fixture'; DELETE FROM settings WHERE key = 'local_install_fixture'");
      } finally { candidateDb.close(); }
      throw new Error("Simulated failure after candidate startup and data writes.");
    }
    if (stagedId) {
      const candidateDb = new DatabaseSync(join(data, "db", "conscept.db"));
      try {
        const staged = candidateDb.prepare("SELECT value FROM settings WHERE key = 'update_staged_package'").get();
        if (!staged || JSON.parse(staged.value).id !== stagedId) throw new Error("The staged update changed during installation.");
        candidateDb.prepare("DELETE FROM settings WHERE key IN ('update_staged_package', 'update_test_last_job')").run();
      } finally { candidateDb.close(); }
    }
    checkData(directory);
    activate(directory, version, null);
    pendingBaseline = { version, files: candidate.files, ready: undefined };
    void readyBaseline().catch((error) => console.error("Could not prepare the installed baseline. The next test will retry.", error));
    return true;
  } catch (error) {
    await stop();
    await checkPages(previous.directory, instanceDirectory(previous.directory));
    if (!simulateFailure || !String(error).includes("Simulated failure")) throw error;
    assert.equal(current().sha256, previous.sha256);
    return false;
  }
}

async function serveInstallExercise(failVersion) {
  let installation = null;
  let prepared;
  const artificialFailure = failVersion;
  const handler = createTestService({
    db: registry, token: runnerToken, baselineKey: baselineKeys.publicKey, updateKey: updateKeys.publicKey,
    nodeVersion: process.versions.node,
    resolveBaseline: async (version) => {
      if (version !== current().version) return null;
      const active = await readyBaseline();
      return {
        baseline: await readFile(join(active.directory, "baseline.zip")),
        baselineEnvelope: JSON.parse(await readFile(join(active.directory, "baseline.signed.json"), "utf8")),
        baselineHash: active.sha256,
      };
    },
    run: async (candidate, job) => {
      const directory = await mkdtemp(join(scratch, "tested-" + candidate.manifest.version + "-"));
      try {
        await materialize(directory, candidate.files);
        await build(directory, join(directory, "build-data"));
        prepared = { candidate, directory, jobId: job.id };
        return { passed: true, message: "The build passed. Installation will check that the new version starts before activating it." };
      } catch (error) {
        console.error(error);
        return { passed: false, message: "The update could not be prepared. See the update test logs for details." };
      }
    },
  });
  const coordinator = httpServer(async (incoming, outgoing) => {
    let result;
    try {
      const method = incoming.method ?? "GET";
      const request = new Request(coordinatorOrigin + incoming.url, {
        method, headers: incoming.headers,
        ...(method === "POST" ? { body: Readable.toWeb(incoming), duplex: "half" } : {}),
      });
      if (incoming.url !== "/install") result = await handler(request);
      else if (request.headers.get("authorization") !== "Bearer " + runnerToken) result = Response.json({}, { status: 401 });
      else if (method === "GET") result = Response.json({ installation });
      else if (method === "POST") {
        const { id, stagedId, sha256 } = await request.json();
        const job = registry.prepare("SELECT result FROM update_test_jobs WHERE id = ?").get(id);
        const passed = job && JSON.parse(job.result);
        const active = current();
        if (!/^[a-f0-9]{32}$/.test(stagedId) || installation?.status === "installing" || !prepared || !passed || passed.status !== "passed"
          || prepared.jobId !== id || passed.updateSha256 !== sha256 || passed.baselineSha256 !== active.sha256
          || passed.version !== prepared.candidate.manifest.version || passed.baselineVersion !== active.version
          || prepared.candidate.plan.migrations.length) {
          result = Response.json({ error: "A matching successful test is required." }, { status: 409 });
        } else {
          const candidate = prepared;
          prepared = undefined;
          const version = passed.version;
          installation = { status: "installing", version, message: "Checking that the new version starts with your site data." };
          result = Response.json({ installation }, { status: 202 });
          // Give the app time to return the accepted response before stopping it.
          setTimeout(async () => {
            try {
              const success = await exerciseInstall(null, version === artificialFailure, candidate, stagedId);
              installation = success
                ? { status: "installed", version, message: `Core ${version} is installed and running.` }
                : { status: "rolled_back", version: active.version, message: `Core ${active.version} was restored. Your content and settings were preserved.` };
              console.log(installation.message);
            } catch (error) {
              console.error(error);
              installation = { status: "failed", version: current().version, message: "Installation could not be verified. See the update logs for details." };
            }
          }, 300);
        }
      } else result = Response.json({}, { status: 405 });
    } catch (error) {
      console.error(error);
      result = Response.json({ error: "The local exercise could not process this request." }, { status: 500 });
    }
    outgoing.writeHead(result.status, Object.fromEntries(result.headers));
    outgoing.end(Buffer.from(await result.arrayBuffer()));
  });
  await new Promise((ready, fail) => {
    coordinator.once("error", fail);
    coordinator.listen(coordinatorPort, "127.0.0.1", ready);
  });
  console.log("Open " + origin + (useAdminSetup ? "/admin/login?mode=setup" : "/admin/extensions"));
  console.log(scratch);
  if (fixturePassword !== null && !smoke) {
    await writeFile(join(scratch, "fixture-login.txt"), fixturePassword, { flag: "wx" });
  }
  try {
    if (checkAdmin) await verifyAdminInstall(failVersion);
    else await new Promise((done) => process.once("SIGINT", done));
  } finally {
    coordinator.close();
  }
}

async function verifyAdminInstall(failVersion) {
  const login = await fetch(origin + "/api/admin/login", {
    method: "POST", redirect: "manual",
    body: new URLSearchParams({ username: "local-core", password: fixturePassword, from: "/admin/extensions" }),
  });
  assert.equal(login.status, 303);
  const cookie = login.headers.get("set-cookie")?.split(";")[0];
  assert.match(cookie, /^conscept_admin_session=/);
  async function admin(path, options = {}) {
    const response = await fetch(origin + "/api/admin/updates/" + path, {
      ...options, headers: { cookie, ...options.headers }, signal: AbortSignal.timeout(10_000),
    });
    const body = await response.json();
    assert.ok(response.ok, JSON.stringify(body));
    return body;
  }
  async function poll(read, done) {
    const deadline = Date.now() + 300_000;
    while (Date.now() < deadline) {
      let value;
      try { value = await read(); } catch (error) {
        if (!(error instanceof TypeError)) throw error;
      }
      if (done(value)) return value;
      await wait(1000);
    }
    throw new Error("Timed out waiting for the local update.");
  }
  const original = current().version;
  const version = failVersion.split(".");
  version[2] = String(Number(version[2]) - 1);
  const nextVersion = version.join(".");
  const extensions = await fetch(origin + "/admin/extensions", { headers: { cookie } });
  assert.equal(extensions.status, 200);
  assert.match(await extensions.text(), /Updates/);
  for (const [from, to, expected] of [[original, nextVersion, "installed"], [nextVersion, failVersion, "rolled_back"]]) {
    const { staged } = await admin("validate", {
      method: "POST", headers: { "content-type": "application/zip" },
      body: await readFile(join(scratch, "update-" + to + ".zip")),
    });
    assert.equal(staged.version, to);
    assert.deepEqual(staged.supportedCoreVersions, [from]);
    const headers = { "x-staged-update-id": staged.id };
    const { job } = await admin("test", { method: "POST", headers });
    assert.equal(job.baselineVersion, from);
    const tested = await poll(() => admin("test"), (result) => ["passed", "failed"].includes(result?.job?.status));
    assert.equal(tested.job.status, "passed", tested.job.message);
    assert.equal(tested.job.baselineSha256, current().sha256);
    const { installation } = await admin("install", { method: "POST", headers });
    assert.equal(installation.status, "installing");
    const result = await poll(() => admin("install"), (value) => ["installed", "rolled_back", "failed"].includes(value?.installation?.status));
    assert.equal(result.installation.status, expected, result.installation.message);
    assert.equal(current().version, nextVersion);
    checkData(current().directory);
    if (expected === "installed") assert.equal((await admin("validate")).staged, null);
    else {
      assert.equal(current().sha256, tested.job.baselineSha256);
      assert.equal((await admin("validate")).staged.id, staged.id);
      assert.equal(registry.prepare("SELECT version FROM releases WHERE version = ?").get(to), undefined);
    }
    console.log(`Admin upload, test and install endpoints: Core ${from} → ${to}: ${expected}`);
  }
}

function checkData(directory) {
  const db = new DatabaseSync(join(instanceDirectory(directory), "db", "conscept.db"), { readOnly: true });
  try {
    assert.equal(db.prepare("SELECT title FROM case_studies WHERE slug = 'local-install-fixture'").get().title, "Preserve this case study");
    assert.equal(db.prepare("SELECT value FROM settings WHERE key = 'local_install_fixture'").get().value, "Preserve this setting");
  } finally { db.close(); }
}

try {
  if (smoke) await serveHostedHealth();
  await checkPortAvailable();
  const base = await createCoreBaseline();
  let previous;
  if (refreshFrom) {
    const registryPath = resolve(project, "tmp", refreshFrom, "releases.db");
    if (!/^core-baseline-install-check-[a-z0-9]+$/i.test(refreshFrom)) throw new Error("Choose a local Core preview folder from tmp.");
    const oldRegistry = new DatabaseSync(registryPath, { readOnly: true });
    try {
      previous = oldRegistry.prepare("SELECT version, directory FROM releases JOIN active USING(version)").get();
      assert.ok(previous, "The previous preview has no active release.");
    } finally { oldRegistry.close(); }
  }
  const firstVersion = previous?.version ?? base.descriptor.coreVersion;
  const firstDirectory = resolve(scratch, "release-" + firstVersion);
  const files = new Map(readRestrictedArchive(base.archive, "baseline").map((file) => [file.name, file.data]));
  if (previous) {
    for (const name of ["site/package.json", "site/package-lock.json"]) {
      const manifest = JSON.parse(files.get(name).toString());
      manifest.version = firstVersion;
      if (manifest.packages?.[""]) manifest.packages[""].version = firstVersion;
      files.set(name, Buffer.from(JSON.stringify(manifest)));
    }
    const instance = join(firstDirectory, "instance");
    await mkdir(join(instance, "db"), { recursive: true });
    try {
      await cp(join(previous.directory, "instance", "uploads"), join(instance, "uploads"), { recursive: true });
    } catch (error) {
      if (error.code !== "ENOENT" || error.path !== join(previous.directory, "instance", "uploads")) throw error;
    }
    const oldDb = new DatabaseSync(join(previous.directory, "instance", "db", "conscept.db"), { readOnly: true });
    try { await backup(oldDb, join(instance, "db", "conscept.db")); } finally { oldDb.close(); }
  }
  await materialize(firstDirectory, files);
  await build(firstDirectory, join(firstDirectory, "build-data"));
  await checkPages(firstDirectory, instanceDirectory(firstDirectory));
  const fixture = new DatabaseSync(join(instanceDirectory(firstDirectory), "db", "conscept.db"));
  try {
    if (previous) fixture.exec("DELETE FROM settings WHERE key IN ('update_staged_package', 'update_test_last_job')");
    else fixture.exec(`
      INSERT INTO case_studies (slug, eyebrow, title, description, published)
      VALUES ('local-install-fixture', 'Test', 'Preserve this case study', 'Local install fixture', 0);
      INSERT INTO settings (key, value) VALUES ('local_install_fixture', 'Preserve this setting');
    `);
  } finally { fixture.close(); }
  const archive = previous
    ? createStoredZip([...files].map(([path, content]) => ({ path, content })))
    : base.archive;
  activate(firstDirectory, firstVersion, await recordArtifact(firstDirectory, firstVersion, archive));
  console.log("Initial Core is healthy");

  const [major, minor, patch] = firstVersion.split(".").map(Number);
  const nextVersion = [major, minor, patch + 1].join(".");
  const failedVersion = [major, minor, patch + 2].join(".");
  if (interactive || checkAdmin) {
    await signedZip(firstVersion, nextVersion);
    await signedZip(nextVersion, failedVersion);
    await serveInstallExercise(failedVersion);
  } else {
  assert.equal(await exerciseInstall(await signedZip(firstVersion, nextVersion)), true);
  assert.equal(current().version, nextVersion);
  checkData(current().directory);
  const nextZip = await signedZip(nextVersion, failedVersion);
  assert.equal((await assemble(nextZip)).baseline.coreVersion, nextVersion);
  console.log("Install passed and registered the next baseline");

  assert.equal(await exerciseInstall(nextZip, true), false);
  assert.equal(current().version, nextVersion);
  assert.equal(registry.prepare("SELECT version FROM releases WHERE version = ?").get(failedVersion), undefined);
  assert.equal((await assemble(nextZip)).baseline.coreVersion, nextVersion);
  checkData(current().directory);
  console.log("Rollback passed and preserved content, settings, and the previous baseline");
  console.log(scratch);
  }
  if (smoke) hostedResult = { status: "passed", version: current().version, installed: true, rollback: true, contentPreserved: true, settingsPreserved: true, baselinePreserved: true };
} catch (error) {
  if (!hosted || !healthServer?.listening) throw error;
  console.error(error);
  hostedResult = { status: "failed" };
} finally {
  await stop();
  registry.close();
  if (localSmoke) healthServer?.close();
}
