import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { getExperienceCompanies, validCaseStudyCompany, updateCompanyAfterExperienceRename } from "../src/lib/caseStudyCompany.ts";

test("company options are sourced from experiences and deduplicated", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE about_experiences (company_name TEXT); INSERT INTO about_experiences VALUES (' Acme '), ('acme'), ('Other'), ('');");
  assert.equal(getExperienceCompanies(db).length, 2);
  assert.equal(validCaseStudyCompany(db, "Unknown"), false);
  assert.equal(validCaseStudyCompany(db, "Former company", "Former company"), true);
  db.close();
});

test("renaming the final matching experience preserves case study connections", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE about_experiences (company_name TEXT); CREATE TABLE case_studies (company_name TEXT); INSERT INTO about_experiences VALUES ('Old'), ('New'); INSERT INTO case_studies VALUES ('Old');");
  updateCompanyAfterExperienceRename(db, "Old", "New");
  assert.equal(db.prepare("SELECT company_name FROM case_studies").get().company_name, "Old");
  db.exec("DELETE FROM about_experiences WHERE company_name = 'Old'");
  updateCompanyAfterExperienceRename(db, "Old", "New");
  assert.equal(db.prepare("SELECT company_name FROM case_studies").get().company_name, "New");
  db.close();
});
