import styles from "@/app/admin/(dashboard)/admin.module.css";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/pages";
import { AdminTabs } from "@/components/admin/AdminTabs/AdminTabs";
import { PageSettingsActions, PageSettingsForm } from "@/components/admin/PageSettingsForm/PageSettingsForm";
import { SERVICES_TABS } from "../adminTabs";

export default async function ServicesPageSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const page = getPage("services");

  if (!page) {
    notFound();
  }

  const redirect = "/admin/services/settings";
  return (
    <>
      <div className={styles.pageHeaderGroup}>
      <div className={styles.pageHeader}>
        <h1 className="heading-01">Categories &amp; services</h1>
        <PageSettingsActions redirect={redirect} />
      </div>
      <AdminTabs embedded tabs={SERVICES_TABS} active="/admin/services/settings" />
      </div>
      <PageSettingsForm
        page={page}
        error={error}
        redirect={redirect}
        note="Eyebrow, title, and body appear at the top of /services, above the list."
      />
    </>
  );
}
