"use client";

import styles from "@/app/admin/(dashboard)/admin.module.css";

export function ExtensionToggle({ id, name, enabled }: { id: string; name: string; enabled: boolean }) {
  return <form action="/api/admin/extensions" method="post">
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="enabled" defaultValue="0" />
    <label className={styles.checkboxField}>
      <input type="checkbox" role="switch" name="enabledSwitch" value="1" defaultChecked={enabled} onChange={(event) => {
        const form = event.currentTarget.form;
        const value = form?.elements.namedItem("enabled");
        if (value instanceof HTMLInputElement) value.value = event.currentTarget.checked ? "1" : "0";
        form?.requestSubmit();
      }} aria-label={`Enable ${name}`} />
      <span className={styles.switch} aria-hidden="true" />
      <span className="body-small">{enabled ? "Enabled" : "Disabled"}</span>
    </label>
    <noscript><button type="submit">Save extension status</button></noscript>
  </form>;
}
