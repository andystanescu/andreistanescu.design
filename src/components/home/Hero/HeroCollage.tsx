import { getCaseStudies } from "@/data/caseStudies";
import { db } from "@/lib/db";
import { ukDateTimeValue } from "@/lib/dateUtils";
import { extensionHeroCollageItems } from "@/platform/extensions/heroCollage";
import { installedExtensions } from "@/platform/extensions/installed";
import type { HeroCollageItem } from "@/platform/extensions/contract";
import { getSettings } from "@/lib/settings";
import type { CSSProperties } from "react";
import styles from "./HeroCollage.module.css";

type CollageItem = HeroCollageItem;

const tileOpacities = [0.2, 0.12, 0.16, 0.08, 0.14, 0.05, 0.18, 0.1];

export function HeroCollage() {
  const caseStudies: CollageItem[] = getCaseStudies()
    .slice(0, 4)
    .map((study) => ({
      ...study,
      image: study.thumbnail_image || study.cover_image,
    }))
    .filter((study) => study.image)
    .map((study) => ({
      kind: "case-study",
      slug: study.slug,
      title: study.title,
      image: study.image,
    }));

  const extensionItems = extensionHeroCollageItems(installedExtensions, db, ukDateTimeValue());

  const profileImage = getSettings().about_hero_image;
  const profile: CollageItem[] = profileImage
    ? [
        {
          kind: "profile",
          slug: "profile",
          title: "Andrei Stanescu",
          image: profileImage,
        },
      ]
    : [];

  const items = [...caseStudies, ...extensionItems, ...profile];
  if (items.length === 0) return null;

  return (
    <div className={styles.collage} aria-hidden="true">
      {items.map((item, index) => (
        <div
          className={`${styles.tile} ${styles[`tile${index + 1}`] ?? ""} ${item.kind === "profile" ? styles.profileTile : ""}`}
          key={`${item.kind}-${item.slug}`}
          style={
            {
              "--light-opacity": tileOpacities[index % tileOpacities.length],
              "--dark-opacity": tileOpacities[index % tileOpacities.length],
            } as CSSProperties
          }
        >
          <img src={item.image} alt="" loading={index < 4 ? "eager" : "lazy"} />
        </div>
      ))}
      <div className={styles.scrim} />
    </div>
  );
}
