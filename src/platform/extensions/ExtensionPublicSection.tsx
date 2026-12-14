import { installedExtensions } from "./installed";
import { findPublicSection } from "./publicSections";

/** Render a contribution only while its owning extension is available. */
export async function ExtensionPublicSection({ section }: { section: string }) {
  const contribution = findPublicSection(installedExtensions, section);
  if (!contribution) return null;
  const Component = await contribution.load();
  return <Component />;
}
