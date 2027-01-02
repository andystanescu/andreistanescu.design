"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SegmentedToggle } from "../SegmentedToggle/SegmentedToggle";

export function ExperienceVisibility({ id, visible, label }: { id: number; visible: boolean; label: string }) {
  const router = useRouter();
  const [checked, setChecked] = useOptimistic(visible);
  const [saving, startTransition] = useTransition();
  const [error, setError] = useState(false);

  async function save(next: boolean) {
    setError(false);
    setChecked(next);
    try {
      const response = await fetch(`/api/admin/about-experiences/${id}/visibility`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ visible: next }),
      });
      if (!response.ok || (await response.json()).visible !== next) throw new Error();
      router.refresh();
    } catch {
      setError(true);
    }
  }

  return <>
    <SegmentedToggle label={label} hideLabel onLabel="Show" offLabel="Hide"
      checked={checked} disabled={saving} onCheckedChange={next => startTransition(() => save(next))} />
    {error && <span role="alert" className="body-small">Could not save visibility. Try again.</span>}
  </>;
}
