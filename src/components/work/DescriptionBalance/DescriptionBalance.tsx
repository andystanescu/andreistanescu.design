"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Match the shortest description in each actual grid row, including after filtering or resizing. */
export function DescriptionBalance({ children, className }: { children: ReactNode; className: string }) {
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = grid.current;
    if (!root) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const cards = [...root.querySelectorAll<HTMLElement>(":scope > [data-project-card]")].filter((card) => card.getClientRects().length > 0);
      const rows = new Map<number, Array<{ element: HTMLElement; lines: number }>>();
      for (const card of cards) {
        const description = card.querySelector<HTMLElement>("[data-project-description]");
        if (!description) continue;
        const style = getComputedStyle(description);
        const lineHeight = parseFloat(style.lineHeight);
        if (!lineHeight || !description.clientWidth) continue;
        const copy = description.cloneNode(true) as HTMLElement;
        Object.assign(copy.style, { position: "fixed", left: "-10000px", top: "0", width: `${description.clientWidth}px`, height: "auto", maxHeight: "none", display: "block", overflow: "visible", visibility: "hidden", webkitLineClamp: "unset", margin: "0" });
        description.parentElement?.appendChild(copy);
        const lines = Math.max(1, Math.round(copy.getBoundingClientRect().height / lineHeight));
        copy.remove();
        const row = rows.get(card.offsetTop) ?? [];
        row.push({ element: description, lines });
        rows.set(card.offsetTop, row);
      }
      for (const row of rows.values()) {
        const shortest = Math.min(...row.map(({ lines }) => lines));
        for (const { element } of row) {
          if (row.length > 1) element.style.setProperty("--description-lines", String(shortest));
          else element.style.removeProperty("--description-lines");
        }
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    observer.observe(root);
    const changes = new MutationObserver(schedule);
    changes.observe(root, { childList: true });
    document.fonts?.ready.then(schedule).catch(() => {});
    schedule();
    return () => { observer.disconnect(); changes.disconnect(); if (frame) cancelAnimationFrame(frame); };
  }, [children]);
  return <div ref={grid} className={className}>{children}</div>;
}
