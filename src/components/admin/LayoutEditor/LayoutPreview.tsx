"use client";

import { useLayoutEffect, useRef, useState, type Ref } from "react";
import styles from "./LayoutEditor.module.css";

type Props = {
  title: string;
  src: string;
  frameRef?: Ref<HTMLIFrameElement>;
  onLoad?: () => void;
  ready?: boolean;
};

export function LayoutPreview({ title, src, frameRef, onLoad, ready = true }: Props) {
  const viewport = useRef<HTMLDivElement>(null);
  const [mobile, setMobile] = useState(false);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = viewport.current;
    const region = element?.closest<HTMLElement>("[data-scroll-region]");
    if (!element || !region) return;
    const observer = new ResizeObserver(() => {
      if (!element.clientWidth) return;
      const top = element.getBoundingClientRect().top - region.getBoundingClientRect().top + region.scrollTop;
      const bottom = parseFloat(getComputedStyle(region).paddingBottom);
      element.style.setProperty("--preview-height", `${Math.floor(region.clientHeight - top - bottom)}px`);
      setWidth(element.clientWidth);
    });
    // Include wrapping headers, tabs and controls above the preview.
    for (let node: HTMLElement | null = element; node; node = node.parentElement) {
      observer.observe(node);
      if (node === region) break;
    }
    return () => observer.disconnect();
  }, []);

  const deviceWidth = mobile ? 390 : Math.max(1440, width);
  const scale = width ? Math.min(1, width / deviceWidth) : 1;
  return (
    <div className={styles.preview}>
      <div className={styles.actions}>
        <button type="button" aria-pressed={!mobile} onClick={() => setMobile(false)}>Desktop</button>
        <button type="button" aria-pressed={mobile} onClick={() => setMobile(true)}>Mobile</button>
        <span>{deviceWidth}px · {Math.round(scale * 100)}%</span>
        {!ready && <span role="status">Loading preview…</span>}
      </div>
      <div ref={viewport} className={styles.viewport}>
        <div className={styles.canvas} style={{ width: mobile ? "min(100%, 390px)" : "100%", height: "100%" }}>
          <iframe
            ref={frameRef}
            title={`${title} layout preview`}
            src={src}
            style={{ width: deviceWidth, height: `${100 / scale}%`, transform: `scale(${scale})` }}
            onLoad={(event) => {
              if (onLoad) return onLoad();
              const body = event.currentTarget.contentDocument?.body;
              if (body) body.inert = true;
            }}
          />
        </div>
      </div>
    </div>
  );
}
