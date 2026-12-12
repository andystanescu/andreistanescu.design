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
    if (requested === "1") {
      initializeDatabase(db, installedExtensions, () => {
        write.run(key, requested);
        if (!extension.isEnabled()) throw new Error("This extension is disabled by the server configuration.");
      });
    } else write.run(key, requested);
  } catch (error) {
    const message = error instanceof Error && error.message.includes("server configuration") ? error.message : "The extension could not be enabled. Its previous setting was restored.";
    return relativeRedirect(`/admin/extensions?error=${encodeURIComponent(message)}`);
  }
  return relativeRedirect("/admin/extensions?saved=1");
}
