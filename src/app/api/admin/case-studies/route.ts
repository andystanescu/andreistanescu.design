import { relativeRedirect } from "@/lib/relativeRedirect";
import { overviewFromForm } from "@/lib/caseStudyOverview";
import { applyPendingCategoryAssignments } from "@/lib/pendingCategoryAssignments";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { resolveImageField } from "@/lib/uploads";
import { applyHeadingAccents } from "@/lib/headingAccents";
import { getSettings } from "@/lib/settings";
import { dateInputValue } from "@/lib/dateUtils";
import { readCategorySelection, replaceCaseStudyCategories } from "@/lib/categories";
import bcrypt from "bcryptjs";
import { getSessionSecret } from "@/lib/auth";
import { encryptCaseStudyPassword } from "@/lib/caseStudyPasswordEncryption";
import { assessmentCriteriaList, getPrimaryComplexityDrivers, parseAssessmentActivityCategories } from "@/data/caseStudyAssessment";
import { markEditorAssessmentPlacement } from "@/lib/assessmentPlacement";
import { parseCvHighlights, readCvPurposes } from "@/lib/cvHighlights";
import { validCaseStudyCompany } from "@/lib/caseStudyCompany";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const slug = String(form.get("slug") ?? "").trim();
  const eyebrow = String(form.get("eyebrow") ?? "").trim();
  let categories;
  try { categories = readCategorySelection(form); } catch { return new Response("Invalid category selection", { status: 400 }); }
  const category = categories ? categories[0]?.name ?? "" : String(form.get("category") ?? "").trim();
  const year = String(form.get("year") ?? "").trim();
  const company = String(form.get("company_name") ?? "").trim();
  if (!validCaseStudyCompany(db, company)) return new Response("Select a company from Experience.", { status: 400 });
  const projectRole = String(form.get("project_role") ?? "").trim();
  const contribution = String(form.get("contribution") ?? "").trim();
  const timeline = String(form.get("timeline") ?? "").trim();
  const scope = String(form.get("scope") ?? "").trim();
  const team = String(form.get("team") ?? "").trim();
  const title = String(form.get("title") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();
  const tags = String(form.get("tags") ?? "").trim();
  const metaTitle = String(form.get("meta_title") ?? "").trim();
  const metaDescription = String(form.get("meta_description") ?? "").trim();
  const metaKeywords = String(form.get("meta_keywords") ?? "").trim();
  const canonicalUrl = String(form.get("canonical_url") ?? "").trim();
  const ogImage = String(form.get("og_image") ?? "").trim();
  const noIndex = form.get("no_index") === "on" ? 1 : 0;
  const body = markEditorAssessmentPlacement(applyHeadingAccents(String(form.get("body") ?? "").trim()));
  const published = form.get("intent") === "publish" ? 1 : 0;
  const inProgress = form.get("in_progress") === "on" ? 1 : 0;
  const author = getSettings().author_name;
  const publishedAt = dateInputValue(String(form.get("published_at") ?? "").trim());
  const passwordRequired = form.get("password_required") === "on" ? 1 : 0;
  let additions: Array<{ name: string; password: string }> = [];
  try {
    const parsed: unknown = JSON.parse(String(form.get("password_add") ?? "[]"));
    if (Array.isArray(parsed)) additions = parsed.filter((entry): entry is { name: string; password: string } => Boolean(entry) && typeof entry.password === "string" && Boolean(entry.password.trim())).map((entry) => ({ name: typeof entry.name === "string" && entry.name.trim() ? entry.name.trim() : "Unnamed guest", password: entry.password.trim() }));
  } catch { additions = []; }
  const uniqueAdditions = additions.filter((entry, index) => additions.findIndex((other) => other.password === entry.password) === index);
  const passwordHashes = await Promise.all(uniqueAdditions.map(async (entry) => ({ ...entry, hash: await bcrypt.hash(entry.password, 12) })));

  if (!slug || !title || !description) {
    const url = new URL("/admin/case-studies/new", request.url);
    url.searchParams.set("error", "Slug, title, and description are required.");
    return relativeRedirect(url.pathname + url.search);
  }

  const coverImage = await resolveImageField(form, "cover_image", "");
  const thumbnailImage = await resolveImageField(form, "thumbnail_image", "");
  let activityCategories;
  try { activityCategories = parseAssessmentActivityCategories(JSON.parse(String(form.get("assessment_activity_categories") ?? "[]"))); }
  catch { return new Response("Engagement data could not be read.", { status: 400 }); }
  const scores = Object.fromEntries(assessmentCriteriaList.map(({ key }) => [key, Math.max(0, Math.min(5, Number(form.get(`assessment_score_${key}`)) || 0))]));
  const assessment = JSON.stringify({ scores, activityCategories, overall: String(form.get("assessment_overall") ?? "").trim(), overallDescription: String(form.get("assessment_overall_description") ?? "").trim(), primaryDrivers: getPrimaryComplexityDrivers(scores), placement: String(form.get("assessment_placement") ?? "start") });
  let cvHighlights: string;
  try {
    const highlights = parseCvHighlights(JSON.parse(String(form.get("cv_highlights") ?? "[]")));
    const ids = new Set(readCvPurposes((db.prepare("SELECT value FROM settings WHERE key = 'cv_purposes'").get() as { value: string } | undefined)?.value).map((purpose) => purpose.id));
    if (highlights.some((highlight) => highlight.purposeIds.some((purpose) => !ids.has(purpose)))) throw new Error("Invalid purpose.");
    cvHighlights = JSON.stringify(highlights);
  } catch { return new Response("CV highlights could not be saved. Check the selected purposes.", { status: 400 }); }

  const maxPosition = db
    .prepare("SELECT COALESCE(MAX(position), -1) AS max FROM case_studies")
    .get() as { max: number };

  try {
    db.exec("BEGIN IMMEDIATE");
    const result = db.prepare(
      `INSERT INTO case_studies (slug, eyebrow, category, year, project_role, contribution, timeline, scope, team, title, description, tags, body, cover_image, thumbnail_image, position, published, in_progress, author, published_at, meta_title, meta_description, meta_keywords, canonical_url, og_image, no_index, overview)
       VALUES (${Array(27).fill("?").join(",")})`
    ).run(
      slug,
      eyebrow,
      category,
      year,
      projectRole,
      contribution,
      timeline,
      scope,
      team,
      title,
      description,
      tags,
      body,
      coverImage,
      thumbnailImage,
      maxPosition.max + 1,
      published,
      inProgress,
      author,
      publishedAt,
      metaTitle,
      metaDescription,
      metaKeywords,
      canonicalUrl,
      ogImage,
      noIndex,
      overviewFromForm(form)
    );
    db.prepare("UPDATE case_studies SET hero_code = ? WHERE id = ?").run(String(form.get("hero_code") ?? "").slice(0, 100000), Number(result.lastInsertRowid));
    db.prepare("UPDATE case_studies SET assessment = ? WHERE id = ?").run(assessment, Number(result.lastInsertRowid));
    db.prepare("UPDATE case_studies SET cv_highlights = ? WHERE id = ?").run(cvHighlights, Number(result.lastInsertRowid));
    db.prepare("UPDATE case_studies SET company_name = ? WHERE id = ?").run(company, Number(result.lastInsertRowid));
    if (categories) replaceCaseStudyCategories(Number(result.lastInsertRowid), categories);
    applyPendingCategoryAssignments(db, Number(result.lastInsertRowid), slug);
    if (passwordRequired || passwordHashes.length) {
      const studyId = String(result.lastInsertRowid);
      const entries = passwordHashes.map(({ name, password, hash }) => ({ name, hash, encrypted: encryptCaseStudyPassword(password, getSessionSecret(), studyId) }));
      db.prepare("UPDATE case_studies SET password_required = ?, password_hashes = ? WHERE id = ?").run(passwordRequired, JSON.stringify(entries), studyId);
    }
    db.exec("COMMIT");
  } catch {
    if (db.isTransaction) db.exec("ROLLBACK");
    const url = new URL("/admin/case-studies/new", request.url);
    url.searchParams.set("error", `A case study with slug "${slug}" already exists.`);
    return relativeRedirect(url.pathname + url.search);
  }

  return relativeRedirect("/admin/case-studies");
}
