import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);
const sandboxId = /^sbx-[a-z0-9]+$/;
const runtimeProbe = `
const origin = "http://127.0.0.1:3100";
const deadline = Date.now() + 30_000;
async function check(path) {
  const response = await fetch(origin + path, {
    redirect: "error",
    signal: AbortSignal.timeout(3000),
  });
  await response.body?.cancel();
  if (!response.ok) throw new Error(path + " returned HTTP " + response.status);
}
async function main() {
  for (;;) {
    try { await check("/"); break; }
    catch (error) {
      if (Date.now() >= deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  await check("/admin/login");
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
`;

const runtimeCheck = `
  cd /tmp/update-site
  fixture=$(mktemp -d)
  export DATA_DIR="$fixture/data" UPLOADS_DIR="$fixture/uploads"
  export PUBLIC_SITE_URL=http://127.0.0.1:3100 NEXT_TELEMETRY_DISABLED=1
  node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100 >"$fixture/runtime.log" 2>&1 &
  pid=$!
  trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true' EXIT
  if ! node -e "$1"; then
    tail -n 30 "$fixture/runtime.log" >&2
    exit 1
  fi
`;

export function createRenderUpdateRunner({ cli, group, image, env = process.env }) {
  if (!isAbsolute(cli) || !/^sbg-[a-z0-9]+$/.test(group) || !/^[a-zA-Z0-9_-]+$/.test(image)) {
    throw new Error("Configure an absolute Render CLI path, sandbox group ID, and imported Node image.");
  }
  function render(args, timeout = 45_000) {
    return exec(cli, args, { env: { ...env, DO_NOT_TRACK: "1" }, timeout, maxBuffer: 1024 * 1024, windowsHide: true });
  }
  async function list(name) {
    const { stdout } = await render(["sandboxes", "list", "--group", group, "--name", name, "--all", "--output", "json"]);
    return JSON.parse(stdout);
  }
  return async function run(candidate) {
    if (candidate.plan.migrations.length) {
      return { passed: false, message: "This package includes SQL migrations. The clean database build does not support these migrations yet." };
    }
    const scratch = await mkdtemp(join(tmpdir(), "update-candidate-"));
    const name = `updater-build-${randomUUID()}`;
    let id;
    let creationAttempted = false;
    let stage = "Candidate preparation";
    let result;
    try {
      for (const [path, bytes] of candidate.files) {
        const destination = join(scratch, ...path.split("/"));
        await mkdir(dirname(destination), { recursive: true });
        await writeFile(destination, bytes, { flag: "wx" });
      }
      stage = "Sandbox startup";
      creationAttempted = true;
      const { stdout } = await render([
        "sandboxes", "create", "--group", group, "--image", image, "--name", name,
        "--network-policy", "allow-list", "--allow-egress-https", "registry.npmjs.org",
        "--plan", "2c-4g", "--timeout", "720", "--wait", "--output", "json",
      ], 75_000);
      const sandbox = JSON.parse(stdout);
      if (!sandboxId.test(sandbox.id) || sandbox.status !== "running") throw new Error("Sandbox was not ready.");
      id = sandbox.id;
      stage = "Node.js compatibility check";
      const { stdout: nodeVersion } = await render(["sandboxes", "exec", id, "--", "node", "-p", "process.versions.node"]);
      const actual = nodeVersion.trim();
      if (!/^\d+\.\d+\.\d+$/.test(actual) || actual.localeCompare(candidate.manifest.minimumNode, "en", { numeric: true }) < 0) {
        throw new Error("Sandbox Node.js is below the update minimum.");
      }
      stage = "Candidate transfer";
      await render(["sandboxes", "copy", join(scratch, "site"), `${id}:/tmp/update-site`], 90_000);
      stage = "Dependency installation";
      await render(["sandboxes", "exec", id, "--", "timeout", "-k", "5", "180", "sh", "-ec",
        "cd /tmp/update-site && npm ci --prefer-offline --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org"], 195_000);
      stage = "Clean database build";
      await render(["sandboxes", "exec", id, "--", "timeout", "-k", "5", "300", "sh", "-ec",
        'cd /tmp/update-site && fixture=$(mktemp -d) && export TMPDIR="$fixture" DATA_DIR="$fixture/data" UPLOADS_DIR="$fixture/uploads" PUBLIC_SITE_URL=http://localhost:3000 NEXT_TELEMETRY_DISABLED=1 && npm run build'], 315_000);
      stage = "Clean database startup and page checks";
      await render(["sandboxes", "exec", id, "--", "timeout", "-k", "5", "45", "sh", "-ec", runtimeCheck, "update-runtime-check", runtimeProbe], 60_000);
      result = { passed: true, message: "The candidate built and started with a clean test database. The homepage and admin sign-in returned a successful response." };
    } catch (error) {
      // Keep potentially sensitive candidate output off the admin API.
      const diagnostic = String(error?.stderr || error?.stdout || error?.message || "").replace(/[\x00-\x08\x0b-\x1f\x7f]/g, "").slice(-3000);
      console.error(`Update sandbox ${name}: ${stage} failed (exit ${error?.code ?? "unknown"}). ${diagnostic}`);
      result = { passed: false, message: `${stage} failed. See the update test service logs for the failing stage.` };
    } finally {
      try {
        if (creationAttempted) {
          const matches = id ? [{ id }] : await list(name);
          for (const match of matches) {
            if (sandboxId.test(match.id) && match.status !== "terminated") {
              await render(["sandboxes", "stop", match.id, "--confirm", "--output", "json"]);
            }
          }
          const remaining = await list(name);
          if (!remaining.length || remaining.some((item) => item.status !== "terminated")) throw new Error("Termination unconfirmed.");
        }
      } catch {
        console.error(`Cleanup could not be confirmed for update test ${name}.`);
        result = { passed: false, message: "The test environment could not be confirmed as closed. See the update test logs for details." };
      }
      try {
        await rm(scratch, { recursive: true, force: true });
      } catch {
        result = { passed: false, message: `${result.message} The temporary candidate directory could not be removed.` };
      }
    }
    return result;
  };
}
