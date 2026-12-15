import type { ReactNode } from "react";

type ContentCardMediaProps = {
  className: string;
  image?: string;
  children?: ReactNode;
};

/** Decorative card media, including an optional case-study motion layer. */
export function ContentCardMedia({ className, image, children }: ContentCardMediaProps) {
  return (
    <div
      className={className}
      style={image ? { backgroundImage: `url(${image})` } : undefined}
      aria-hidden="true"
    >
      {children}
    </div>
  );
}
