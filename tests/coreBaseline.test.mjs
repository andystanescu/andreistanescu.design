import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createCoreBaseline } from "../scripts/create-core-baseline.mjs";

test("Core test baseline is deterministic and excludes extension, customer and runtime files", async () => {
  const first = await createCoreBaseline(), second = await createCoreBaseline();
  assert.deepEqual(first.descriptor, second.descriptor);
  assert.equal(first.descriptor.artifactSha256, createHash("sha256").update(first.archive).digest("hex"));
  assert.deepEqual(first.descriptor.extensions, []);
  const paths = first.inventory.map((file) => file.path);
  for (const required of ["site/package.json", "site/package-lock.json", "site/src/app/page.tsx", "site/src/platform/extensions/installed.ts", "site/packages/core-domain/src/themePalette.ts"]) assert.ok(paths.includes(required), required);
  assert.ok(!paths.some((path) => /^site\/(?:node_modules|data|content|\.git|public\/uploads)(?:\/|$)/i.test(path)));
  assert.ok(!paths.some((path) => /site\/src\/(?:modules\/|app\/(?:insights|services)\/)/.test(path)));
  assert.ok(!paths.some((path) => /legacy-modernisation|researcher-assistant|\.env/i.test(path)));
  assert.ok(!first.archive.includes(Buffer.from("andreistanescu.design")));
  assert.ok(!first.archive.includes(Buffer.from("Andrei")));
});
