import { createHash, createPrivateKey, sign } from "node:crypto";
import { readFile, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function signBaseline(archive, descriptor, privateKey) {
  if (!Buffer.isBuffer(archive) || archive.length < 1 || archive.length > 50 * 1024 * 1024 || !descriptor || descriptor.format !== 1 || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(descriptor.coreVersion) || !Array.isArray(descriptor.extensions) || descriptor.extensions.length !== 0 || descriptor.artifactSha256 !== createHash("sha256").update(archive).digest("hex")) throw new Error("The baseline does not match its descriptor or is not a Core-only fixture.");
  const key = createPrivateKey(privateKey);
  if (key.asymmetricKeyType !== "ed25519") throw new Error("The signing key must be an Ed25519 private key.");
  const payload = Buffer.from(JSON.stringify({ kind: "conscept-core-baseline", format: 1, coreVersion: descriptor.coreVersion, artifactSha256: descriptor.artifactSha256, size: archive.length, extensions: [] }));
  return { payload: payload.toString("base64url"), signature: sign(null, payload, key).toString("base64url") };
}

async function main() {
  const [archivePath, privateKeyPath, outputPath] = process.argv.slice(2);
  if (!archivePath || !privateKeyPath || !outputPath || process.argv.length !== 5) throw new Error("Usage: node scripts/sign-core-baseline.mjs <baseline.zip> <private-key.pem> <signed-descriptor.json>");
  const archiveStats = await stat(archivePath), descriptorStats = await stat(`${archivePath}.json`), keyStats = await stat(privateKeyPath);
  if (!archiveStats.isFile() || archiveStats.size < 1 || archiveStats.size > 50 * 1024 * 1024 || !descriptorStats.isFile() || descriptorStats.size > 2 * 1024 * 1024 || !keyStats.isFile() || keyStats.size > 16384) throw new Error("Invalid baseline, descriptor or key file.");
  const descriptor = JSON.parse(await readFile(`${archivePath}.json`, "utf8"));
  const envelope = signBaseline(await readFile(archivePath), descriptor, await readFile(privateKeyPath));
  await writeFile(outputPath, JSON.stringify(envelope, null, 2) + "\n", { flag: "wx" });
  process.stdout.write(`Signed baseline descriptor: ${outputPath}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch((error) => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
