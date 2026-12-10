import { forwardRef, type ComponentPropsWithoutRef } from "react";
import styles from "./FilterPill.module.css";

type FilterPillProps = ComponentPropsWithoutRef<"button"> & { selected?: boolean };

/** Shared appearance; callers own filtering, keyboard and overflow behaviour. */
export const FilterPill = forwardRef<HTMLButtonElement, FilterPillProps>(function FilterPill(
  { selected, className, type = "button", ...props }, ref,
) {
  return <button {...props} ref={ref} type={type} aria-pressed={selected} className={[selected ? styles.filterActive : styles.filter, className].filter(Boolean).join(" ")} />;
});
