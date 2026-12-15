import type { Testimonial } from "@/lib/testimonials";
import { TestimonialCard } from "./TestimonialCard";
import styles from "./Testimonials.module.css";

export function TestimonialsStrip({ items }: { items: Testimonial[] }) {
  return <div className={styles.strip} aria-label="Testimonials" tabIndex={0}>{items.map((item) => <TestimonialCard key={item.id} item={item} />)}</div>;
}
