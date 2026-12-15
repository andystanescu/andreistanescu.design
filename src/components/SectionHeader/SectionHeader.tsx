import type { ReactNode } from "react";

type SectionHeaderProps = {
  title: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  titleId?: string;
  className?: string;
  titleClassName?: string;
  eyebrowClassName?: string;
  descriptionClassName?: string;
  actionClassName?: string;
};

/** Shared section heading structure; callers supply their visual treatment. */
export function SectionHeader({
  title, eyebrow, description, action, titleId, className,
  titleClassName, eyebrowClassName, descriptionClassName, actionClassName,
}: SectionHeaderProps) {
  return (
    <header className={className}>
      <h2 id={titleId} className={titleClassName}>{title}</h2>
      {eyebrow && <p className={eyebrowClassName}>{eyebrow}</p>}
      {description && <p className={descriptionClassName}>{description}</p>}
      {action && <div className={actionClassName}>{action}</div>}
    </header>
  );
}
