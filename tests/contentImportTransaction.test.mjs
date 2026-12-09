import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { runContentImport, recoverContentImports, validateImportAssets } from "../src/lib/contentImportTransaction.ts";

const asset = (filename, contents) => ({ filename, content: Buffer.from(contents).toString("base64") });
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "content-import-test-"));
  const uploads = join(dir, "uploads");
  mkdirSync(uploads);
  const db = new DatabaseSync(join(dir, "test.db"));
  db.exec("CREATE TABLE content (value TEXT NOT NULL); INSERT INTO content VALUES ('old')");
  return { dir, uploads, db, close() { db.close(); rmSync(dir, { recursive: true, force: true }); } };
}
const value = (db) => db.prepare("SELECT value FROM content").get().value;
const journalCount = (dir) => readdirSync(dir).filter((name) => name.startsWith(".content-import-")).length;

test("import commits database and replacement assets together", () => {
  const f = fixture();
  try {
    writeFileSync(join(f.uploads, "old.png"), "old image");
    const assets = validateImportAssets([asset("old.png", "new image"), asset("new.png", "new file")]);
    runContentImport(f.db, f.uploads, assets, () => f.db.exec("UPDATE content SET value='new'"));
    assert.equal(value(f.db), "new");
    assert.equal(readFileSync(join(f.uploads, "old.png"), "utf8"), "new image");
    assert.equal(readFileSync(join(f.uploads, "new.png"), "utf8"), "new file");
    assert.equal(journalCount(f.uploads), 0);
  } finally { f.close(); }
});

test("database and partially installed assets roll back after a failure", () => {
  const f = fixture();
  try {
    writeFileSync(join(f.uploads, "old.png"), "old image");
    const assets = validateImportAssets([asset("old.png", "replacement"), asset("new.png", "new file")]);
    assert.throws(() => runContentImport(f.db, f.uploads, assets, () => f.db.exec("UPDATE content SET value='new'"), (step) => { if (step === "before-commit") throw new Error("commit failed"); }), /commit failed/);
    assert.equal(value(f.db), "old");
    assert.equal(readFileSync(join(f.uploads, "old.png"), "utf8"), "old image");
    assert.throws(() => readFileSync(join(f.uploads, "new.png")));
    assert.equal(journalCount(f.uploads), 0);
    assert.throws(() => runContentImport(f.db, f.uploads, assets, () => { throw new Error("bad data"); }), /bad data/);
    assert.equal(readFileSync(join(f.uploads, "old.png"), "utf8"), "old image");
  } finally { f.close(); }
});

test("invalid paths, duplicates and malformed base64 are rejected", () => {
  for (const candidate of [[asset("../escape.png", "x")], [asset("a.png", "x"), asset("A.png", "y")], [{ filename: "a.png", content: "not base64!" }], [asset("..\\escape.png", "x")]]) {
    assert.throws(() => validateImportAssets(candidate));
  }
});

for (const interruptedAt of ["promoted", "before-commit", "after-commit"]) {
  test(`recovers an interrupted import at ${interruptedAt}`, () => {
    const f = fixture();
    try {
      writeFileSync(join(f.uploads, "old.png"), "old image");
      f.db.close();
      const code = `import { DatabaseSync } from 'node:sqlite'; import { runContentImport } from ${JSON.stringify(new URL("../src/lib/contentImportTransaction.ts", import.meta.url).href)}; const db = new DatabaseSync(process.argv[1]); const assets = [{filename:'old.png',content:Buffer.from('new image').toString('base64')},{filename:'new.png',content:Buffer.from('new file').toString('base64')}]; runContentImport(db,process.argv[2],assets,()=>db.exec("UPDATE content SET value='new'"),(step)=>{if(step===process.argv[3]) process.exit(73)});`;
      const child = spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e", code, join(f.dir, "test.db"), f.uploads, interruptedAt], { encoding: "utf8" });
      assert.equal(child.status, 73, child.stderr);
      const db = new DatabaseSync(join(f.dir, "test.db"));
      try {
        assert.equal(journalCount(f.uploads), 1);
        recoverContentImports(db, f.uploads);
        const committed = interruptedAt === "after-commit";
        assert.equal(value(db), committed ? "new" : "old");
        assert.equal(readFileSync(join(f.uploads, "old.png"), "utf8"), committed ? "new image" : "old image");
        if (committed) assert.equal(readFileSync(join(f.uploads, "new.png"), "utf8"), "new file");
        else assert.throws(() => readFileSync(join(f.uploads, "new.png")));
        assert.equal(journalCount(f.uploads), 0);
        recoverContentImports(db, f.uploads);
      } finally { db.close(); }
    } finally { rmSync(f.dir, { recursive: true, force: true }); }
  });
}
