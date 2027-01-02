import styles from "../../admin.module.css";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/pages";
import { AdminTabs } from "@/components/admin/AdminTabs/AdminTabs";
import { PageSettingsActions, PageSettingsForm } from "@/components/admin/PageSettingsForm/PageSettingsForm";
import { CASE_STUDIES_TABS } from "../../adminTabs";

export const dynamic = "force-dynamic";

export default async function CaseStudiesPageSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const page = getPage("work");

  if (!page) {
    notFound();
  }

  const redirect = "/admin/case-studies/settings";
  return (
    <>
      <div className={styles.pageHeaderGroup}>
      <div className={styles.pageHeader}>
        <h1 className="heading-01">Case studies</h1>
        <PageSettingsActions redirect={redirect} />
      </div>
      <AdminTabs embedded tabs={CASE_STUDIES_TABS} active="/admin/case-studies/settings" />
      </div>
      <PageSettingsForm
        page={page}
        error={error}
        redirect={redirect}
        note="Eyebrow, title, and body appear at the top of /work, above the list."
      />
    </>
  );
}
