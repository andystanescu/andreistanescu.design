import { verifySignedBaseline } from "./baselineSignature.ts";
import { planCandidateUpdate } from "./candidatePlan.ts";
import { readRestrictedArchive, validateUpdatePackage } from "./validateUpdatePackage.ts";

/** Build an in-memory candidate from independently verified artifacts. No files or code are executed. */
export function assembleCandidate(input: { baseline: Buffer; baselineEnvelope: unknown; baselineKey: string; baselineHash: string; update: Buffer; updateKey: string; nodeVersion: string }) {
  const baseline = verifySignedBaseline(input.baseline, input.baselineEnvelope, input.baselineKey);
  if (baseline.artifactSha256 !== input.baselineHash) throw new Error("Baseline does not match the configured hash.");
  const manifest = validateUpdatePackage(input.update, { trustedKey: input.updateKey, currentVersion: baseline.coreVersion, nodeVersion: input.nodeVersion });
  const plan = planCandidateUpdate(manifest, baseline);
  const candidate = new Map<string, Buffer>();
  const keys = new Map<string, string>();
  for (const entry of readRestrictedArchive(input.baseline, "baseline")) {
    candidate.set(entry.name, Buffer.from(entry.data));
    keys.set(entry.name.toLowerCase(), entry.name);
  }
  const entries = new Map(readRestrictedArchive(input.update).map((entry) => [entry.name, entry.data]));
  for (const file of plan.files) {
    const key = file.target.toLowerCase();
    const previous = keys.get(key);
    if (previous && previous !== file.target) throw new Error("Candidate paths differ only in case.");
    const content = entries.get(file.source);
    if (!content) throw new Error("Candidate file is missing.");
    candidate.set(file.target, Buffer.from(content));
    keys.set(key, file.target);
  }
  for (const key of keys.keys()) {
    const parts = key.split("/");
    for (let i = 1; i < parts.length; i++) if (keys.has(parts.slice(0, i).join("/"))) throw new Error("Candidate contains conflicting file paths.");
  }
  return { baseline, manifest, plan, files: candidate };
}
