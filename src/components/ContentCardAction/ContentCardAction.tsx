import type { ReactNode } from "react";
import { ArrowIcon } from "@/components/Icon/ArrowIcon";

type ContentCardActionProps = {
  label: string;
  arrowSize: number;
  className?: string;
  emphasis?: boolean;
  children?: ReactNode;
};

/** A non-interactive action label inside an already linked card. */
export function ContentCardAction({ label, arrowSize, className, emphasis = false, children }: ContentCardActionProps) {
  const Element = emphasis ? "strong" : "span";
  return <Element className={className}>{label}{" "}<ArrowIcon size={arrowSize} />{children}</Element>;
}
