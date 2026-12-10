import type { PlatformExtension } from "./contract";

// Version 1 exports can contain these fields even when their extension is absent.
const legacyOwners: Record<string, { exportError: string; importError: string }> = {
  services: { exportError: "Services is not available on this installation.", importError: "This file contains service content. Enable Services before importing it; no content was imported." },
};

export function extensionTransferGroups(extensions: readonly PlatformExtension[]) {
  return extensions.filter((extension) => extension.isEnabled() && extension.transfer).map(({ transfer }) => ({ key: transfer!.key, label: transfer!.label, description: transfer!.description, images: transfer!.images }));
}

export function extensionTransferKeyInfo(extensions: readonly PlatformExtension[]) {
  const info = new Map(Object.entries(legacyOwners));
  for (const { transfer } of extensions) if (transfer) info.set(transfer.key, { exportError: transfer.unavailableMessage, importError: transfer.importUnavailableMessage });
  return info;
}

export function activeTransferForKey(extensions: readonly PlatformExtension[], key: string) {
  return extensions.find((extension) => extension.transfer?.key === key && extension.isEnabled())?.transfer;
}

export function unavailableTransferImport(configuration: Record<string, unknown>, extensions: readonly PlatformExtension[]): string | undefined {
  for (const [key, info] of extensionTransferKeyInfo(extensions)) {
    const records = configuration[key];
    if (Array.isArray(records) && records.length && !activeTransferForKey(extensions, key)) return info.importError;
  }
}
