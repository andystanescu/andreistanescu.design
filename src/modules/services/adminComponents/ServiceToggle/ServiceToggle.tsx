"use client";

import { SegmentedToggle } from "@/components/admin/SegmentedToggle/SegmentedToggle";
export function ServiceToggle({ categoryId, enabled, name }: { categoryId: number; enabled: boolean; name: string }) {
  return <form action={`/api/admin/categories/${categoryId}/service`} method="POST">
    <SegmentedToggle name="enabled" value="1" label={`Dedicated service for ${name}`} defaultChecked={enabled} autoSubmit />
    <noscript><button type="submit">Update service</button></noscript>
  </form>;
}
