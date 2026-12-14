import { StatusBanner } from "@/components/admin/StatusBanner/StatusBanner";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { CategoryEditor } from "@/components/admin/CategoryEditor/CategoryEditor";
import { getCategoryEditorContribution } from "@/platform/extensions/admin";
import { CategoryDeleteActions } from "@/components/admin/CategoryDeleteActions/CategoryDeleteActions";
import { insightsAvailable } from "@/lib/features";

export const dynamic = "force-dynamic";

export default async function EditCategoryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const category = db.prepare("SELECT id, name, description FROM categories WHERE id = ?").get(id) as { id: number; name: string; description: string } | undefined;
  if (!category) notFound();
  const contribution = await getCategoryEditorContribution(db, category.id);
  return <>
    <h1 className="heading-01">{contribution?.title ?? "Edit category"}</h1>
    {error && <StatusBanner tone="error" title="The category could not be updated" focus>{error}</StatusBanner>}
    <CategoryEditor category={{ ...category }}>{contribution?.controls}</CategoryEditor>
    <CategoryDeleteActions id={category.id} name={category.name} hasService={contribution?.hasService ?? false} insightsEnabled={insightsAvailable()} />
  </>;
}
