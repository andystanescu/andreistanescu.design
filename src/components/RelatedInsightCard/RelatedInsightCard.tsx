import { getInsightBySlug } from "@/data/insights";
import { getCaseStudyBySlug } from "@/data/caseStudies";
import { calculateReadingTime } from "@/lib/readingTime";
import { RelatedInsightCardView } from "./RelatedInsightCardView";

export function RelatedInsightCard({ slug, contentType = "article" }: { slug: string; contentType?: "article" | "case_study" }) {
  const content = contentType === "case_study" ? getCaseStudyBySlug(slug) : getInsightBySlug(slug);
  if (!content) return null;
  return <RelatedInsightCardView slug={content.slug} title={content.title} contentType={contentType} minutes={calculateReadingTime(content.body)} thumbnail={content.thumbnail_image} />;
}
