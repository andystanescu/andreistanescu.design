import type { ReactNode } from "react";
import { AccentText } from "@/components/AccentText/AccentText";
import { SectionHeader } from "@/components/SectionHeader/SectionHeader";
import styles from "./HomepageSectionHeader.module.css";

type HomepageSectionHeaderProps = {
  eyebrow?: string;
  title: string;
  intro?: string;
  action?: ReactNode;
  className?: string;
};

export function HomepageSectionHeader({
  eyebrow,
  title,
  intro,
  action,
  className,
}: HomepageSectionHeaderProps) {
  return (
    <SectionHeader
      className={`${styles.header}${className ? ` ${className}` : ""}`}
      title={<AccentText text={title} />}
      titleClassName={`display-small ${styles.title}`}
      eyebrow={eyebrow}
      eyebrowClassName={`label-eyebrow section-subtitle ${styles.eyebrow}`}
      description={intro}
      descriptionClassName={`body-small ${styles.intro}`}
      action={action}
      actionClassName={styles.action}
    />
  );
}
