import { db } from "@/lib/db";
import { ukDateTimeValue } from "@/lib/dateUtils";
import { readValueEvidenceOptions } from "./homepageValueContent";
import { installedExtensions } from "@/platform/extensions/installed";

export { parseValueContent } from "./homepageValueContent";
export type { ValueEvidence, ValueProposition, ValueEvidenceOption } from "./homepageValueContent";
export function getValueEvidenceOptions() { return readValueEvidenceOptions(db, ukDateTimeValue(), installedExtensions); }
