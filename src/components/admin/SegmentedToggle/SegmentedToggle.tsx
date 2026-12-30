"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import styles from "./SegmentedToggle.module.css";

type Props = {
  label: string;
  name?: string;
  value?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  onLabel?: string;
  offLabel?: string;
  hideLabel?: boolean;
  autoSubmit?: boolean;
  disabled?: boolean;
  className?: string;
};

/** Binary segmented control; its hidden checkbox preserves existing form semantics. */
export function SegmentedToggle({ label, name, value = "on", checked, defaultChecked = false, onCheckedChange, onLabel = "On", offLabel = "Off", hideLabel = false, autoSubmit = false, disabled = false, className = "" }: Props) {
  const id = useId();
  const [internal, setInternal] = useState(defaultChecked);
  const selected = checked ?? internal;
  const trackRef = useIndicator<HTMLButtonElement>(selected ? "on" : "off");

  function select(next: boolean, form: HTMLFormElement | null) {
    if (next === selected) return;
    if (checked === undefined) setInternal(next);
    onCheckedChange?.(next);
    if (autoSubmit && form) requestAnimationFrame(() => form.requestSubmit());
  }

  return <div className={`${styles.control} ${className}`.trim()}>
    {name && <input type="checkbox" name={name} value={value} checked={selected} readOnly hidden disabled={disabled} tabIndex={-1} aria-hidden="true" />}
    {!hideLabel && <span className={styles.label} id={`${id}-label`}>{label}</span>}
    <button ref={trackRef} type="button" className={styles.track} role="switch" aria-checked={selected} aria-label={hideLabel ? label : undefined} aria-labelledby={hideLabel ? undefined : `${id}-label`} disabled={disabled} onClick={(event) => {
      const state = event.detail > 0 && event.target instanceof HTMLElement ? event.target.dataset.state : undefined;
      select(state === "on" ? true : state === "off" ? false : !selected, event.currentTarget.form);
    }}>
      <span className={styles.indicator} aria-hidden="true" />
      <span className={styles.segment} data-state="off" aria-hidden="true">{offLabel}</span>
      <span className={styles.segment} data-state="on" aria-hidden="true">{onLabel}</span>
    </button>
  </div>;
}

function useIndicator<T extends HTMLElement>(selected: string) {
  const trackRef = useRef<T>(null);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const segment = track.querySelector<HTMLElement>(`[data-state="${CSS.escape(selected)}"]`);
    if (!segment) return;
    const positionIndicator = () => {
      track.style.setProperty("--indicator-left", `${segment.offsetLeft}px`);
      track.style.setProperty("--indicator-width", `${segment.offsetWidth}px`);
      track.dataset.ready = "true";
    };
    positionIndicator();
    const observer = new ResizeObserver(positionIndicator);
    track.querySelectorAll<HTMLElement>("[data-state]").forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [selected]);
  return trackRef;
}

export function SegmentedLinks({ label, selected, options }: {
  label: string;
  selected: string;
  options: { value: string; label: string; href: string }[];
}) {
  const ref = useIndicator<HTMLElement>(selected);
  return <nav ref={ref} aria-label={label} className={`${styles.track} ${styles.links}`}>
    <span className={styles.indicator} aria-hidden="true" />
    {options.map(option => <Link key={option.value} href={option.href} scroll={false}
      data-state={option.value} className={styles.segment}
      aria-current={selected === option.value ? "page" : undefined}>
      {option.label}
    </Link>)}
  </nav>;
}
