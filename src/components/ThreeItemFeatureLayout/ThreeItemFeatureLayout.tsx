import styles from "./ThreeItemFeatureLayout.module.css";
import { FeatureListItem, type FeatureListItemData } from "@/components/FeatureListItem/FeatureListItem";

export function ThreeItemFeatureLayout({ items }: { items: FeatureListItemData[] }) {
  const hasMedia = items.some((item) => Boolean(item.media));

  return (
    <div className={styles.layout}>
      {items.map((item) => (
        <FeatureListItem key={item.id} item={item} variant="feature" showMedia={hasMedia} classes={{ item: styles.item, media: styles.media, description: styles.description, titleRegion: styles.titleRegion }} />
      ))}
    </div>
  );
}
