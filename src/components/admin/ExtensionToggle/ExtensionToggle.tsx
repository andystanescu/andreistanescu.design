"use client";

import { useRef } from "react";
import styles from "@/app/admin/(dashboard)/admin.module.css";
import extensionStyles from "@/app/admin/(dashboard)/extensions/extensions.module.css";

export function ExtensionToggle({ id, name, enabled, hidden, retained }: { id: string; name: string; enabled: boolean; hidden: readonly string[]; retained: readonly string[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  return <>
    <form ref={form} action="/api/admin/extensions" method="post">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="enabled" value={enabled ? "0" : "1"} />
      <label className={`${styles.checkboxField} ${extensionStyles.toggle}`}>
        <span className="label-small">{enabled ? "On" : "Off"}</span>
        <input type="checkbox" role="switch" checked={enabled} onChange={() => enabled ? dialog.current?.showModal() : form.current?.requestSubmit()} aria-label={`Enable ${name}`} />
        <span className={styles.switch} aria-hidden="true" />
      </label>
      <noscript><button type="submit">{enabled ? `Turn off ${name}` : `Turn on ${name}`}</button></noscript>
    </form>
    <dialog ref={dialog} className={extensionStyles.dialog} aria-labelledby={`disable-${id}`}>
      <div className={extensionStyles.dialogContent}>
        <div><h2 id={`disable-${id}`} className="heading-02">Turn off {name}?</h2><p className="body-default">Visitors stop seeing it straight away. Nothing is deleted, and you can turn it back on at any time.</p></div>
        <div className={extensionStyles.dialogGroup}><h3 className="label-small">Hidden from visitors</h3><ul>{hidden.map((item) => <li key={item}>{item}</li>)}</ul></div>
        <div className={extensionStyles.dialogGroup}><h3 className="label-small">Kept</h3><ul>{retained.map((item) => <li key={item}>{item}</li>)}</ul></div>
        <div className={extensionStyles.dialogActions}><button type="button" className={styles.secondaryButton} onClick={() => dialog.current?.close()}>Keep it on</button><button type="button" className={styles.submit} onClick={() => form.current?.requestSubmit()}>Turn off {name}</button></div>
      </div>
    </dialog>
  </>;
}
