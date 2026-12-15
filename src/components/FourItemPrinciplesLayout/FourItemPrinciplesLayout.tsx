import styles from "./FourItemPrinciplesLayout.module.css";
import { FeatureListItem, type FeatureListItemData } from "@/components/FeatureListItem/FeatureListItem";

export function FourItemPrinciplesLayout({ items }: { items: FeatureListItemData[] }) {
  const hasMedia = items.some((item) => Boolean(item.media));
  const hasNumbers = items.some((item) => Boolean(item.number));

  return (
    <div className={styles.layout}>
      {items.map((item) => (
        <FeatureListItem key={item.id} item={item} variant="principle" showMedia={hasMedia} showNumbers={hasNumbers} classes={{ item: styles.item, media: styles.media, description: styles.description, meta: styles.meta, number: styles.number }} />
      ))}
    </div>
  );
}
