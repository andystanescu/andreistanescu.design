import { achievementsByRole, contactLabels, visibleCvSections, cvHighlightsForPreview, cvSectionKinds, type CvDraft, type CvEntry, type CvSection, type CvSources } from "@/lib/cvDraft";
import styles from "./CvDraftEditor.module.css";

export function getCvSource(section: CvSection, entry: CvEntry, sources: CvSources) {
  return entry.sourceId && section.kind in sources
    ? sources[section.kind as keyof CvSources].find((source) => source.id === entry.sourceId)
    : undefined;
}

export const manualFields = {
  profile: ["Title", "Contact info", "Profile summary"],
  about: ["Heading", "Context", "Paragraph"],
  experience: ["Job title", "Company and dates", "Responsibility or achievement"],
  education: ["Qualification", "Institution and dates", "Subject or achievement"],
  skills: ["Skill", "Category", "Skill detail"],
  certifications: ["Certification", "Issuer and date", "Credential details"],
  work: ["Project", "Company or context", "Achievement"],
  custom: ["Entry title", "Supporting line", "Detail"],
};

type PreviewProps = { sources: CvSources; author: string };

export function CvSectionPreview({ section, sources, author, update, roleItems, legacy }: PreviewProps & {
  section: CvSection;
  legacy?: boolean;
  roleItems?: ReturnType<typeof achievementsByRole>;
  update?: (change: Partial<CvSection>) => void;
}) {
  const { kind, entries } = section;
  const [titleLabel, contextLabel, detailLabel] = manualFields[kind];
  const profile = kind === "profile";
  function field(label: string, value: string, maxLength: number, change: (value: string) => void) {
    if (!update) return value;
    return <textarea className={styles.inline} rows={1} aria-label={label} placeholder={label}
      maxLength={maxLength} value={value} onChange={event => change(event.target.value)} />;
  }

  const name = section.name ?? author;
  const visible = kind === "work" ? cvHighlightsForPreview(section, sources) : entries.filter(entry => {
    if (entry.excluded) return false;
    if (entry.sourceId) return !!getCvSource(section, entry, sources);
    return update || entry.title.trim() || entry.context.trim() || entry.details.some(d => d.text.trim());
  });
  if (!update && !visible.length && !(profile && (name || Object.values(section.contact ?? {}).some(Boolean)))) return null;

  function change(entry: CvEntry, patch: Partial<CvEntry>) {
    update?.({ entries: entries.map(item => item === entry ? { ...entry, ...patch } : item) });
  }

  function details(entry: CvEntry, suffix: string, showEmpty = true) {
    return entry.details.map((detail, i) => (detail.text || (update && showEmpty)) && <p key={detail.id}>
      {field(detailLabel + suffix + " · " + (i + 1), detail.text, 5000, text => change(entry, {
        details: entry.details.map(item => item === detail ? { ...detail, text } : item),
      }))}
    </p>);
  }

  if (profile) return <section className={styles.profile}>
    <div className={styles.identity}>
      <h3 className="display-small">{field("Name", name, 160, name => update?.({ name }))}</h3>
      {visible.map((entry, index) => <div key={entry.id}>
        <p className="heading-03">{field(index ? "Title " + (index + 1) : "Title", entry.title, 160, title => change(entry, { title }))}</p>
        {details(entry, String(index + 1))}
      </div>)}
    </div>
    <dl className={styles.contacts}>
      {contactLabels.map(label => {
        const value = section.contact?.[label] ?? "";
        return (update || value) && <div key={label}>
          <dt className="label-small">{label}</dt>
          <dd className={label === "Portfolio" || label === "Email" ? styles.link : undefined}>
            {field(label, value, 240, text => update?.({ contact: { ...section.contact, [label]: text } }))}
          </dd>
        </div>;
      })}
      {visible.map(entry => entry.context && <div key={entry.id}>
        <dt className="label-small">Contact</dt>
        <dd>{field("Contact info", entry.context, 240, context => change(entry, { context }))}</dd>
      </div>)}
    </dl>
  </section>;

  const groups = new Map<string, CvEntry[]>();
  if (kind === "skills") for (const entry of visible) {
    const category = getCvSource(section, entry, sources)?.group || entry.context || "";
    groups.set(category, [...(groups.get(category) ?? []), entry]);
  }
  return <section className={styles.documentSection}>
    <h3 className={`label-eyebrow ${styles.accent}`}>{field("Section title", section.title, 120, title => update?.({ title })) || cvSectionKinds[kind]}</h3>
    <div className={kind === "work" ? styles.highlights : styles.documentEntries}>
      {!visible.length && update && <p>{entries.some(entry => entry.excluded) ? "Include an entry above to preview it here." : "No entries to preview yet."}</p>}
      {Array.from(groups, ([category, skills]) => <div className={styles.stack} key={category}>
        {category && <h4 className="label-small">{category}</h4>}
        <ul className={styles.tags}>{skills.map(entry => <li key={entry.id} className={styles.tag}>
          {getCvSource(section, entry, sources)?.title ?? field("Skill " + (entries.indexOf(entry) + 1), entry.title, 160, title => change(entry, { title }))}
          {details(entry, entry.title, false)}
        </li>)}</ul>
      </div>)}
      {kind !== "skills" && visible.map((entry, index) => {
        const source = getCvSource(section, entry, sources);
        const title = source?.title ?? entry.title;
        const context = source ? [source.context, source.dates, source.group].filter(Boolean).join(" · ") : entry.context;
        const editable = update && !source && kind !== "about";
        const suffix = entries.length > 1 ? " " + (index + 1) : "";
        if (source && kind === "work") return <div key={entry.id} className={styles.stack}>
          {source.experienceId && source.title && <strong>{source.title}</strong>}
          {!legacy && source.context && <p className={styles.caption}>{source.context}</p>}
          <p>{source.description}</p>
          {details(entry, suffix)}
        </div>;
        return <div key={entry.id} className={styles.stack}>
          {(editable || title) && <strong>{editable ? field(titleLabel + suffix, title, 160, title => change(entry, { title })) : title}</strong>}
          {(context || editable) && <p className={`label-small ${styles.caption}`}>{editable ? field(contextLabel + suffix, context, 240, context => change(entry, { context })) : context}</p>}
          {source?.description && <p>{source.description}</p>}
          {kind === "experience" && source && roleItems?.get(source.id)?.map(item =>
            <p key={item.id}>{item.title && <><strong>{item.title}</strong> — </>}{item.description}</p>)}
          {details(entry, suffix)}
        </div>;
      })}
    </div>
  </section>;
}

export function CvDraftPreview({ draft, sources, author }: PreviewProps & { draft: CvDraft }) {
  const roleItems = achievementsByRole(draft, sources);
  const sections = visibleCvSections(draft, sources, author);
  if (!sections.length) return null;
  return <div className={styles.pages} data-theme="light">
    <div className={`${styles.document} body-small`}>
      {sections.map(section => <CvSectionPreview legacy={draft.legacyPresentation} roleItems={roleItems} key={section.id} section={section} sources={sources} author={author} />)}
    </div>
  </div>;
}
