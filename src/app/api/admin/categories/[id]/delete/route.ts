import { db } from "@/lib/db";
import { deleteCategory } from "@/lib/categoryDeletion";
import { relativeRedirect } from "@/lib/relativeRedirect";
import { installedExtensions } from "@/platform/extensions/installed";
import { prepareCategoryDeletion } from "@/platform/extensions/contract";
import { protectRetainedCategoryData } from "@/platform/extensions/categoryGuards";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d*$/.test(id)) return new Response("Invalid category", { status: 400 });
  db.exec("BEGIN IMMEDIATE");
  try {
    const retained = protectRetainedCategoryData(db, installedExtensions, Number(id));
    if (retained) { db.exec("ROLLBACK"); return relativeRedirect(`/admin/categories?error=${encodeURIComponent(retained)}`); }
    const reason = prepareCategoryDeletion(installedExtensions, db, Number(id));
    if (reason) {
      db.exec("ROLLBACK");
      return relativeRedirect(`/admin/categories?error=${encodeURIComponent(reason)}`);
    }
    const deleted = deleteCategory(db, Number(id));
    db.exec("COMMIT");
    if (!deleted) return new Response("Not found", { status: 404 });
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
  return relativeRedirect("/admin/categories");
}
