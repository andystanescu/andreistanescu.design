import type { DatabaseSync } from "node:sqlite";
import type { PlatformExtension } from "./contract";

type Guard = { extension_id: string; data_table: string; relation_table: string; category_column: string; migration_setting: string; message: string };
const identifier = (value: string) => /^[a-z][a-z0-9_]*$/.test(value);

export function registerCategoryGuards(db: DatabaseSync, extensions: readonly PlatformExtension[]) {
  const save = db.prepare(`INSERT INTO extension_category_guards VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(extension_id) DO UPDATE SET data_table=excluded.data_table, relation_table=excluded.relation_table, category_column=excluded.category_column, migration_setting=excluded.migration_setting, message=excluded.message`);
  for (const extension of extensions) {
    const guard = extension.categories?.retainedDataGuard;
    if (!guard) continue;
    if (![guard.dataTable, guard.relationTable, guard.categoryColumn].every(identifier) || (guard.migrationSetting !== undefined && !identifier(guard.migrationSetting)) || !guard.message.trim()) throw new Error(`Invalid category guard for ${extension.id}`);
    save.run(extension.id, guard.dataTable, guard.relationTable, guard.categoryColumn, guard.migrationSetting ?? "", guard.message);
  }
}

/** Block unsafe deletion when an extension cannot review its retained records. */
export function protectRetainedCategoryData(db: DatabaseSync, extensions: readonly PlatformExtension[], categoryId: number): string | undefined {
  const guards = db.prepare("SELECT * FROM extension_category_guards").all() as Guard[];
  const exists = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?");
  for (const guard of guards) {
    if (extensions.some((extension) => extension.id === guard.extension_id && extension.isEnabled() && extension.categories?.beforeDelete)) continue;
    if (![guard.data_table, guard.relation_table, guard.category_column].every(identifier) || (guard.migration_setting !== "" && !identifier(guard.migration_setting))) throw new Error("Invalid stored category guard");
    if (!exists.get(guard.data_table)) continue;
    if ((guard.migration_setting && !db.prepare("SELECT 1 FROM settings WHERE key = ?").get(guard.migration_setting)) || !exists.get(guard.relation_table)) return guard.message;
    const columns = db.prepare(`PRAGMA table_info("${guard.relation_table}")`).all() as { name: string }[];
    if (!columns.some((column) => column.name === guard.category_column)) return guard.message;
    if (db.prepare(`SELECT 1 FROM "${guard.relation_table}" WHERE "${guard.category_column}" = ?`).get(categoryId)) return guard.message;
  }
}
