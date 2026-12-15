export type FeatureListItemData = {
  id: string | number;
  title: string;
  description: string;
  media?: string | null;
  number?: string;
};

type FeatureListItemProps = {
  item: FeatureListItemData;
  showMedia: boolean;
  variant: "principle" | "feature";
  showNumbers?: boolean;
  classes: {
    item: string;
    media: string;
    description: string;
    meta?: string;
    number?: string;
    titleRegion?: string;
  };
};

export function FeatureListItem({ item, showMedia, variant, showNumbers = false, classes }: FeatureListItemProps) {
  const media = showMedia && (
    <div className={classes.media}>
      {item.media && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.media} alt="" />
      )}
    </div>
  );
  const title = <h3 className="heading-03">{item.title}</h3>;

  return (
    <article className={classes.item}>
      {variant === "principle" ? (
        (showMedia || showNumbers) && (
          <div className={classes.meta}>
            {media}
            {item.number && <p className={`mono-token ${classes.number}`}>{item.number}</p>}
          </div>
        )
      ) : media}
      {variant === "feature" ? <div className={classes.titleRegion}>{title}</div> : title}
      <p className={`body-small ${classes.description}`}>{item.description}</p>
    </article>
  );
}
