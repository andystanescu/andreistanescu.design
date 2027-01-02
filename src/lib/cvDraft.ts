import type { CvPurpose } from "./cvHighlights";
export const CV_DRAFT_KEY = "about_cv_draft";
export const cvSectionKinds = {
  profile: "Profile",
  about: "About",
  work: "Highlights",
  experience: "Experience",
  skills: "Skills",
  education: "Education",
  certifications: "Certifications",
  custom: "Custom section",
} as const;
export type CvSectionKind = keyof typeof cvSectionKinds;

export type CvDetail = { id: string; text: string; purposeIds: string[] | null };
export type CvEntry = { id: string; title: string; context: string; details: CvDetail[]; sourceId?: string; excluded?: boolean };
export const contactLabels = ["Email", "Phone", "Portfolio", "Location"] as const;
type CvContact = Partial<Record<typeof contactLabels[number], string>>;
export type CvSection = { highlightLimit?: number; name?: string; contact?: CvContact; id: string; title: string; kind: CvSectionKind; entries: CvEntry[] };

function parseContact(value: unknown): CvContact {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid CV contact details.");
  const fields = value as Record<string, unknown>;
  return Object.fromEntries(contactLabels.filter(label => Object.hasOwn(fields, label))
    .map(label => [label, text(fields[label], 240)]));
}
export type CvDraft = { legacyPresentation?: boolean; excludedAchievements?: string[]; version?: 2; revision: string; sections: CvSection[] };

export type CvSource = {
  id: string;
  experienceId?: string;
  legacyId?: string;
  title: string;
  context: string;
  description?: string;
  dates?: string;
  startDate?: string;
  endDate?: string;
  group?: string;
  purposeIds?: string[];
};
export type CvSources = Record<"experience" | "skills" | "work", CvSource[]>;

// Resolve visibility after personalisation so missing sources and empty groups
// cannot leave a heading behind in either the web view or the PDF.
export function visibleCvSections(draft: CvDraft, sources: CvSources, author: string) {
  return draft.sections.flatMap(section => {
    const { kind } = section;
    const entries = kind === "work" ? cvHighlightsForPreview(section, sources) : section.entries.filter(entry => {
      if (entry.excluded) return false;
      if (entry.sourceId) {
        const source = (kind === "skills" || kind === "experience") && sources[kind].find(item => item.id === entry.sourceId);
        return source && (source.title.trim() || source.context.trim() || source.description?.trim() || entry.details.some(d => d.text.trim()));
      }
      return entry.title.trim() || (kind !== "skills" && entry.context.trim()) || entry.details.some(d => d.text.trim());
    });
    const identity = kind === "profile" && ((section.name ?? author).trim() || Object.values(section.contact ?? {}).some(value => value.trim()));
    return entries.length || identity ? [{ ...section, entries }] : [];
  });
}

export function cvHighlightsForPreview(section: CvSection, sources: CvSources) {
  const available = new Set(sources.work.map(source => source.id));
  return section.entries.filter(entry => !entry.excluded && (entry.sourceId
    ? available.has(entry.sourceId)
    : entry.title.trim() || entry.context.trim() || entry.details.some(detail => detail.text.trim())
  )).slice(0, section.highlightLimit);
}

function excludedAchievements(draft: CvDraft) {
  return draft.excludedAchievements ?? draft.sections.flatMap(s => s.kind === "work"
    ? s.entries.flatMap(e => e.excluded && e.sourceId ? [e.sourceId] : []) : []);
}

// Resolve after applying the limit. Unfeatured achievements stay with their role.
export function achievementsByRole(draft: CvDraft, sources: CvSources) {
  const skip = new Set(excludedAchievements(draft));
  for (const section of draft.sections) if (section.kind === "work") {
    for (const entry of cvHighlightsForPreview(section, sources)) if (entry.sourceId) skip.add(entry.sourceId);
  }
  const groups = new Map<string, CvSource[]>();
  for (const item of sources.work) {
    if (!item.experienceId || skip.has(item.id)) continue;
    const group = groups.get(item.experienceId) ?? [];
    group.push(item);
    groups.set(item.experienceId, group);
  }
  return groups;
}

// Older publications only stored the displayed month range.
function roleDates(source?: CvSource) {
  const [from, to] = source?.dates?.split(" – ") ?? [];
  const start = source?.startDate ?? from;
  const end = source?.endDate ?? to;
  const timestamp = (date?: string) => date && Number.isFinite(Date.parse(date)) ? Date.parse(date) : -Infinity;
  const current = end === "Present" || from === "Present" || (end === "" && Boolean(start));
  return { end: current ? Infinity : timestamp(end || start), start: timestamp(start) };
}

export function personaliseCv(draft: CvDraft, sources: CvSources, purposeId: string, purpose?: CvPurpose): CvDraft {
  const selected = purposeId && purpose?.id === purposeId ? purpose : undefined;
  const rank = selected?.achievementIds && new Map(selected.achievementIds.map((id, i) => [id, i]));
  const roles = new Map(sources.experience.map(role => [role.id, roleDates(role)]));
  const undated = roleDates();
  const work = new Map(sources.work.map(item => [item.id, item]));
  const matches = (detail: CvDetail) => Boolean(detail.purposeIds?.includes(purposeId));
  const sections = draft.sections.map(section => {
    if (section.kind === "experience") {
      const entries = [...section.entries].sort((a, b) => {
        const first = roles.get(a.sourceId ?? "") ?? undated;
        const second = roles.get(b.sourceId ?? "") ?? undated;
        return second.end - first.end || second.start - first.start;
      });
      return { ...section, entries };
    }
    if (!purposeId) return section;
    if (section.kind === "profile" && selected?.professionalTitle) {
      const [first, ...rest] = section.entries;
      return { ...section, entries: [{ ...(first ?? { id: section.id, context: "", details: [] }), title: selected.professionalTitle }, ...rest] };
    }
    if (section.kind === "about" && selected?.about) {
      return { ...section, entries: section === draft.sections.find(s => s.kind === "about")
        ? [{ id: section.id, title: "", context: "", details: [{ id: section.id, text: selected.about, purposeIds: null }] }] : [] };
    }
    if (section.kind === "about") {
      const entries = section.entries.map(entry => ({
        ...entry, details: [...entry.details].sort((a, b) => Number(matches(b)) - Number(matches(a))),
      }));
      entries.sort((a, b) => Number(b.details.some(matches)) - Number(a.details.some(matches)));
      return { ...section, entries };
    }
    if (section.kind !== "work") return section;
    const entries = section.entries.filter(entry => {
      const source = work.get(entry.sourceId ?? "");
      if (entry.excluded || (entry.sourceId && !source)) return false;
      if (rank && source) return rank.has(source.id);
      return source?.purposeIds?.includes(purposeId) || entry.details.some(matches);
    });
    if (rank) entries.sort((a, b) => (rank.get(a.sourceId ?? "") ?? Infinity) - (rank.get(b.sourceId ?? "") ?? Infinity));
    return { ...section, entries };
  });
  return purposeId ? { ...draft, sections, excludedAchievements: excludedAchievements(draft) } : { ...draft, sections };
}

// Keep references and CV-specific edits in the draft. Source text stays in its library.
export function populateCvSections(sections: CvSection[], sources: CvSources): CvSection[] {
  const result = [...sections];
  for (const kind of ["experience", "skills", "work"] as const) {
    const first = sections.findIndex(section => section.kind === kind);
    if (first < 0) continue;
    const aliases = new Map<string, string>();
    for (const source of sources[kind]) {
      if (source.legacyId) aliases.set(source.legacyId, source.id);
    }
    const assigned = new Set<string>();
    sections.forEach((section, index) => {
      if (section.kind !== kind) return;
      const entries = section.entries.map(entry => {
        if (!entry.sourceId) return entry;
        const sourceId = aliases.get(entry.sourceId) ?? entry.sourceId;
        assigned.add(sourceId);
        return sourceId === entry.sourceId ? entry : { ...entry, sourceId };
      });
      result[index] = { ...section, entries };
    });
    // Older drafts can split a library across several sections. Add each new item once.
    for (const source of sources[kind]) {
      if (assigned.has(source.id)) continue;
      assigned.add(source.id);
      result[first].entries.push({ id: crypto.randomUUID(), sourceId: source.id, title: "", context: "", details: [] });
    }
  }
  return result;
}

const validId = (value: unknown): value is string => typeof value === "string" && /^[a-zA-Z0-9-]{1,64}$/.test(value);

function text(value: unknown, max: number) {
  if (typeof value !== "string" || value.length > max) throw new Error("A CV field is missing or too long.");
  return value.trim();
}

function items<T>(value: unknown, max: number, parse: (item: Record<string, unknown>, id: string) => T): T[] {
  if (!Array.isArray(value) || value.length > max) throw new Error("Too many items in the CV draft or an invalid list.");
  const ids = new Set<string>();
  return value.map((item: unknown) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("Invalid CV item.");
    const record = item as Record<string, unknown>;
    if (!validId(record.id) || ids.has(record.id)) throw new Error("Invalid or duplicate CV item ID.");
    ids.add(record.id);
    return parse(record, record.id);
  });
}

export function parseCvDraft(value: unknown): CvDraft {
  if (!value || typeof value !== "object") throw new Error("Invalid CV draft.");
  const { revision, sections, version } = value as Record<string, unknown>;
  if (revision !== "" && !validId(revision)) throw new Error("Invalid CV draft revision.");
  return {
    revision,
    ...(version === 2 ? { version } : {}),
    sections: items(sections, 30, (section, sectionId) => {
      const title = text(section.title, 120);
      const legacyKind = Object.entries(cvSectionKinds).find(([, label]) => label.toLowerCase() === title.toLowerCase())?.[0] ?? "custom";
      const kind = section.kind ?? (title.toLowerCase() === "selected work" ? "work" : legacyKind);
      if (typeof kind !== "string" || !Object.hasOwn(cvSectionKinds, kind)) throw new Error("Invalid CV section type.");
      const limit = kind === "work" ? section.highlightLimit : undefined;
      if (limit !== undefined && (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 20000)) {
        throw new Error("Choose a positive whole number for the highlight limit or leave it blank for all.");
      }
      return {
        id: sectionId,
        ...(limit !== undefined ? { highlightLimit: limit } : {}),
        ...(kind === "profile" && section.name !== undefined ? { name: text(section.name, 160) } : {}),
        ...(kind === "profile" && section.contact !== undefined ? { contact: parseContact(section.contact) } : {}),
        title,
        kind: kind as CvSectionKind,
        entries: items(section.entries, kind === "skills" || kind === "work" || kind === "experience" ? 20000 : 100, (entry, entryId) => ({
        id: entryId,
        ...(entry.excluded === true ? { excluded: true } : {}),
        title: text(entry.title, 160),
        context: text(entry.context, 240),
        ...(entry.sourceId === undefined ? {} : { sourceId: text(entry.sourceId, 320) }),
        details: items(entry.details, 100, (detail, detailId) => {
          const { purposeIds } = detail;
          if (purposeIds !== null && (!Array.isArray(purposeIds) || purposeIds.length > 100 || !purposeIds.every(validId))) {
            throw new Error("Invalid CV purpose selection.");
          }
          return { id: detailId, text: text(detail.text, 5000), purposeIds: purposeIds === null ? null : [...new Set<string>(purposeIds)] };
        }),
        })),
      };
    }),
  };
}

export function readCvDraft(value?: string): CvDraft {
  return value ? parseCvDraft(JSON.parse(value)) : { revision: "", sections: [] };
}

export function createCvSection(kind: CvSectionKind): CvSection {
  const entries: CvEntry[] = [];
  if (kind === "profile" || kind === "about") {
    entries.push({ id: crypto.randomUUID(), title: "", context: "", details: kind === "about"
      ? [{ id: crypto.randomUUID(), text: "", purposeIds: null }] : [] });
  }
  return { id: crypto.randomUUID(), kind, title: cvSectionKinds[kind], entries };
}

export function prepareCvDraft(raw?: string): CvDraft {
  if (!raw) {
    const kinds = Object.keys(cvSectionKinds) as CvSectionKind[];
    return { version: 2, revision: "", sections: kinds.filter(kind => kind !== "custom").map(createCvSection) };
  }
  const draft = readCvDraft(raw);
  if (draft.version === 2) return draft;
  const { sections } = draft;
  const profile = sections.find(section => section.kind === "profile");
  if (!sections.some(section => section.kind === "about") && sections.length < 30) {
    const about = createCvSection("about");
    const summaries = profile?.entries.filter(entry => entry.details.length) ?? [];
    if (summaries.length) {
      about.entries = summaries.map(({ id, details }) => ({ id, title: "", context: "", details }));
      for (const entry of summaries) entry.details = [];
    }
    sections.splice(profile ? sections.indexOf(profile) + 1 : 0, 0, about);
  }
  for (const section of sections) {
    if (section.kind === "work" && section.title === "Selected work") section.title = cvSectionKinds.work;
    if (section.kind === "profile" && !section.entries.length) section.entries = createCvSection("profile").entries;
  }
  return { ...draft, version: 2 };
}

export function hasMissingCvPurpose(draft: CvDraft, ids: ReadonlySet<string>) {
  return draft.sections.some((section) => (section.kind === "about" || section.kind === "work") && section.entries.some((entry) =>
    entry.details.some((detail) => detail.purposeIds?.some((id) => !ids.has(id))),
  ));
}
