import { Document, Font, Link, Page, StyleSheet, Text, View, pdf, renderToBuffer } from "@react-pdf/renderer";
import layout, { type DocumentNode } from "@react-pdf/layout";
import { join } from "node:path";
import { achievementsByRole, contactLabels, cvSectionKinds, visibleCvSections, type CvDraft, type CvSection, type CvSources } from "./cvDraft";

for (const [family, file] of [
  ["Body", "inter/400Regular/Inter_400Regular.ttf"],
  ["Medium", "inter/500Medium/Inter_500Medium.ttf"],
  ["Heading", "ibm-plex-sans/600SemiBold/IBMPlexSans_600SemiBold.ttf"],
]) {
  Font.register({ family, src: join(process.cwd(), "node_modules", "@expo-google-fonts", file) });
}

Font.registerHyphenationCallback(word => [word]);

const rule = { borderTopWidth: 0.75, borderTopColor: "#e2e0dc" };
const styles = StyleSheet.create({
  page: { padding: 36, paddingBottom: 60, color: "#11161f", fontSize: 10.5, fontFamily: "Body", lineHeight: 1.55 },
  profile: { flexDirection: "row", justifyContent: "space-between", paddingBottom: 18 },
  name: { fontFamily: "Heading", fontSize: 24, lineHeight: 1.15, letterSpacing: -0.9, marginBottom: 9 },
  headline: { fontFamily: "Medium", fontSize: 10.8, lineHeight: 1.4 },
  small: { fontFamily: "Medium", fontSize: 9, lineHeight: 1.4, color: "#3e4650" },
  row: { flexDirection: "row", marginBottom: 6 },
  label: { fontFamily: "Medium", fontSize: 9, letterSpacing: 0.6, color: "#8f260a", width: 94 },
  item: { paddingBottom: 10 },
  title: { fontFamily: "Medium", fontSize: 11 },
  tag: { fontSize: 8.25, lineHeight: 1.3, color: "#3e4650", backgroundColor: "#f1efec", padding: "3 6", borderRadius: 10, border: "0.75 solid #e2e0dc", marginRight: 6, marginTop: 5 },
  footer: { ...rule, position: "absolute", left: 36, right: 36, top: 798, paddingTop: 9, flexDirection: "row", justifyContent: "space-between" },
});

function Profile({ section, author }: { section: CvSection; author: string }) {
  const contacts = contactLabels.map(label => ({ label: String(label), value: section.contact?.[label] || "" }));
  for (const entry of section.entries) if (entry.context) contacts.push({ label: "Contact", value: entry.context });
  return <View style={styles.profile} minPresenceAhead={48}>
    <View style={{ width: 252 }}>
      <Text style={styles.name}>{section.name ?? author}</Text>
      {section.entries.map(entry => <View key={entry.id}>
        {entry.title && <Text style={styles.headline}>{entry.title}</Text>}
        {entry.details.map(detail => detail.text && <Text key={detail.id}>{detail.text}</Text>)}
      </View>)}
    </View>
    <View style={{ width: 247 }}>
      {contacts.map(({ label, value }, index) => {
        if (!value) return null;
        const href = label === "Email" ? "mailto:" + value : label === "Portfolio" ? (/^https?:\/\//i.test(value) ? value : "https://" + value) : "";
        return <View key={index} style={styles.row} wrap={false}>
          <Text style={[styles.small, { width: 57 }]}>{label}</Text>
          <Text style={{ flex: 1 }}>{href ? <Link src={href} style={{ color: "#11161f" }}>{value}</Link> : value}</Text>
        </View>;
      })}
    </View>
  </View>;
}

function Entries({ section, sources, oversized, roleItems, legacy }: { legacy?: boolean; roleItems: ReturnType<typeof achievementsByRole>; section: CvSection; sources: CvSources; oversized?: Set<string> }) {
  const { kind, entries } = section;
  function row(index: number, key: string, content: React.ReactNode, count = entries.length) {
    const id = section.id + "-" + index;
    return <View key={key} id={oversized ? undefined : id} wrap={oversized?.has(id) ?? false} style={{ flexDirection: "row", ...(index === 0 ? { ...rule, paddingTop: legacy ? 12 : 9 } : {}),
      paddingBottom: index === count - 1 ? (legacy ? 12 : 3) : 0 }}>
      <View style={{ width: 100 }}>
        {index === 0 && <Text style={styles.label}>{(section.title || cvSectionKinds[kind]).toUpperCase()}</Text>}
      </View>
      <View style={{ flex: 1 }}>{content}</View>
    </View>;
  }
  if (kind === "skills") {
    const groups = new Map<string, string[]>();
    for (const entry of entries) {
      const skill = sources.skills.find(s => s.id === entry.sourceId);
      const category = skill?.group || entry.context;
      const items = groups.get(category) ?? [];
      items.push([skill?.title || entry.title, ...entry.details.map(d => d.text)].filter(Boolean).join(" "));
      groups.set(category, items);
    }
    if (!legacy) return <>{Array.from(groups, ([group, skills], index) =>
      row(index, group, <Text style={{ fontSize: 9.5, lineHeight: 1.45, paddingBottom: 6 }}>
        {group && <Text style={{ fontFamily: "Heading" }}>{group}   </Text>}
        {skills.join("  ·  ")}
      </Text>, groups.size))}</>;
    return <>{Array.from(groups, ([group, skills], index) => row(index, group, <View style={styles.item}>
      {group && <Text style={styles.small} minPresenceAhead={25}>{group}</Text>}
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {skills.map((skill, i) => <Text key={i} wrap={false} style={styles.tag}>{skill}</Text>)}
      </View>
    </View>, groups.size))}</>;
  }
  return <>{entries.map((entry, index) => {
    const source = (kind === "experience" || kind === "work") ? sources[kind].find(s => s.id === entry.sourceId) : undefined;
    const highlight = kind === "work" && source;
    const title = source?.title ?? entry.title;
    const context = source ? [source.context, source.dates, source.group].filter(Boolean).join(" · ") : entry.context;
    const paragraphs = [source?.description || "", ...entry.details.map(detail => detail.text)].filter(Boolean);
    if (!legacy && (kind === "experience" || highlight)) {
      const role = kind === "experience";
      const heading = role || source?.experienceId ? title : "";
      return row(index, entry.id, <View style={styles.item}>
        <View style={{ flexDirection: "row", alignItems: "baseline" }} minPresenceAhead={32}>
          <View style={{ flex: 1 }}>
            {heading && <Text style={{ fontFamily: "Heading", fontSize: role ? 12 : 11, lineHeight: 1.25 }}>{heading}</Text>}
            {(source?.context || entry.context) && <Text style={styles.small}>{source?.context || entry.context}</Text>}
          </View>
          {role && source?.dates && <Text style={[styles.small, { marginLeft: 8 }]}>{source.dates}</Text>}
        </View>
        {role && source?.group && <Text style={{ fontSize: 9, color: "#3e4650" }}>{source.group}</Text>}
        {paragraphs.map((value, i) => <Text key={i} orphans={2} widows={2} style={{ marginTop: 3 }}>{value}</Text>)}
        {role && source && roleItems.get(source.id)?.map(item =>
          <Text key={item.id} orphans={2} widows={2} style={{ marginTop: 4 }}>
            {item.title && <Text style={{ fontFamily: "Heading" }}>{item.title} — </Text>}{item.description}
          </Text>)}
      </View>);
    }
    return row(index, entry.id, <View style={[styles.item, ...(highlight && index ? [{ ...rule, paddingTop: 10 }] : [])]}>
      {!highlight && title && <Text style={styles.title} minPresenceAhead={42}>{title}</Text>}
      {!highlight && context && <Text style={styles.small} minPresenceAhead={paragraphs.length ? 36 : 0}>{context}</Text>}
      {paragraphs.map((value, i) => <Text key={i} orphans={2} widows={2} style={{ marginTop: i || (!highlight && (title || context)) ? 6 : 0 }}>{value}</Text>)}
    </View>);
  })}</>;
}

export async function cvPdf(draft: CvDraft, sources: CvSources, author: string, purpose: string, inline: boolean) {
  const roleItems = achievementsByRole(draft, sources);
  const sections = visibleCvSections(draft, sources, author);
  if (!sections.length) return new Response("No CV content available.", { status: 404 });
  const profile = sections.find(section => section.kind === "profile");
  const name = profile ? profile.name ?? author : "";
  const title = [name, "CV", purpose].filter(Boolean).join(" - ");
  const filename = title.normalize("NFKD").replace(/[^a-zA-Z0-9]+/g, "-").slice(0, 120);
  const document = (oversized?: Set<string>) => <Document title={title} author={name}>
    <Page size="A4" style={draft.legacyPresentation ? styles.page : [styles.page, { lineHeight: 1.4 }]} wrap={Boolean(oversized)}>
      {sections.map(section => section.kind === "profile"
        ? <Profile key={section.id} section={section} author={author} />
        : <Entries roleItems={roleItems} legacy={draft.legacyPresentation} key={section.id} section={section} sources={sources} oversized={oversized} />)}
      {oversized && <View fixed style={styles.footer}>
        <Text style={[styles.small, { width: 435 }]}>{[name, "Curriculum vitae", profile?.contact?.Portfolio].filter(Boolean).join(" · ").slice(0, 75)}</Text>
        <Text style={[styles.small, { width: 82, textAlign: "right" }]} render={({pageNumber, totalPages}) => `Page ${pageNumber} of ${totalPages}`} />
      </View>}
    </Page>
  </Document>;
  // Measure with the same fonts and column widths before pagination. Only rows
  // taller than a fresh page may split, so long entries never run off the page.
  // The layout package omits the renderer's font store argument in its types.
  const measure: (root: DocumentNode, fonts: typeof Font) => ReturnType<typeof layout> = layout;
  const [page] = (await measure(pdf(document()).container.document, Font)).children;
  if (!page.box) throw new Error("Could not measure CV page.");
  // The unpaginated box grows with its contents. The style keeps the A4 height.
  const available = Number(page.style.height) - (page.box.paddingTop ?? 0) - (page.box.paddingBottom ?? 0);
  const oversized = new Set<string>();
  for (const row of page.children ?? []) {
    if (row.props.id && row.box && row.box.height > available) oversized.add(row.props.id);
  }
  const buffer = await renderToBuffer(document(oversized));
  return new Response(new Uint8Array(buffer), { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": (inline ? "inline" : "attachment") + '; filename="' + filename + '.pdf"',
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex",
  } });
}
