import { db } from "@/lib/db";
import { installedExtensions } from "@/platform/extensions/installed";
import { readExistingTags } from "./existingTagValues";

/** Tags remain free text; suggestions combine saved article and case-study tags. */
export function getExistingTags(): string[] {
  return readExistingTags(db, installedExtensions);
}
