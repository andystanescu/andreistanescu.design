import { Nav } from "@/components/Nav/Nav";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer/Footer";
import { RichContent } from "@/components/RichContent/RichContent";
import { getPublishedPage } from "@/lib/pages";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import styles from "@/components/StubPage/StubPage.module.css";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const page = getPublishedPage("privacy");
  return page ? pageMetadata(page, "/privacy") : {};
}

export default function PrivacyPage() {
  const page = getPublishedPage("privacy");
  if (!page) notFound();

  return (
    <>
      <Nav />
      <main className={styles.main}>
        <p className="label-eyebrow" style={{ color: "var(--text-accent)" }}>
          {page.eyebrow}
        </p>
        <h1 className="display-small">{page.title}</h1>
        <RichContent html={page.body} />
        <p>Unlocking a private case study sets a cookie for up to 30 days. The site owner can see which password label was used alongside your activity on this site, including return visits while the cookie is valid. Clearing the cookie stops future associations. Earlier visits remain in the analytics history. Analytics does not store the password.</p>
      </main>
      <Footer />
    </>
  );
}
