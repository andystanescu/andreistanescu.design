import { resolveRelatedReadings } from "@/lib/relatedReadings";
import { RelatedInsightCardView } from "./RelatedInsightCardView";

export function RelatedInsightCard({ slug, contentType = "article" }: { slug: string; contentType?: "article" | "case_study" }) {
  const [content] = resolveRelatedReadings([{ slug, contentType }]);
  if (!content) return null;
  return <RelatedInsightCardView slug={content.slug} title={content.title} contentType={contentType} minutes={content.minutes} thumbnail={content.thumbnail} />;
}
