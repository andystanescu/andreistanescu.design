import { createExtensionRegistry } from "./contract";
import { insightsExtension } from "@/modules/insights/extension";
import { servicesExtension } from "@/modules/services/extension";
import { extensionPreferenceEnabled } from "./preferences";

// This composition belongs to the current site. A Core-only distribution will
// provide a composition without add-on imports once its other boundaries move.
export const installedExtensions = createExtensionRegistry([insightsExtension, servicesExtension].map((extension) => ({ ...extension, isEnabled: () => extension.isEnabled() && extensionPreferenceEnabled(extension.id) })));
