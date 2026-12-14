import type { DatabaseSync } from "node:sqlite";

/** Preserve the legacy navigation update before Core records its migration marker. */
export function migrateInsightsNavigation(db: DatabaseSync) {
  if (!db.prepare("SELECT 1 FROM settings WHERE key = '_migrated_legacy_nav_pages'").get()) {
    db.prepare("UPDATE pages SET show_in_nav = 1, position = 3 WHERE slug = 'insights'").run();
  }
}

/** Add extension-owned page and section defaults without changing saved content. */
export function seedInsightsPageContent(db: DatabaseSync) {
  db.prepare(`INSERT OR IGNORE INTO pages (slug, eyebrow, title, body, show_in_nav, position)
    VALUES ('insights', 'insights', 'Insights', ?, 1, 3)`)
    .run('<p>Writing on design systems, product architecture, and AI-enabled design operations.</p>');
  for (const table of ["homepage_sections", "about_sections"]) {
    db.prepare(`INSERT OR IGNORE INTO ${table} (key, eyebrow, headline, description, position, fixed)
      VALUES ('latest_insights', 'latest insights', 'Ideas for stronger products and teams.', '', 3, 0)`).run();
  }
  if (!db.prepare("SELECT 1 FROM settings WHERE key = '_migrated_single_identity_hero_ctas'").get()) {
    const identity = db.prepare("SELECT value FROM settings WHERE key = 'logo_identity'").get() as { value: string } | undefined;
    if (identity?.value === "personal") {
      db.prepare(`UPDATE homepage_sections SET cta_primary_label = 'See my work', cta_primary_href = '/work',
        cta_secondary_label = 'Read articles', cta_secondary_href = '/insights'
        WHERE key = 'hero' AND cta_primary_label = 'Explore our approach' AND cta_primary_href = '/approach'
        AND cta_secondary_label = 'See our work' AND cta_secondary_href = '/work'`).run();
    }
    db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('_migrated_single_identity_hero_ctas', '1')").run();
  }
}

export function backfillInsightsContent(db: DatabaseSync) {
// Complete the original demo articles once so every seeded article exercises
// the full public article layout. The exact-body guard protects later edits.
const articleBodyBackfills: Record<string, { current: string; next: (image: string) => string }> = {
  "Outlive System": {
    current: "<p>Where AI helps design teams move faster without replacing judgment.</p>",
    next: (image) =>
      `<p>A design system should make good decisions easier to repeat, even when the people who made them first have moved on.</p>` +
      `<h2>The real reason systems fail</h2><p>It is tempting to start with components because they are tangible. Without shared principles, they become local answers rather than a coherent product language.</p>` +
      `<blockquote><p>A design system is not a component library. It is an operating system for your product.</p></blockquote>` +
      `<h2>Components are the output, not the starting point</h2><p>Foundations connect design, engineering, accessibility and governance around the same intent.</p>` +
      `<pre><code>const system = { foundations: true, components: "output", consistency: "repeatable" };</code></pre>` +
      `<figure><img src="${image}" alt="A visual map of a connected design system" /><figcaption>The system becomes more resilient when its relationships are visible.</figcaption></figure>` +
      `<h2>What strong foundations actually include</h2><p>Principles, tokens, ownership, contribution paths and feedback loops turn delivery into knowledge that compounds.</p>`,
  },
  Creativity: {
    current: "<p>A practical look at the layers, roles and decisions that make a design system scale.</p>",
    next: (image) =>
      `<p>Creativity rarely disappears. More often, it gets crowded out by familiarity, deadlines and the pressure to already know the answer.</p>` +
      `<h2>Why becoming a beginner helps</h2><p>When I was seventeen, I joined an activity where I had no useful prior experience. The awkwardness was productive: I noticed more, asked better questions and stopped protecting the first idea.</p>` +
      `<blockquote><p>Beginner energy is not a lack of expertise. It is the willingness to look again.</p></blockquote>` +
      `<h2>Designing with curiosity</h2><p>Instead of jumping to the familiar pattern, make room to understand the problem, test assumptions and let the system reveal what it needs.</p>` +
      `<pre><code>const brief = { assumptions: "visible", questions: "open", nextStep: "learn" };</code></pre>` +
      `<figure><img src="${image}" alt="A visual metaphor for exploring a new world" /><figcaption>New perspectives create better questions before better answers.</figcaption></figure>` +
      `<h2>Make room for the unfamiliar</h2><p>Small experiments can restart the process: change the reference, invite an unexpected voice or alter the order of the work.</p>`,
  },
  "Interview Bias": {
    current: "<p>This is a short intro paragraph that sets up the article before the first section begins.</p><h2>The first big idea</h2><p>A paragraph explaining the first idea in a bit more depth, with enough words to make the reading time calculation meaningful. Repeating a bit more filler content here so the word count is realistic for a short article and the estimate lands on a sensible number of minutes rather than rounding to the same one-minute floor every time.</p><h2>Wrapping things up</h2><p>A closing paragraph that ties everything together and gives the reader a clear takeaway.</p>",
    next: (image) =>
      `<p>The people who respond to a survey are not always the people carrying the greatest cost of a product decision. That gap is where useful research can disappear.</p>` +
      `<h2>The first big idea</h2><p>Feedback is shaped by who has the time, confidence and motivation to provide it. A quiet user may still be deeply affected by the product.</p>` +
      `<blockquote><p>The absence of feedback is not evidence of the absence of a problem.</p></blockquote>` +
      `<h2>Look for the people who adapted around the product</h2><p>Workarounds, informal guidance and feature avoidance reveal where intended and lived experiences have drifted apart.</p>` +
      `<pre><code>const researchSample = { respondents: "visible", nonRespondents: "considered", bias: "discussed" };</code></pre>` +
      `<figure><img src="${image}" alt="A research framework showing connected decisions" /><figcaption>Good research makes the edges of the sample visible.</figcaption></figure>` +
      `<h2>Wrapping things up</h2><p>Strong research is not only about collecting more answers. It is about understanding who is missing and what they have adapted to.</p>`,
  },
};

const updateArticleBody = db.prepare(
  "UPDATE insights SET body = ? WHERE slug = ? AND body = ?"
);
for (const article of db
  .prepare("SELECT slug, body, cover_image FROM insights")
  .all() as { slug: string; body: string; cover_image: string }[]) {
  const backfill = articleBodyBackfills[article.slug];
  if (backfill && article.body === backfill.current) {
    updateArticleBody.run(backfill.next(article.cover_image), article.slug, backfill.current);
  }
}
}
