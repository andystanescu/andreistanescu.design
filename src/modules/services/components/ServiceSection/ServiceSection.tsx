import type { ReactNode } from "react";
import { SectionHeader } from "@/components/SectionHeader/SectionHeader";
import styles from "./ServiceSection.module.css";

export type ServiceSectionWidth = "contained" | "wide" | "full";

type ServiceSectionProps = {
  children: ReactNode;
  className?: string;
  id?: string;
  labelledBy?: string;
  width?: ServiceSectionWidth;
};

/** Shared outer shell for service detail sections. */
export function ServiceSection({
  children,
  className = "",
  id,
  labelledBy,
  width = "contained",
}: ServiceSectionProps) {
  const widthClass = width === "contained" ? "container" : styles[width];

  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={`${widthClass} ${styles.section} ${className}`.trim()}
    >
      {children}
    </section>
  );
}

type ServiceSectionHeaderProps = {
  eyebrow: string;
  title: ReactNode;
  description?: string;
  className?: string;
  eyebrowClassName?: string;
  titleClassName?: string;
  descriptionClassName?: string;
  titleId?: string;
};

/** Consistent heading, subtitle and optional introduction structure. */
export function ServiceSectionHeader({
  eyebrow,
  title,
  description,
  className = "",
  eyebrowClassName = "",
  titleClassName = "heading-02",
  descriptionClassName = "",
  titleId,
}: ServiceSectionHeaderProps) {
  return (
    <SectionHeader
      className={`${styles.header} ${className}`.trim()}
      title={title}
      titleId={titleId}
      titleClassName={titleClassName}
      eyebrow={eyebrow}
      eyebrowClassName={`label-eyebrow section-subtitle ${styles.eyebrow} ${eyebrowClassName}`.trim()}
      description={description}
      descriptionClassName={`${styles.description} ${descriptionClassName}`.trim()}
    />
  );
}
