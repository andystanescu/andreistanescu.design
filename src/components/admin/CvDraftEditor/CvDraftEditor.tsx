"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AdminContentTabs } from "@/components/admin/AdminContentTabs/AdminContentTabs";
import { CvPurposeManager } from "@/components/admin/CvPurposeManager/CvPurposeManager";
import { StatusBanner } from "@/components/admin/StatusBanner/StatusBanner";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import { SegmentedToggle } from "../SegmentedToggle/SegmentedToggle";
import { achievementsByRole, cvHighlightsForPreview, personaliseCv, populateCvSections, createCvSection, cvSectionKinds, type CvDetail, type CvDraft, type CvEntry, type CvSection, type CvSectionKind, type CvSources } from "@/lib/cvDraft";
import type { CvPurpose } from "@/lib/cvHighlights";
import admin from "@/app/admin/(dashboard)/admin.module.css";
import styles from "./CvDraftEditor.module.css";
import { SectionCard } from "../InlineSectionCard/SectionCard";
import { SectionLivePreview } from "../InlineSectionCard/SectionLivePreview";
import { ReorderableList } from "../ReorderableList/ReorderableList";
import { AdminIcon } from "../AdminIcon/AdminIcon";
import { DraftPdf } from "./DraftPdf";
import { CvDraftPreview, CvSectionPreview, manualFields, getCvSource } from "./CvDraftPreview";

const sourceControls = {
  experience: { label: "Roles appear most recent first. All roles are included by default, including roles hidden on About me.", manage: "Manage experience", href: "/admin/about-experiences" },
  skills: { label: "Skills are added automatically from your skills library.", manage: "Manage skill tags", href: "/admin/about/skills" },
  work: { label: "Manage achievements under Experience. Assign older case-study highlights to the correct role there.", manage: "Manage experience", href: "/admin/about-experiences" },
};



export function CvDraftEditor({ initialDraft, initialPurposes, sources, author, initialPublication, initialBaseline, libraryVersion }: { initialPublication: string | null; initialBaseline: CvDraft; libraryVersion: string; initialDraft: CvDraft; initialPurposes: CvPurpose[]; sources: CvSources; author: string }) {
  const [draft, setDraft] = useState(initialDraft);
  const [purposes, setPurposes] = useState(initialPurposes);
  const [previewPurpose, setPreviewPurpose] = useState("");
  const purpose = purposes.find(item => item.id === previewPurpose);
  const preview = personaliseCv(draft, sources, purpose?.id ?? "", purpose);
  const hasHighlights = preview.sections.some(section => section.kind === "work" && cvHighlightsForPreview(section, sources).length);
  const [saving, setSaving] = useState(false);
  const [baseline, setBaseline] = useState(initialDraft);
  const [needsSync, setNeedsSync] = useState(JSON.stringify(initialDraft.sections) !== JSON.stringify(initialBaseline.sections));
  const [publishedAt, setPublishedAt] = useState(initialPublication);
  const [publishing, setPublishing] = useState(false);
  const [publicationError, setPublicationError] = useState("");

  async function publish(action: "publish" | "unpublish") {
    if (saving || publishing) return;
    setPublishing(true);
    setPublicationError("");
    try {
      const response = await fetch("/api/admin/about/cv/publication", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, publishedAt, revision: draft.revision, purposes, libraryVersion }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setPublishedAt(result.publishedAt);
    } catch (failure) {
      setPublicationError(failure instanceof Error ? failure.message : "Could not update publication.");
    } finally {
      setPublishing(false);
    }
  }
  const dirty = needsSync || JSON.stringify(draft.sections) !== JSON.stringify(baseline.sections);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [sectionKind, setSectionKind] = useState<CvSectionKind>("custom");
  const [skillNames, setSkillNames] = useState<Record<string, string>>({});

  function edit(change: (sections: CvSection[]) => CvSection[]) {
    setDraft((previous) => ({ ...previous, sections: change(previous.sections) }));
    setSaved(false);
  }

  function updateSection(id: string, change: Partial<CvSection>) {
    edit((sections) => sections.map((section) => section.id === id ? { ...section, ...change } : section));
  }

  function moveSection(id: string, direction: -1 | 1) {
    edit((sections) => {
      const from = sections.findIndex((section) => section.id === id);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= sections.length) return sections;
      const next = [...sections];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  }

  function updateEntry(section: CvSection, id: string, change: Partial<CvEntry>) {
    updateSection(section.id, { entries: section.entries.map((entry) => entry.id === id ? { ...entry, ...change } : entry) });
  }

  function updateDetail(section: CvSection, entry: CvEntry, id: string, change: Partial<CvDetail>) {
    updateEntry(section, entry.id, { details: entry.details.map((detail) => detail.id === id ? { ...detail, ...change } : detail) });
  }

  function addManualSkill(section: CvSection) {
    const name = skillNames[section.id]?.trim();
    if (!name || section.entries.length >= 20000 || section.entries.some((entry) =>
      (getCvSource(section, entry, sources)?.title ?? entry.title).trim().toLowerCase() === name.toLowerCase(),
    )) return;
    updateSection(section.id, { entries: [...section.entries, {
      id: crypto.randomUUID(), title: name, context: "",
      details: [{ id: crypto.randomUUID(), text: "", purposeIds: null }],
    }] });
    setSkillNames((current) => ({ ...current, [section.id]: "" }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || publishing || (!dirty && draft.revision)) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/about/cv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save the CV draft.");
      setDraft(result.draft);
      setBaseline(result.draft);
      setNeedsSync(false);
      setSaved(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save the CV draft.");
    } finally {
      setSaving(false);
    }
  }

  const draftPanel = <div className={styles.editor}>
    <datalist id="cv-skill-categories">{Array.from(new Set(sources.skills.map(skill => skill.group).filter(Boolean))).map(group => <option key={group} value={group} />)}</datalist>
    <form onSubmit={save} aria-labelledby="cv-draft-title">
      <fieldset className={styles.form} disabled={saving || publishing}>
        <div className={styles.header}>
          <div className={styles.group}>
            <h2 id="cv-draft-title" className="heading-03">CV draft</h2>
            <p className="body-small">Expand a section to edit the preview. Save draft keeps all changes private.</p>
          </div>
          <div className={styles.actions}>
            <button type="submit" className={admin.submit} disabled={(!dirty && !!draft.revision) || saving}>{saving ? "Saving…" : "Save draft"}</button>
          </div>
        </div>
        {error && <StatusBanner tone="error" title="CV draft could not be saved" focus>{error}</StatusBanner>}
        {saved && <p role="status">CV draft saved.</p>}
        {!draft.sections.length && <EmptyState variant="inline" headingLevel="h3" title="No CV sections yet" description="Add a section to start writing your CV." />}
        <ReorderableList controlled handleOnly className={`${admin.list} ${admin.homepageSectionList}`} itemClassName={admin.listItem}
          onReorder={order => edit(sections => order.map(id => sections.find(section => section.id === id)!))}
          items={draft.sections.map((draftSection, index) => {
          const section = draftSection.kind === "experience" ? preview.sections[index] : draftSection;
          const title = section.title || `Section ${index + 1}`;
          const [, , detailLabel] = manualFields[section.kind];
          const original = baseline.sections.find(item => item.id === section.id);
          const linkedKind = section.kind === "experience" || section.kind === "skills" || section.kind === "work" ? section.kind : null;
          const controls = linkedKind ? sourceControls[linkedKind] : null;
          const shown = new Set(section.kind === "work" ? cvHighlightsForPreview(section, sources).map(entry => entry.id) : []);
          function moveHighlight(index: number, direction: -1 | 1) {
            const entries = [...section.entries];
            const to = index + direction;
            [entries[index], entries[to]] = [entries[to], entries[index]];
            updateSection(section.id, { entries });
          }
          function renderEntry(entry: CvEntry, entryIndex: number) {
              const source = getCvSource(section, entry, sources);
              const tagOnly = section.kind === "skills" && !entry.details.some((detail) => detail.text);
              const single = section.kind === "profile" || section.kind === "about";
              if (single && !entry.details.length && section.kind === "profile" && !entryIndex) return null;
              return <div className={styles.group} key={entry.id}>
              {!single && <div className={styles.header}>
                <div className={styles.entryLabel}>
                  {section.kind === "work" && !entry.excluded && source && <span className="label-small">{shown.has(entry.id) ? "In CV" : "Beyond limit"}</span>}
                  <strong>{source?.title || source?.context || entry.title || `Entry ${entryIndex + 1}`}</strong>
                  {source && <p className="body-small">{section.kind === "work" ? source.description : [source.context, source.dates, source.group].filter(Boolean).join(" · ")}</p>}
                </div>
                {section.kind === "work" && <div className={styles.actions}>
                  <button type="button" className={admin.tertiaryButton} disabled={!entryIndex} aria-label={`Move highlight ${entryIndex + 1} up`} onClick={() => moveHighlight(entryIndex, -1)}><AdminIcon name="direction-arrow-up" /></button>
                  <button type="button" className={admin.tertiaryButton} disabled={entryIndex === section.entries.length - 1} aria-label={`Move highlight ${entryIndex + 1} down`} onClick={() => moveHighlight(entryIndex, 1)}><AdminIcon name="direction-arrow-down" /></button>
                </div>}
                {linkedKind && (!entry.sourceId || source) && <SegmentedToggle
                  label={`Include ${source?.title || source?.context || entry.title || "entry"} in CV, item ${entryIndex + 1}`}
                  hideLabel onLabel="Include" offLabel="Exclude" checked={!entry.excluded}
                  onCheckedChange={included => updateEntry(section, entry.id, { excluded: included ? undefined : true })}
                />}
              </div>}
              {entry.sourceId && !source && <p role="status">Source unavailable. This item is omitted from the preview.</p>}
              {!entry.excluded && <>
              {section.kind === "work" && source && <p className="body-small">
                {source.experienceId ? source.context : "Needs manual assignment in Experience"} · {purposes.filter(p => p.achievementIds ? p.achievementIds.includes(source.id) : source.purposeIds?.includes(p.id)).map(p => p.name).join(", ") || "Standard only"}
              </p>}
              {!tagOnly && entry.details.map((detail, detailIndex) => <details className={styles.detail} key={detail.id}>
                <summary>{`${detailLabel} ${detailIndex + 1} · Options`}</summary>
                {(section.kind === "about" || section.kind === "work") && <fieldset className={styles.purposeChoices}>
                  <legend>Purpose emphasis</legend>
                  <label><input type="checkbox" checked={detail.purposeIds === null} onChange={(event) => updateDetail(section, entry, detail.id, { purposeIds: event.target.checked ? null : [] })} /> All purposes</label>
                  {detail.purposeIds !== null && purposes.map(({ id, name }) => <label key={id}>
                    <input type="checkbox" checked={detail.purposeIds?.includes(id)} onChange={(event) => {
                      const selection = detail.purposeIds ?? [];
                      updateDetail(section, entry, detail.id, { purposeIds: event.target.checked ? [...selection, id] : selection.filter((item) => item !== id) });
                    }} /> {name}
                  </label>)}
                  {detail.purposeIds !== null && detail.purposeIds.length === 0 && <p className="body-small">No extra emphasis for any purpose.</p>}
                  {detail.purposeIds?.some((id) => !purposes.some((purpose) => purpose.id === id)) && <button type="button" className={admin.tertiaryButton} onClick={() => updateDetail(section, entry, detail.id, { purposeIds: detail.purposeIds?.filter((id) => purposes.some((purpose) => purpose.id === id)) })}>Clear removed purposes</button>}
                </fieldset>}
                {!tagOnly && <button type="button" className={admin.tertiaryButton} onClick={() => updateEntry(section, entry.id, { details: entry.details.filter((item) => item.id !== detail.id) })}>Remove detail {detailIndex + 1}</button>}
              </details>)}
              {tagOnly && !source && <label className={admin.field}>Skill category
                <input className={admin.input} list="cv-skill-categories" maxLength={240} value={entry.context}
                  onChange={event => updateEntry(section, entry.id, { context: event.target.value })} />
              </label>}
              <div className={styles.actions}>
                {section.kind !== "profile" && !tagOnly && (!entry.sourceId || section.kind === "experience") && <button type="button" className={admin.secondaryButton} disabled={entry.details.length >= 100} onClick={() => updateEntry(section, entry.id, { details: [...entry.details, { id: crypto.randomUUID(), text: "", purposeIds: null }] })}>Add {detailLabel.toLowerCase()}</button>}
              </div>
              </>}
              {(!entry.sourceId || !source) && (!single || entryIndex > 0) && <button type="button" className={admin.tertiaryButton} onClick={() => updateSection(section.id, { entries: section.entries.filter((item) => item.id !== entry.id) })}>Remove entry</button>}
            </div>;
          }
          const reorder = <span className={styles.actions} onClick={event => event.preventDefault()}>
            <button type="button" disabled={!index} aria-label={`Move ${title} up`} onClick={() => moveSection(section.id, -1)}><AdminIcon name="direction-arrow-up" /></button>
            <button type="button" disabled={index === draft.sections.length - 1} aria-label={`Move ${title} down`} onClick={() => moveSection(section.id, 1)}><AdminIcon name="direction-arrow-down" /></button>
          </span>;
          return { id: section.id, node: <SectionCard label={title} reorder={reorder}>
            <SectionLivePreview page="cv" sectionKey={section.id} preview={
              <div className={`${styles.canvas} body-small`} data-theme="light"><CvSectionPreview roleItems={achievementsByRole(draft, sources)} section={section} sources={sources} author={author}
                update={patch => updateSection(section.id, patch)} /></div>
            }>
            <div className={styles.controls}>
            {controls && <div className={styles.group}>
              <p className="body-small">{controls.label} Excluding an entry only affects this CV.</p>
              <Link href={controls.href}>{controls.manage} →</Link>
            </div>}
            {section.kind === "work" ? <>
              <label className={admin.field}>Maximum highlights
                <input className={admin.input} type="number" min={1} max={20000} step={1} placeholder="All"
                  value={section.highlightLimit ?? ""} onChange={event => updateSection(section.id, {
                    highlightLimit: event.target.value === "" ? undefined : event.target.valueAsNumber,
                  })} />
              </label>
              <p className="body-small" role="status">Showing {shown.size} highlights. Drag or use the arrows to set priority. Excluded entries don’t count towards the limit. Leave blank to show all.</p>
              <ReorderableList controlled handleOnly className={styles.highlightList} itemClassName={styles.highlightRow}
                items={section.entries.map((entry, i) => ({ id: entry.id, node: renderEntry(entry, i) }))}
                onReorder={order => {
                  const byId = new Map(section.entries.map(entry => [entry.id, entry]));
                  updateSection(section.id, { entries: order.map(id => byId.get(id)!) });
                }} />
            </> : section.entries.map(renderEntry)}
            {section.kind === "skills" && <div className={styles.actions}>
              <label className={admin.field}>Add a manual skill tag
                <input className={admin.input} maxLength={100} value={skillNames[section.id] ?? ""} onChange={(event) => setSkillNames({ ...skillNames, [section.id]: event.target.value })} onKeyDown={(event) => {
                  if (event.key === "Enter") { event.preventDefault(); addManualSkill(section); }
                }} />
              </label>
              <button type="button" className={admin.secondaryButton} disabled={!skillNames[section.id]?.trim() || section.entries.length >= 20000} onClick={() => addManualSkill(section)}>Add skill</button>
            </div>}
            {!linkedKind && (!["profile", "about"].includes(section.kind) || !section.entries.length) && <button type="button" className={admin.secondaryButton} disabled={section.entries.length >= 100} onClick={() => updateSection(section.id, { entries: [...section.entries, { id: crypto.randomUUID(), title: "", context: "", details: [{ id: crypto.randomUUID(), text: "", purposeIds: null }] }] })}>Add entry</button>}
            <div className={styles.actions}>
              <button type="button" className={admin.tertiaryButton} disabled={!original || JSON.stringify(original) === JSON.stringify(section)} onClick={() => {
                if (original) edit(sections => sections.map(item => item.id === section.id ? original : item));
              }}>Cancel</button>
              <button type="submit" className={admin.submit} disabled={(!dirty && !!draft.revision) || saving}>{saving ? "Saving…" : "Save draft"}</button>
              <button type="button" className={admin.tertiaryButton} aria-label={`Remove ${title} section`} onClick={() => edit(sections => sections.filter(item => item.id !== section.id))}>Remove section</button>
            </div>
            </div>
            </SectionLivePreview>
          </SectionCard> };
        })} />
        <div className={styles.actions}>
        <label className={admin.field}>Section type
          <select className={admin.input} value={sectionKind} onChange={(event) => setSectionKind(event.target.value as CvSectionKind)}>
            {Object.entries(cvSectionKinds).filter(([kind]) => !Object.hasOwn(sourceControls, kind) || !draft.sections.some(section => section.kind === kind)).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
          </select>
        </label>
        <button type="button" className={admin.secondaryButton} disabled={draft.sections.length >= 30} onClick={() => {
          const section = createCvSection(sectionKind);
          setSectionKind("custom");
          edit((sections) => populateCvSections([...sections, section], sources));
        }}>Add section</button>
        </div>
        {draft.sections.length > 0 && <button type="submit" className={admin.submit} disabled={(!dirty && !!draft.revision) || saving}>{saving ? "Saving…" : "Save draft"}</button>}
      </fieldset>
    </form>
  </div>;
  return <div className={styles.form}>
    <section className={styles.group} aria-label="CV publication">
      <div className={styles.header}>
        <div className={styles.group}>
          <strong role="status">{publishedAt ? "Published · " + new Date(publishedAt).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "CV unpublished"}</strong>
          <p className="body-small">{dirty || !draft.revision ? "Save the draft before publishing." : "Publishing shares the standard CV and all purpose versions, including the contact details shown in the preview."}</p>
        </div>
        <div className={styles.actions}>
          {publishedAt && <>
            <a href="/about/cv" target="_blank" rel="noreferrer">View published CV ↗</a>
            <button type="button" className={admin.tertiaryButton} disabled={publishing || saving} onClick={() => void publish("unpublish")}>Unpublish CV</button>
          </>}
          <button type="button" className={admin.submit} disabled={publishing || saving || dirty || !draft.revision} onClick={() => void publish("publish")}>
            {publishing ? "Updating…" : publishedAt ? "Republish CV" : "Publish CV"}
          </button>
        </div>
      </div>
      {publicationError && <StatusBanner tone="error" title="CV publication failed" focus>{publicationError}</StatusBanner>}
    </section>
    <AdminContentTabs tabs={[
    { id: "draft", label: "Draft", content: draftPanel },
    { id: "preview", label: "Full preview", content: <div className={styles.editor}>
      <div className={styles.group}>
        <label className={admin.field}>Preview purpose
          <select className={admin.input} value={purpose?.id ?? ""} onChange={event => setPreviewPurpose(event.target.value)}>
            <option value="">Standard CV</option>
            {purposes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <p className="body-small" role="status">{purpose
          ? `The selected purpose sets the title, About and highlights. Experience stays in date order. ${hasHighlights ? "Highlights follow your priority order and limit." : "No highlights match this purpose, so this version skips Highlights."}`
          : purposes.length ? "Choose a purpose to preview a personalised CV. Your draft order stays unchanged." : "Add a purpose in the Purposes tab to preview a personalised CV."}</p>
      </div>
      <DraftPdf key={JSON.stringify([draft, purpose])} draft={draft} purpose={purpose?.id ?? ""} libraryVersion={libraryVersion} />
      <CvDraftPreview draft={preview} sources={sources} author={author} />
    </div> },
    { id: "purposes", label: "Purposes", content: <CvPurposeManager initialPurposes={purposes} achievements={draft.sections.filter(s => s.kind === "work").flatMap(s => s.entries.flatMap(entry => {
      const source = getCvSource(s, entry, sources);
      return source ? [source] : [];
    }))} onChange={setPurposes} /> },
  ]} />
  </div>;
}
