import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { relativeRedirect } from "@/lib/relativeRedirect";
import { initializeDatabase } from "@/lib/database/initialize";
import { installedExtensions } from "@/platform/extensions/installed";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const id = String(form.get("id") || ""); const requested = form.get("enabledSwitch") === "1" ? "1" : String(form.get("enabled") || "");
  const extension = installedExtensions.find((item) => item.id === id && item.listing);
  if (!extension || !["0", "1"].includes(requested)) return relativeRedirect("/admin/extensions?error=Invalid%20extension%20selection");
  const key = `extension_enabled_${id}`;
  const write = db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
  try {
    if (extension.isEnabled() === (requested === "1")) return relativeRedirect(`/admin/extensions?saved=1&extension=${encodeURIComponent(id)}`);
    const recordChange = () => write.run(`extension_last_change_${id}`, JSON.stringify({ at: new Date().toISOString(), action: requested === "1" ? "enabled" : "disabled" }));
    if (requested === "1") {
      initializeDatabase(db, installedExtensions, () => {
        write.run(key, requested);
        if (!extension.isEnabled()) throw new Error("This extension is disabled by the server configuration.");
        recordChange();
      });
    } else {
      db.exec("BEGIN IMMEDIATE");
      try { write.run(key, requested); recordChange(); db.exec("COMMIT"); }
      catch (error) { if (db.isTransaction) db.exec("ROLLBACK"); throw error; }
    }
  } catch (error) {
    const message = error instanceof Error && error.message.includes("server configuration") ? error.message : `The extension could not be ${requested === "1" ? "enabled" : "disabled"}. Its previous setting was restored.`;
    return relativeRedirect(`/admin/extensions?error=${encodeURIComponent(message)}`);
  }
  return relativeRedirect(`/admin/extensions?saved=1&extension=${encodeURIComponent(id)}`);
}
