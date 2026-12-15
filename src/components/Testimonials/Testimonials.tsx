import { getSection as getHomepageSection } from "@/lib/homepage";
import { getSection as getAboutSection } from "@/lib/about";
import { getTestimonials } from "@/lib/testimonials";
import { TestimonialsSection } from "./TestimonialsSection";

export function Testimonials({ page, preview = false }: { page: "homepage" | "about"; preview?: boolean }) {
  const section = page === "homepage" ? getHomepageSection("testimonials") : getAboutSection("testimonials");
  const items = getTestimonials();
  if (!section) return null;
  return <TestimonialsSection items={items} eyebrow={section.eyebrow} title={section.headline} intro={section.description} preview={preview} />;
}
