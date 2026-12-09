import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { insightsAvailable } from "./features";
import { installedExtensions } from "@/platform/extensions/installed";
import { initializeDatabase } from "./database/initialize";
import { recoverContentImports } from "./contentImportTransaction";
import { getUploadsDir } from "./uploads";

// Use Node built-in SQLite with a configurable storage directory.
// No provider-specific runtime or native compilation is required.
// Render's persistent disk is available to the running service, but not to
// `next build`, which imports route modules while collecting page data.
// Use disposable build storage during that phase and the configured disk at
// runtime so build-time initialization never touches an unavailable mount.
const isProductionBuild = process.env.NEXT_PHASE === "phase-production-build";
const dataDir = isProductionBuild
  ? join(tmpdir(), "conscept-build-data")
  : process.env.DATA_DIR?.trim() || join(process.cwd(), "data");
if (!existsSync(/*turbopackIgnore: true*/ dataDir)) mkdirSync(/*turbopackIgnore: true*/ dataDir, { recursive: true });
const dbPath = join(dataDir, "conscept.db");

// Reuse one connection across hot-reloads in dev and across requests in
// prod (a fresh DatabaseSync per request would be wasteful and, for a
// file-backed db, unnecessary).
const globalForDb = globalThis as unknown as { __conscept_db?: DatabaseSync };

export const db = globalForDb.__conscept_db ?? new DatabaseSync(dbPath);
globalForDb.__conscept_db = db;

// Allow concurrent application workers to finish SQLite initialization.
db.exec("PRAGMA busy_timeout = 30000;");

initializeDatabase(db, installedExtensions, insightsAvailable());
// Build-time databases are disposable and must never decide the fate of files
// belonging to the persistent runtime database.
if (!isProductionBuild) recoverContentImports(db, getUploadsDir());
