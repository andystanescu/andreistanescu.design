import { Nav } from "@/components/Nav/Nav";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer/Footer";
import { RichContent } from "@/components/RichContent/RichContent";
import { ContactForm } from "@/components/ContactForm/ContactForm";
import { TestimonialCard } from "@/components/Testimonials/TestimonialCard";
import { getTestimonials } from "@/lib/testimonials";
import { getPublishedPage } from "@/lib/pages";
import { pageMetadata } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { getContactContent } from "@/lib/contactPageContent";
import { readCvPurposes } from "@/lib/cvHighlights";
import { db } from "@/lib/db";
import type { Metadata } from "next";
import styles from "./contact.module.css";

export const dynamic = "force-dynamic";
export function generateMetadata(): Metadata { const page = getPublishedPage("contact"); return page ? pageMetadata(page, "/contact") : {}; }
function safeExternal(value: string) { try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? url.href : ""; } catch { return ""; } }
export default function ContactPage() {
  const page = getPublishedPage("contact"); if (!page) notFound();
  const settings = getSettings(); const content = getContactContent(); const testimonials = getTestimonials();
  const purposeRow = db.prepare("SELECT value FROM settings WHERE key = 'cv_purposes'").get() as { value: string } | undefined;
  const purposes = readCvPurposes(purposeRow?.value);
  const linkedin = safeExternal(content.linkedin); const booking = safeExternal(content.booking);
  return <><Nav /><main className={styles.main}>
    <section className={styles.hero}><div className={`container ${styles.heroGrid}`}><div className={styles.intro}>
      <div className={styles.heading}><p className="label-eyebrow">{page.eyebrow}</p><h1 className="display-large">{page.title}</h1><div className="body-large"><RichContent html={page.body} /></div></div>
      <div className={styles.person}><div className={styles.personHeading}>{settings.about_hero_image && <img src={settings.about_hero_image} alt="" className={styles.avatar} />}<div><p className="label-small">You’ll hear back from me</p><h2 className="heading-03">{settings.author_name}</h2>{content.role && <p className="body-small">{content.role}</p>}</div></div>
        <dl className={styles.details}>{content.reply && <div><dt>Reply</dt><dd>{content.reply}</dd></div>}{content.location && <div><dt>Based in</dt><dd>{content.location}</dd></div>}{content.email && <div><dt>Email</dt><dd><a href={`mailto:${content.email}`}>{content.email}</a></dd></div>}{linkedin && <div><dt>Elsewhere</dt><dd><a href={linkedin} target="_blank" rel="noopener noreferrer">LinkedIn ↗</a></dd></div>}</dl>
        {booking && <a className={styles.booking} href={booking} target="_blank" rel="noopener noreferrer">Book a call →</a>}
      </div></div><ContactForm purposes={purposes} /></div></section>
    {content.testimonialsVisible && testimonials.length > 0 && <section className={styles.testimonials}><div className={`container ${styles.testimonialGrid}`}><div><p className="label-eyebrow">In their words</p><p className="body-small">From people I’ve worked with.</p></div><div className={styles.testimonialStrip} aria-label="Testimonials" tabIndex={0}>{testimonials.map((item) => <TestimonialCard key={item.id} item={item} />)}</div></div></section>}
    {content.stepsVisible && (content.stepsTitle || content.stepsIntro || content.steps.some((step) => step.title || step.body)) && <section className={styles.next}><div className={`container ${styles.sectionInner}`}><div className={styles.nextHeading}><div><p className="label-eyebrow">What happens next</p><h2 className="heading-01">{content.stepsTitle}</h2></div>{content.stepsIntro && <p className="body-default">{content.stepsIntro}</p>}</div><div className={styles.steps}>{content.steps.filter((step) => step.title || step.body).map((step, index) => <article key={index}><span>{String(index + 1).padStart(2, "0")}</span><h3 className="heading-03">{step.title}</h3><p className="body-small">{step.body}</p></article>)}</div></div></section>}
    {content.faqVisible && content.faq.some((item) => item.title || item.body) && <section className={styles.faq}><div className={`container ${styles.sectionInner}`}><div><p className="label-eyebrow">Questions</p><h2 className="heading-01">Before you get in touch</h2></div><div className={styles.faqGrid}>{content.faq.filter((item) => item.title || item.body).map((item, index) => <article key={index}><h3 className="heading-03">{item.title}</h3><p className="body-default">{item.body}</p></article>)}</div></div></section>}
  </main><Footer hideContactCta /></>;
}
