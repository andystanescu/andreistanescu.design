import { generateKeyPairSync, randomBytes } from "node:crypto";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createCoreBaseline } from "./create-core-baseline.mjs";
import { createUpdatePackage } from "./create-update-package.mjs";
import { signBaseline } from "./sign-core-baseline.mjs";

const temporary = resolve("tmp");
await mkdir(temporary, { recursive: true });
const directory = await mkdtemp(join(temporary, "update-https-"));
const input = join(directory, "payload-source");
await mkdir(join(input, "app", "src"), { recursive: true });
await writeFile(join(input, "app", "src", "update-fixture.ts"), "export const updateFixture = true;\n");
const keyOptions = {
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
};
const baselineKeys = generateKeyPairSync("ed25519", keyOptions);
const releaseKeys = generateKeyPairSync("ed25519", keyOptions);
const baseline = await createCoreBaseline();
const signed = signBaseline(baseline.archive, baseline.descriptor, baselineKeys.privateKey);
const version = baseline.descriptor.coreVersion.split(".").map(Number);
version[2]++;
const update = await createUpdatePackage({
  inputDir: input,
  privateKey: releaseKeys.privateKey,
  packageUrl: "https://example.invalid/fixture.zip",
  metadata: { format: 1, version: version.join("."), minimumCore: baseline.descriptor.coreVersion, minimumNode: "22.13.0", notes: [] },
});
await Promise.all([
  writeFile(join(directory, "core.zip"), baseline.archive),
  writeFile(join(directory, "core.signed.json"), JSON.stringify(signed)),
  writeFile(join(directory, "fixture.zip"), update.archive),
  writeFile(join(directory, "fixture-config.json"), JSON.stringify({
    baselineKey: baselineKeys.publicKey,
    releaseKey: releaseKeys.publicKey,
    baselineHash: baseline.descriptor.artifactSha256,
    token: randomBytes(48).toString("base64url"),
  }), { mode: 0o600 }),
]);
console.log(directory);
