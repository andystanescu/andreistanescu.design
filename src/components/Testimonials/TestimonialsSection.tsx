import type { Testimonial } from "@/lib/testimonials";
import { HomepageSectionHeader } from "@/components/home/SectionHeader/HomepageSectionHeader";
import { TestimonialsStrip } from "./TestimonialsStrip";
import styles from "./Testimonials.module.css";

/** The shared public presentation, also used by the contact editor preview. */
export function TestimonialsSection({ items, eyebrow, title, intro, preview = false }: { items: Testimonial[]; eyebrow?: string; title: string; intro?: string; preview?: boolean }) {
  if (!items.length && !preview) return null;
  return <section className={styles.section} id="testimonials"><div className={`container ${styles.inner}`}>
    <HomepageSectionHeader eyebrow={eyebrow} title={title} intro={intro} />
    {items.length ? <TestimonialsStrip items={items} /> : <p className="body-small">Publish a testimonial to see it here.</p>}
  </div></section>;
}
