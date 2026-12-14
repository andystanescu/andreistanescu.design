import ContentTransfer from "./ContentTransfer";
import { installedExtensions } from "@/platform/extensions/installed";
import { extensionTransferGroups } from "@/platform/extensions/transfer";

export const dynamic = "force-dynamic";

export default function ContentTransferPage() {
  return <ContentTransfer extensionGroups={extensionTransferGroups(installedExtensions)} />;
}
