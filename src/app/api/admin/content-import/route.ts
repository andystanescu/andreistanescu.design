import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { mkdir, writeFile } from "fs/promises";
import { existsSync } from "fs";
import { basename, join } from "path";
import { getUploadsDir } from "@/lib/uploads";
import { createPublishedTheme, DEFAULT_PALETTE_ANCHORS, isHexColor, parsePublishedTheme, type PaletteAnchors } from "@/lib/themePalette";
import { insightsAvailable, servicesAvailable } from "@/lib/features";
import { applyPendingCategoryAssignments } from "@/lib/pendingCategoryAssignments";
import { importCategoryAssignments, importCoreCategories } from "@/lib/coreCategoryTransfer";
import { uploadFilenames } from "@/lib/contentTransfer";
import { parseCvHighlights, parseCvPurposes } from "@/lib/cvHighlights";
import { parseCvSkills } from "@/lib/cvSkills";

type ContentRecord = Record<string, unknown>;

function text(record: ContentRecord, key: string, fallback = "") {
  return typeof record[key] === "string" ? record[key] : fallback;
}

function integer(record: ContentRecord, key: string, fallback = 0) {
  return typeof record[key] === "number" ? Math.round(record[key] as number) : fallback;
}

function list(value: unknown) {
  return Array.isArray(value) ? JSON.stringify(value) : typeof value === "string" ? value : "[]";
}

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose a content JSON file first." }, { status: 400 });
    }

    const payload = JSON.parse(await file.text()) as {
      format?: string;
      version?: number;
      caseStudies?: ContentRecord[];
      insights?: ContentRecord[];
      pages?: ContentRecord[];
      pageConfiguration?: ContentRecord[];
      experiences?: ContentRecord[];
      analyticsEvents?: ContentRecord[];
      testimonials?: ContentRecord[];
      assets?: { filename?: string; content?: string }[];
      configuration?: {
        categories?: ContentRecord[];
        categoryAssignments?: ContentRecord[];
        settings?: ContentRecord[];
        homepageSections?: ContentRecord[];
        services?: ContentRecord[];
        approachSteps?: ContentRecord[];
        aboutSections?: ContentRecord[];
        aboutPhilosophyItems?: ContentRecord[];
        aboutHighlightItems?: ContentRecord[];
      };
    };
    if (payload.format !== "conscept-content" || payload.version !== 1) {
      return NextResponse.json({ error: "This is not a compatible ConScept content export." }, { status: 400 });
    }


    const caseStudies = Array.isArray(payload.caseStudies) ? payload.caseStudies : [];
    const insights = Array.isArray(payload.insights) ? payload.insights : [];
    const pages = Array.isArray(payload.pages)
      ? payload.pages
      : Array.isArray(payload.pageConfiguration)
        ? payload.pageConfiguration
        : [];
    const experiences = Array.isArray(payload.experiences) ? payload.experiences : [];
    const analyticsEvents = Array.isArray(payload.analyticsEvents) ? payload.analyticsEvents : [];
    const testimonials = Array.isArray(payload.testimonials) ? payload.testimonials : [];
    const configuration = payload.configuration ?? {};
    if (!insightsAvailable() && insights.length) return NextResponse.json({ error: "This file contains articles. Enable Insights before importing it; no content was imported." }, { status: 400 });
    if (!servicesAvailable() && Array.isArray(configuration.services) && configuration.services.length) return NextResponse.json({ error: "This file contains service content. Enable Services before importing it; no content was imported." }, { status: 400 });
    const assignments = Array.isArray(configuration.categoryAssignments) ? configuration.categoryAssignments : [];
    for (const record of assignments) {
      const slug = text(record, "slug").trim();
      if (!slug || !Array.isArray(record.category_names)) return NextResponse.json({ error: "The export contains an invalid category assignment." }, { status: 400 });
    }
    const importedSettings = Array.isArray(configuration.settings) ? configuration.settings : [];
    const importedSettingValues = new Map(importedSettings.map((record) => [text(record, "key"), text(record, "value")]));
    if (importedSettingValues.has("cv_purposes")) {
      try { parseCvPurposes(JSON.parse(importedSettingValues.get("cv_purposes")!)); }
      catch { return NextResponse.json({ error: "The export contains invalid CV purposes." }, { status: 400 }); }
    }
    if (importedSettingValues.has("about_cv_skills")) {
      try { parseCvSkills(JSON.parse(importedSettingValues.get("about_cv_skills")!)); }
      catch { return NextResponse.json({ error: "The export contains invalid CV skills." }, { status: 400 }); }
    }
    for (const record of caseStudies) {
      if (typeof record.cv_highlights === "string") {
        try { parseCvHighlights(JSON.parse(record.cv_highlights)); }
        catch { return NextResponse.json({ error: "The export contains invalid CV highlights." }, { status: 400 }); }
      }
    }
    const themeSettingKeys = ["theme_config", "theme_primary_500", "theme_secondary_500", "theme_accent_500", "theme_neutral_500", "theme_customized"];
    const hasThemeSettings = themeSettingKeys.some((key) => importedSettingValues.has(key));
    let importedTheme: { kind: "publish"; config: string; anchors: PaletteAnchors } | { kind: "reset" } | null = null;
    const importedThemeConfig = importedSettingValues.get("theme_config") ?? "";
    if (importedThemeConfig) {
      const parsedTheme = parsePublishedTheme(importedThemeConfig);
      if (!parsedTheme) return NextResponse.json({ error: "The export contains an invalid or unsupported theme configuration." }, { status: 400 });
      try {
        const migratedTheme = createPublishedTheme(parsedTheme.anchors, parsedTheme.publishedAt, parsedTheme.overrides);
        importedTheme = { kind: "publish", config: JSON.stringify(migratedTheme), anchors: migratedTheme.anchors };
      } catch (error) {
        const message = error instanceof Error ? error.message : "The exported theme cannot be resolved safely.";
        return NextResponse.json({ error: message }, { status: 400 });
      }
    } else if (hasThemeSettings) {
      const customized = importedSettingValues.get("theme_customized") === "1";
      if (customized) {
        const anchors = {
          primary: importedSettingValues.get("theme_primary_500") ?? DEFAULT_PALETTE_ANCHORS.primary,
          secondary: importedSettingValues.get("theme_secondary_500") ?? DEFAULT_PALETTE_ANCHORS.secondary,
          accent: importedSettingValues.get("theme_accent_500") ?? DEFAULT_PALETTE_ANCHORS.accent,
          neutral: importedSettingValues.get("theme_neutral_500") ?? DEFAULT_PALETTE_ANCHORS.neutral,
        };
        if (Object.values(anchors).some((color) => !isHexColor(color))) return NextResponse.json({ error: "The export contains an invalid 500 color anchor." }, { status: 400 });
        try {
          const migratedTheme = createPublishedTheme(anchors);
          importedTheme = { kind: "publish", config: JSON.stringify(migratedTheme), anchors: migratedTheme.anchors };
        } catch (error) {
          const message = error instanceof Error ? error.message : "The exported theme cannot be resolved safely.";
          return NextResponse.json({ error: message }, { status: 400 });
        }
      } else {
        importedTheme = { kind: "reset" };
      }
    }

    if (Array.isArray(payload.assets)) {
      const uploadsDir = getUploadsDir();
      await mkdir(uploadsDir, { recursive: true });
      for (const asset of payload.assets) {
        const filename = typeof asset.filename === "string" ? basename(asset.filename) : "";
        if (!filename || filename !== asset.filename || typeof asset.content !== "string") continue;
        await writeFile(join(uploadsDir, filename), Buffer.from(asset.content, "base64"));
      }
    }

    const missingInsightMedia = [...uploadFilenames(insights)].filter((filename) => !existsSync(join(getUploadsDir(), basename(filename))));

    db.exec("BEGIN");
    try {
      const saveSetting = db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
      for (const record of importedSettings) {
        const key = text(record, "key").trim();
        if (key && !["admin_credentials", "session_secret", "shared_categories_v1", "insights_schema_v1", "insights_categories_v1"].includes(key) && !themeSettingKeys.includes(key)) saveSetting.run(key, text(record, "value"));
      }
      if (importedTheme?.kind === "publish") {
        saveSetting.run("theme_config", importedTheme.config);
        saveSetting.run("theme_primary_500", importedTheme.anchors.primary);
        saveSetting.run("theme_secondary_500", importedTheme.anchors.secondary);
        saveSetting.run("theme_accent_500", importedTheme.anchors.accent);
        saveSetting.run("theme_neutral_500", importedTheme.anchors.neutral);
        saveSetting.run("theme_customized", "1");
      } else if (importedTheme?.kind === "reset") {
        saveSetting.run("theme_config", "");
        saveSetting.run("theme_primary_500", DEFAULT_PALETTE_ANCHORS.primary);
        saveSetting.run("theme_secondary_500", DEFAULT_PALETTE_ANCHORS.secondary);
        saveSetting.run("theme_accent_500", DEFAULT_PALETTE_ANCHORS.accent);
        saveSetting.run("theme_neutral_500", DEFAULT_PALETTE_ANCHORS.neutral);
        saveSetting.run("theme_customized", "0");
      }

      const homepageSections = Array.isArray(configuration.homepageSections) ? configuration.homepageSections : [];
      importCoreCategories(db, Array.isArray(configuration.categories) ? configuration.categories : []);
      if (insightsAvailable() && Array.isArray(configuration.categories)) { const { migrateInsightsCategories } = await import("@/modules/insights/migration"); migrateInsightsCategories(db); }
      const saveHomepageSection = db.prepare(`INSERT OR REPLACE INTO homepage_sections
        (key, eyebrow, headline, description, position, fixed, cta_primary_label,
         cta_primary_href, cta_secondary_label, cta_secondary_href, visible, content)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const record of homepageSections) {
        const key = text(record, "key").trim();
        if (key) saveHomepageSection.run(key, text(record, "eyebrow"), text(record, "headline"), text(record, "description"), integer(record, "position"), integer(record, "fixed"), text(record, "cta_primary_label"), text(record, "cta_primary_href"), text(record, "cta_secondary_label"), text(record, "cta_secondary_href"), integer(record, "visible", 1), text(record, "content", "{}"));
      }

      const services = Array.isArray(configuration.services) ? configuration.services : [];
      for (const record of services) {
        const slug = text(record, "slug").trim();
        const title = (text(record, "category_name") || text(record, "title")).trim();
        if (!slug || !title) throw new Error("A service in the export is missing its URL or category name.");
        const bySlug = db.prepare("SELECT id, category_id FROM service_items WHERE slug = ?").get(slug) as { id: number; category_id: number } | undefined;
        const namedCategory = db.prepare("SELECT category_id FROM category_legacy_names WHERE name = ? COLLATE NOCASE").get(title) as { category_id: number } | undefined;
        if (bySlug && namedCategory && bySlug.category_id !== namedCategory.category_id) throw new Error(`Service ${slug} belongs to a different category.`);
        let categoryId = namedCategory?.category_id ?? bySlug?.category_id;
        if (!categoryId) {
          const known = db.prepare("SELECT category_id FROM category_legacy_names WHERE name = ? COLLATE NOCASE").get(title) as { category_id: number } | undefined;
          categoryId = known?.category_id;
          if (!categoryId) {
            const created = db.prepare("INSERT INTO categories(name, description, position) VALUES (?, ?, (SELECT COALESCE(MAX(position), -1) + 1 FROM categories))").run(title, text(record, "description"));
            categoryId = Number(created.lastInsertRowid);
            db.prepare("INSERT INTO category_legacy_names(name, category_id) VALUES (?, ?)").run(title, categoryId);
          }
        }
        const byCategory = db.prepare("SELECT id FROM service_items WHERE category_id = ?").get(categoryId) as { id: number } | undefined;
        if (bySlug && byCategory && bySlug.id !== byCategory.id) throw new Error(`Service ${slug} conflicts with an existing category.`);
        const serviceId = bySlug?.id ?? byCategory?.id;
        const values = [slug, title, text(record, "description"), text(record, "icon"), text(record, "body"), integer(record, "show_on_homepage"), integer(record, "position"), integer(record, "published", 1), text(record, "card_size", "standard"), integer(record, "service_enabled", integer(record, "published", 1)), categoryId, text(record, "template_key"), text(record, "hero_lead"), text(record, "hero_description"), text(record, "section_content", "{}"), text(record, "section_settings", "{}")] as const;
        if (serviceId) db.prepare(`UPDATE service_items SET slug=?, title=?, description=?, icon=?, body=?, show_on_homepage=?, position=?, published=?, card_size=?, service_enabled=?, category_id=?, template_key=?, hero_lead=?, hero_description=?, section_content=?, section_settings=? WHERE id=?`).run(...values, serviceId);
        else db.prepare(`INSERT INTO service_items (slug, title, description, icon, body, show_on_homepage, position, published, card_size, service_enabled, category_id, template_key, hero_lead, hero_description, section_content, section_settings) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(...values);
      }

      const approachSteps = Array.isArray(configuration.approachSteps) ? configuration.approachSteps : [];
      const saveApproachStep = db.prepare(`INSERT OR REPLACE INTO approach_steps
        (id, title, description, icon, show_on_homepage, position, published)
        VALUES (?, ?, ?, ?, ?, ?, ?)`);
      for (const record of approachSteps) {
        const title = text(record, "title").trim();
        if (title) saveApproachStep.run(integer(record, "id"), title, text(record, "description"), text(record, "icon"), integer(record, "show_on_homepage"), integer(record, "position"), integer(record, "published", 1));
      }

      const aboutSections = Array.isArray(configuration.aboutSections) ? configuration.aboutSections : [];
      const saveAboutSection = db.prepare(`INSERT OR REPLACE INTO about_sections
        (key, eyebrow, headline, description, position, fixed, visible, cta_label)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const record of aboutSections) {
        const key = text(record, "key").trim();
        if (key) saveAboutSection.run(key, text(record, "eyebrow"), text(record, "headline"), text(record, "description"), integer(record, "position"), integer(record, "fixed"), integer(record, "visible", 1), text(record, "cta_label"));
      }

      const philosophyItems = Array.isArray(configuration.aboutPhilosophyItems) ? configuration.aboutPhilosophyItems : [];
      const savePhilosophyItem = db.prepare(`INSERT OR REPLACE INTO about_philosophy_items
        (id, title, description, icon, position, published)
        VALUES (?, ?, ?, ?, ?, ?)`);
      for (const record of philosophyItems) {
        const title = text(record, "title").trim();
        if (title) savePhilosophyItem.run(integer(record, "id"), title, text(record, "description"), text(record, "icon"), integer(record, "position"), integer(record, "published", 1));
      }

      const highlightItems = Array.isArray(configuration.aboutHighlightItems) ? configuration.aboutHighlightItems : [];
      const saveHighlightItem = db.prepare(`INSERT OR REPLACE INTO about_highlight_items
        (id, title, description, icon, position, published)
        VALUES (?, ?, ?, ?, ?, ?)`);
      for (const record of highlightItems) {
        const title = text(record, "title").trim();
        if (title) saveHighlightItem.run(integer(record, "id"), title, text(record, "description"), text(record, "icon"), integer(record, "position"), integer(record, "published", 1));
      }

      const upsertCaseStudy = db.prepare(
        `INSERT INTO case_studies
          (slug, eyebrow, title, description, tags, position, published, in_progress, body, body_draft, body_draft_enabled,
           cover_image, thumbnail_image, category, year, project_role, contribution, timeline, scope, team, outcome_eyebrow,
           outcome_title, metrics, assessment, password_required, password_hashes,
           author, published_at, meta_title, meta_description, meta_keywords,
           canonical_url, og_image, no_index)
         VALUES (${Array(34).fill("?").join(",")})
         ON CONFLICT(slug) DO UPDATE SET
          eyebrow=excluded.eyebrow, title=excluded.title, description=excluded.description,
          tags=excluded.tags, position=excluded.position, published=excluded.published,
          in_progress=excluded.in_progress,
          body=excluded.body, body_draft=excluded.body_draft, body_draft_enabled=excluded.body_draft_enabled, cover_image=excluded.cover_image,
          thumbnail_image=excluded.thumbnail_image, category=excluded.category,
          year=excluded.year, project_role=excluded.project_role, contribution=excluded.contribution,
          timeline=excluded.timeline, scope=excluded.scope, team=excluded.team,
          outcome_eyebrow=excluded.outcome_eyebrow,
          outcome_title=excluded.outcome_title, metrics=excluded.metrics,
          assessment=excluded.assessment, password_required=excluded.password_required,
          password_hashes=excluded.password_hashes, author=excluded.author,
          published_at=excluded.published_at, meta_title=excluded.meta_title,
          meta_description=excluded.meta_description, meta_keywords=excluded.meta_keywords,
          canonical_url=excluded.canonical_url, og_image=excluded.og_image,
          no_index=excluded.no_index`
      );
      for (const record of caseStudies) {
        const slug = text(record, "slug").trim();
        const title = text(record, "title").trim();
        if (!slug || !title) continue;
        upsertCaseStudy.run(
          slug, text(record, "eyebrow"), title, text(record, "description"),
          text(record, "tags"), integer(record, "position"), integer(record, "published", 1), integer(record, "in_progress"),
          text(record, "body"), typeof record.body_draft === "string" ? record.body_draft : null, integer(record, "body_draft_enabled"), text(record, "cover_image"), text(record, "thumbnail_image"),
          text(record, "category"), text(record, "year"), text(record, "project_role"), text(record, "contribution"), text(record, "timeline"), text(record, "scope"), text(record, "team"), text(record, "outcome_eyebrow", "OUTCOMES"),
          text(record, "outcome_title"), list(record.metrics), list(record.assessment),
          integer(record, "password_required"), list(record.password_hashes),
          text(record, "author", "Andrei Stanescu"), text(record, "published_at"),
          text(record, "meta_title"), text(record, "meta_description"), text(record, "meta_keywords"),
          text(record, "canonical_url"), text(record, "og_image"), integer(record, "no_index")
        );
        if (typeof record.overview === "string") db.prepare("UPDATE case_studies SET overview = ? WHERE slug = ?").run(record.overview, slug);
        if (typeof record.company_name === "string") db.prepare("UPDATE case_studies SET company_name = ? WHERE slug = ?").run(record.company_name.trim(), slug);
        if (typeof record.cv_highlights === "string") db.prepare("UPDATE case_studies SET cv_highlights = ? WHERE slug = ?").run(record.cv_highlights, slug);
        if (typeof record.hero_code === "string") db.prepare("UPDATE case_studies SET hero_code = ? WHERE slug = ?").run(record.hero_code, slug);
        if (Object.hasOwn(record, "hero_code_draft") && (typeof record.hero_code_draft === "string" || record.hero_code_draft === null)) db.prepare("UPDATE case_studies SET hero_code_draft = ? WHERE slug = ?").run(record.hero_code_draft, slug);
        if (Array.isArray(record.category_names)) {
          const study = db.prepare("SELECT id FROM case_studies WHERE slug = ?").get(slug) as { id: number };
          db.prepare("DELETE FROM case_study_categories WHERE case_study_id = ?").run(study.id);
          const names = [...new Set(record.category_names.filter((name): name is string => typeof name === "string" && Boolean(name.trim())).map((name) => name.trim()))];
          names.forEach((name, position) => {
            const known = db.prepare("SELECT category_id AS id FROM category_legacy_names WHERE name = ? COLLATE NOCASE").get(name) as { id: number } | undefined;
            if (!known) db.prepare("INSERT OR IGNORE INTO categories(name, position) VALUES (?, (SELECT COALESCE(MAX(position), -1) + 1 FROM categories))").run(name);
            const category = known ?? db.prepare("SELECT id FROM categories WHERE name = ? COLLATE NOCASE").get(name) as { id: number };
            db.prepare("INSERT OR IGNORE INTO category_legacy_names(name, category_id) VALUES (?, ?)").run(name, category.id);
            db.prepare("INSERT OR IGNORE INTO case_study_categories(case_study_id, category_id, position) VALUES (?, ?, ?)").run(study.id, category.id, position);
          });
        }
        const importedStudy = db.prepare("SELECT id FROM case_studies WHERE slug = ?").get(slug) as { id: number };
        applyPendingCategoryAssignments(db, importedStudy.id, slug);
      }

      importCategoryAssignments(db, assignments);

      if (insightsAvailable()) {
      const { setInsightCategory } = await import("@/modules/insights/migration");
      const upsertInsight = db.prepare(
        `INSERT INTO insights
          (slug, title, excerpt, body, published_at, scheduled_at, position, published,
           cover_image, thumbnail_image, category, author, tags, meta_title,
           meta_description, meta_keywords, canonical_url, og_image, no_index)
         VALUES (${Array(19).fill("?").join(",")})
         ON CONFLICT(slug) DO UPDATE SET
          title=excluded.title, excerpt=excluded.excerpt, body=excluded.body,
          published_at=excluded.published_at, scheduled_at=excluded.scheduled_at, position=excluded.position,
          published=excluded.published, cover_image=excluded.cover_image,
          thumbnail_image=excluded.thumbnail_image, category=excluded.category,
          author=excluded.author, tags=excluded.tags, meta_title=excluded.meta_title,
          meta_description=excluded.meta_description, meta_keywords=excluded.meta_keywords,
          canonical_url=excluded.canonical_url, og_image=excluded.og_image,
          no_index=excluded.no_index`
      );
      for (const record of insights) {
        const slug = text(record, "slug").trim();
        const title = text(record, "title").trim();
        if (!slug || !title) continue;
        upsertInsight.run(
          slug, title, text(record, "excerpt"), text(record, "body"),
          text(record, "published_at"), text(record, "scheduled_at"), integer(record, "position"), integer(record, "published", 1),
          text(record, "cover_image"), text(record, "thumbnail_image"), text(record, "category"),
          text(record, "author", "Andrei Stanescu"), text(record, "tags"),
          text(record, "meta_title"), text(record, "meta_description"), text(record, "meta_keywords"),
          text(record, "canonical_url"), text(record, "og_image"), integer(record, "no_index")
        );
        const importedInsight = db.prepare("SELECT id FROM insights WHERE slug = ?").get(slug) as { id: number };
        setInsightCategory(db, importedInsight.id, text(record, "category"));
      }
      }

      // Database IDs differ between installations. Reconnect exported value
      // evidence by slug after the referenced content has been imported.
      const importedValue = homepageSections.find((record) => text(record, "key") === "value");
      if (importedValue) {
        try {
          const content = JSON.parse(text(importedValue, "content", "{}")) as { propositions?: Array<{ evidence?: { type?: string; slug?: string; id?: number } | null }> };
          for (const proposition of content.propositions ?? []) {
            const evidence = proposition.evidence;
            if (evidence?.type === "article" && !insightsAvailable()) continue;
            const table = evidence?.type === "case_study" ? "case_studies" : evidence?.type === "article" ? "insights" : null;
            const item = table && evidence?.slug ? db.prepare(`SELECT id FROM ${table} WHERE slug = ?`).get(evidence.slug) as { id: number } | undefined : undefined;
            proposition.evidence = item && evidence ? { type: evidence.type, id: item.id } : null;
          }
          db.prepare("UPDATE homepage_sections SET content = ? WHERE key = 'value'").run(JSON.stringify(content));
        } catch { /* Preserve malformed content for correction in the editor. */ }
      }

      const upsertPage = db.prepare(
        `INSERT INTO pages
          (slug, eyebrow, title, body, show_in_nav, visible, nav_label, position,
           meta_title, meta_description, meta_keywords, canonical_url, og_image, no_index)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET
          eyebrow=excluded.eyebrow, title=excluded.title, body=excluded.body,
          show_in_nav=excluded.show_in_nav, visible=excluded.visible,
          nav_label=excluded.nav_label, position=excluded.position,
          meta_title=excluded.meta_title, meta_description=excluded.meta_description,
          meta_keywords=excluded.meta_keywords, canonical_url=excluded.canonical_url,
          og_image=excluded.og_image, no_index=excluded.no_index`
      );
      for (const record of pages) {
        const slug = text(record, "slug").trim();
        const title = text(record, "title").trim();
        if (!slug || !title) continue;
        const currentNavigation = db.prepare("SELECT show_in_nav, visible, nav_label, position FROM pages WHERE slug = ?").get(slug) as { show_in_nav: number; visible: number; nav_label: string; position: number } | undefined;
        upsertPage.run(
          slug, text(record, "eyebrow"), title, text(record, "body"),
          integer(record, "show_in_nav", currentNavigation?.show_in_nav ?? 0), integer(record, "visible", currentNavigation?.visible ?? 1),
          text(record, "nav_label", currentNavigation?.nav_label ?? ""), integer(record, "position", currentNavigation?.position ?? 0),
          text(record, "meta_title"), text(record, "meta_description"),
          text(record, "meta_keywords"), text(record, "canonical_url"),
          text(record, "og_image"), integer(record, "no_index")
        );
      }
      if (Array.isArray(payload.pageConfiguration)) {
        const updateNavigation = db.prepare("UPDATE pages SET show_in_nav = ?, visible = ?, nav_label = ?, position = ? WHERE slug = ?");
        for (const record of payload.pageConfiguration) {
          const slug = text(record, "slug").trim();
          if (slug) updateNavigation.run(integer(record, "show_in_nav"), integer(record, "visible", 1), text(record, "nav_label"), integer(record, "position"), slug);
        }
      }

      const upsertExperience = db.prepare(
        `INSERT INTO about_experiences
          (id, start_date, end_date, job_title, company_name, business_profile,
           description, position, published)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
          start_date=excluded.start_date, end_date=excluded.end_date,
          job_title=excluded.job_title, company_name=excluded.company_name,
          business_profile=excluded.business_profile, description=excluded.description,
          position=excluded.position, published=excluded.published`
      );
      for (const record of experiences) {
        const id = integer(record, "id");
        const jobTitle = text(record, "job_title").trim();
        if (!id || !jobTitle) continue;
        upsertExperience.run(
          id, text(record, "start_date"), text(record, "end_date"), jobTitle,
          text(record, "company_name"), text(record, "business_profile"),
          text(record, "description"), integer(record, "position"), integer(record, "published", 1)
        );
      }

      const findTestimonial = db.prepare("SELECT id FROM testimonials WHERE name = ? AND testimonial = ?");
      const insertTestimonial = db.prepare("INSERT INTO testimonials(testimonial, name, title_company, source, published, position) VALUES (?, ?, ?, ?, ?, ?)");
      for (const record of testimonials) {
        const name = text(record, "name").trim();
        const quote = text(record, "testimonial").trim();
        if (!name || !quote || findTestimonial.get(name, quote)) continue;
        insertTestimonial.run(quote, name, text(record, "title_company"), text(record, "source"), integer(record, "published"), integer(record, "position"));
      }

      const importAnalyticsEvent = db.prepare(`INSERT OR IGNORE INTO analytics_events
        (event_key, event_type, content_type, content_id, source, country, visitor_hash, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const record of analyticsEvents) {
        const eventKey = text(record, "event_key").trim();
        const eventType = text(record, "event_type");
        const contentType = text(record, "content_type");
        const createdAt = text(record, "created_at").trim();
        if (!eventKey || !createdAt || !["view", "share", "download"].includes(eventType) || !["case_study", "article", "cv"].includes(contentType)) continue;
        importAnalyticsEvent.run(eventKey, eventType, contentType, text(record, "content_id"), text(record, "source"), text(record, "country"), text(record, "visitor_hash"), createdAt);
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }

    const pendingCategories = (db.prepare("SELECT COUNT(DISTINCT study_slug) AS count FROM pending_case_study_categories").get() as { count: number }).count;
    return NextResponse.json({ imported: { caseStudies: caseStudies.length, insights: insights.length, pages: pages.length, experiences: experiences.length, analyticsEvents: analyticsEvents.length }, pendingCategories, missingInsightMedia });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Import failed.";
    return NextResponse.json({ error: `Import failed: ${message}` }, { status: 400 });
  }
}
