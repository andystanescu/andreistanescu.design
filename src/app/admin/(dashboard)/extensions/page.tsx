import { installedExtensions } from "@/platform/extensions/installed";
import styles from "../admin.module.css";
import extensionStyles from "./extensions.module.css";
import { ExtensionToggle } from "@/components/admin/ExtensionToggle/ExtensionToggle";

export const dynamic = "force-dynamic";
export default async function ExtensionsPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const query = await searchParams;
  const extensions = installedExtensions.filter((extension) => extension.listing);
  return <><div className={styles.pageHeader}><h1 className="heading-01">Extensions</h1><p className={`body-small ${styles.helper}`}>Manage installed extensions. Disabling an extension keeps its saved content.</p></div>
    {query.error && <p role="alert" style={{ color: "var(--text-error)" }}>{query.error}</p>}{query.saved && <p role="status">Extension settings updated.</p>}
    <ul className={styles.list}>{extensions.map((extension) => { const enabled = extension.isEnabled(); return <li className={styles.listItem} key={extension.id}><div className={extensionStyles.card}><div className={extensionStyles.heading}><h2 className="heading-03">{extension.listing!.name}</h2><ExtensionToggle id={extension.id} name={extension.listing!.name} enabled={enabled} /></div><p className="body-small">{extension.listing!.description}</p></div></li>; })}</ul>
    {!extensions.length && <p className="body-small">No extensions are installed.</p>}
  </>;
}
