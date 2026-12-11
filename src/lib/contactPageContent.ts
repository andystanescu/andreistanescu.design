import { db } from "@/lib/db";
import { parseContactContent } from "@/lib/contactContent";
export function getContactContent() {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'contact_page_content'").get() as { value: string } | undefined;
  return parseContactContent(row?.value || "{}");
}
