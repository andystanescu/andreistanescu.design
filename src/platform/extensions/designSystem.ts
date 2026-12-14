import type { PlatformExtension } from "./contract";

/** Installed extensions contribute examples even when their public feature is disabled. */
export async function collectDesignSystemContributions(extensions: readonly PlatformExtension[], section: string) {
  const sources = [...new Set(extensions.flatMap((extension) => extension.designSystem?.sources[section] ?? []))];
  const examples = (await Promise.all(extensions.map((extension) => extension.designSystem?.examples(section) ?? []))).flat();
  return { sources, examples };
}
