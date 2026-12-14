import type { PlatformExtension } from "./contract";

/** Only enabled extensions classify new visits; stored analytics remain independent. */
export function activeAnalytics(extensions: readonly PlatformExtension[]) {
  return extensions.flatMap((extension) => extension.isEnabled() && extension.analytics ? [extension.analytics] : []);
}
