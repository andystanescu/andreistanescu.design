import { Nav } from "@/components/Nav/Nav";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer/Footer";
import { RichContent } from "@/components/RichContent/RichContent";
import { ContactForm } from "@/components/ContactForm/ContactForm";
import { PageHero } from "@/components/PageHero/PageHero";
import { getPublishedPage } from "@/lib/pages";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import styles from "./contact.module.css";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const page = getPublishedPage("contact");
  return page ? pageMetadata(page, "/contact") : {};
}

export default function ContactPage() {
  const page = getPublishedPage("contact");
  if (!page) notFound();
  const personal = getSettings().logo_identity === "personal";

  return (
    <>
      <Nav />
      <main className={styles.main}>
        <PageHero variant="index" eyebrow={page.eyebrow} title={page.title} standfirst={<RichContent html={page.body} />} />
        <section className={styles.contactArea}>
          <div className={`container ${styles.contactComposition}`}>
            <div className={styles.formColumn}>
              <ContactForm personal={personal} />
            </div>
            <aside className={styles.reassurance}>
              <div>
                <p className="label-eyebrow" style={{ color: "var(--text-accent)" }}>WHAT HAPPENS NEXT</p>
                <h2 className="heading-01">A thoughtful first conversation,<br />with no hard sell.</h2>
              </div>
              <p className="body-default" style={{ color: "var(--text-secondary)" }}>
                {personal ? "I listen, ask the right questions and suggest a sensible next step." : "We listen, ask the right questions and suggest a sensible next step."}
              </p>
            </aside>
          </div>
        </section>
      </main>
      <Footer hideContactCta />
    </>
  );
}
