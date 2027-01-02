import styles from "@/app/admin/(dashboard)/admin.module.css";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/pages";
import { AdminTabs } from "@/components/admin/AdminTabs/AdminTabs";
import { PageSettingsActions, PageSettingsForm } from "@/components/admin/PageSettingsForm/PageSettingsForm";
import { INSIGHTS_TABS } from "@/app/admin/(dashboard)/adminTabs";

export default async function InsightsPageSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const page = getPage("insights");

  if (!page) {
    notFound();
  }

  const redirect = "/admin/insights/settings";
  return (
    <>
      <div className={styles.pageHeaderGroup}>
      <div className={styles.pageHeader}>
        <h1 className="heading-01">Insights</h1>
        <PageSettingsActions redirect={redirect} />
      </div>
      <AdminTabs embedded tabs={INSIGHTS_TABS} active="/admin/insights/settings" />
      </div>
      <PageSettingsForm
        page={page}
        error={error}
        redirect={redirect}
        note="Eyebrow, title, and body appear at the top of /insights, above the article list."
      />
    </>
  );
}
