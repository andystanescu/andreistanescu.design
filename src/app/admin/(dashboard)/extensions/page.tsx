import Link from "next/link";
import { db } from "@/lib/db";
import { installedExtensions } from "@/platform/extensions/installed";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import { ExtensionToggle } from "@/components/admin/ExtensionToggle/ExtensionToggle";
import { StatusBanner } from "@/components/admin/StatusBanner/StatusBanner";
import { UpdateUpload } from "@/components/admin/UpdateUpload/UpdateUpload";
import { trustedUpdateKey } from "@/platform/updates/uploadValidation";
import { testServiceConfiguration } from "@/platform/updates/testServiceClient";
import { localInstaller } from "@/platform/updates/localInstallClient";
import packageInfo from "../../../../../package.json";
import styles from "../admin.module.css";
import card from "./extensions.module.css";
import { GithubConnection } from "./GithubConnection";
import { configured } from "@/platform/github/client";
import { readConnection } from "@/platform/github/store";

export const dynamic = "force-dynamic";
export default async function ExtensionsPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; extension?: string }> }) {
  const query = await searchParams;
  const extensions = installedExtensions.filter((extension) => extension.listing).map((extension) => ({ extension, enabled: extension.isEnabled() }));
  const changed = extensions.find(({ extension }) => extension.id === query.extension);
  const readChange = db.prepare("SELECT value FROM settings WHERE key = ?");
  return <>
    <div className={`${styles.pageHeader} ${styles.pageHeaderStacked}`}>
      <h1 className="heading-01">Extensions</h1>
      <p className={`body-small ${styles.helper}`}>Extensions add sections to the site, including pages, navigation and content. Turning one off hides it from visitors; its content stays saved.</p>
    </div>
    <div className={card.summary}>{extensions.length} installed · {extensions.filter(({ enabled }) => enabled).length} on</div>
    {query.error ? <StatusBanner tone="error" title="The extension could not be changed" focus>{query.error}</StatusBanner> : query.saved && changed ? <StatusBanner tone={changed.enabled ? "success" : "info"} title={`${changed.extension.listing!.name} is ${changed.enabled ? "on" : "off"}`} focus>{changed.enabled ? "Its pages and features are available again, subject to your visibility settings." : "Its pages and features are hidden from visitors. Your content remains saved."}</StatusBanner> : null}
    <UpdateUpload configured={Boolean(trustedUpdateKey(process.env.UPDATE_TRUSTED_PUBLIC_KEY))} testConfigured={Boolean(testServiceConfiguration(process.env))} installConfigured={Boolean(localInstaller(process.env))} currentVersion={packageInfo.version} />
    {extensions.length ? <ul className={card.grid}>{extensions.map(({ extension, enabled }) => {
      const listing = extension.listing!;
      const inventory = listing.inventory?.(db, enabled) ?? { rows: [], hidden: [], retained: [] };
      const savedChange = readChange.get(`extension_last_change_${extension.id}`) as { value: string } | undefined;
      let change: { at: string; action: "enabled" | "disabled" } | undefined;
      try {
        const value = savedChange && JSON.parse(savedChange.value);
        if (value && (value.action === "enabled" || value.action === "disabled") && typeof value.at === "string" && Number.isFinite(Date.parse(value.at))) change = value;
      } catch { /* Older or invalid settings have no usable history. */ }
      return <li key={extension.id} className={card.card}>
        <div className={card.head}>
          <div className={card.icon}><AdminIcon name={listing.icon ?? "action-settings"} /></div>
          <div className={card.title}><div className={card.name}><h2 className="heading-03">{listing.name}</h2><span className={enabled ? card.live : card.off}>{enabled ? "Live" : "Off"}</span></div><p className="body-small">{listing.description}</p></div>
          <ExtensionToggle id={extension.id} name={listing.name} enabled={enabled} hidden={inventory.hidden} retained={inventory.retained} />
        </div>
        <div className={card.details}><h3 className="label-small">{enabled ? "What it adds" : "While it’s off"}</h3><dl>{inventory.rows.map((row) => <div className={card.row} key={row.label}><dt className="label-small">{row.label}</dt><dd className="body-small">{row.value}</dd></div>)}</dl></div>
        <div className={card.footer}><span className="label-small">{change ? <>Last {change.action} <time dateTime={change.at}>{new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(change.at))} UTC</time></> : "No change recorded yet"}</span><div className={card.links}>{enabled && listing.manage && <Link href={listing.manage.href}>{listing.manage.label} <AdminIcon name="direction-arrow-right" /></Link>}{enabled && listing.preview && <Link href={listing.preview}>Preview <AdminIcon name="direction-arrow-up-right" /></Link>}</div></div>
      </li>;
    })}</ul> : <p className="body-small">No extensions are installed.</p>}
    <GithubConnection initial={readConnection(db) ?? null} configured={configured()} />
  </>;
}
