import styles from "../../admin.module.css";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/pages";
import { AdminTabs } from "@/components/admin/AdminTabs/AdminTabs";
import { PageSettingsActions, PageSettingsForm } from "@/components/admin/PageSettingsForm/PageSettingsForm";
import { APPROACH_TABS } from "../../adminTabs";

export const dynamic = "force-dynamic";

export default async function ApproachPageSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const page = getPage("approach");

  if (!page) {
    notFound();
  }

  const redirect = "/admin/approach-steps/settings";
  return (
    <>
      <div className={styles.pageHeaderGroup}>
      <div className={styles.pageHeader}>
        <h1 className="heading-01">Approach steps</h1>
        <PageSettingsActions redirect={redirect} />
      </div>
      <AdminTabs embedded tabs={APPROACH_TABS} active="/admin/approach-steps/settings" />
      </div>
      <PageSettingsForm
        page={page}
        error={error}
        redirect={redirect}
        note="These settings now control the How I work section on /about#how-i-work. The Approach admin section remains the place to manage its content."
      />
    </>
  );
}
