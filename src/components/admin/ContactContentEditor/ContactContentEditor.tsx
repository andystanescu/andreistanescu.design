"use client";
import { SegmentedToggle } from "@/components/admin/SegmentedToggle/SegmentedToggle";
import { Children, cloneElement, isValidElement, useState, type ReactElement, type ReactNode } from "react";
import Link from "next/link";
import type { ContactContent, ContactPair } from "@/lib/contactContent";
import type { Testimonial } from "@/lib/testimonials";
import { TestimonialsSection } from "@/components/Testimonials/TestimonialsSection";
import { SectionCard } from "@/components/admin/InlineSectionCard/SectionCard";
import { SectionLivePreview } from "@/components/admin/InlineSectionCard/SectionLivePreview";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import type { ContactSectionKey } from "@/lib/contactContent";
import admin from "@/app/admin/(dashboard)/admin.module.css";
import publicStyles from "@/app/contact/contact.module.css";
import styles from "./ContactContentEditor.module.css";

type TextKey = "role" | "reply" | "location" | "email" | "stepsTitle" | "stepsIntro";
function Editable({ value, label, onChange, className = "" }: { value: string; label: string; onChange: (value: string) => void; className?: string }) {
  return <span className={`${styles.editable} ${className}`} contentEditable="plaintext-only" suppressContentEditableWarning role="textbox" aria-label={label} data-placeholder={`Add ${label.toLowerCase()}`} onBlur={(event) => onChange(event.currentTarget.textContent || "")} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }}>{value}</span>;
}
type SectionProps = { title: string; children: ReactNode; visible?: boolean; onVisibilityChange?: (visible: boolean) => void; fixed?: boolean; reorder?: ReactNode; dirty?: boolean; message?: string; onSave?: () => void; onCancel?: () => void };
function Section({ title, children, visible, onVisibilityChange, fixed, reorder, dirty, message, onSave, onCancel }: SectionProps) {
  const [controls, previewWrapper] = Children.toArray(children);
  const preview = isValidElement<{ children: ReactNode }>(previewWrapper) ? Children.toArray(previewWrapper.props.children)[1] : null;
  return <SectionCard label={title} fixed={fixed} reorder={reorder} hidden={visible === false}><SectionLivePreview sectionKey={title} page="contact" preview={preview}><div>{controls}<div className={styles.sectionActions}>{onVisibilityChange && <SegmentedToggle label="Visible on site" onLabel="Show" offLabel="Hide" checked={visible} onCheckedChange={onVisibilityChange} />}{(dirty || message) && <p role="status" className="body-small">{message?.startsWith("Could not") || message === "Saving…" ? message : dirty ? "Unsaved changes" : message}</p>}<div className={admin.formActions}><button type="button" className={admin.tertiaryButton} onClick={onCancel} disabled={!dirty}>Cancel</button><button type="button" className={admin.submit} onClick={onSave} disabled={!dirty || message === "Saving…"}><span className="label-button">Save section</span></button></div></div></div></SectionLivePreview></SectionCard>;
}
export function ContactContentEditor({ initial, author, photo, testimonials }: { initial: ContactContent; author: string; photo: string; testimonials: Testimonial[] }) {
  const [data, setData] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [dragged, setDragged] = useState<ContactSectionKey | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});
  const fields = { person: ["role", "reply", "location", "email", "linkedin", "booking"], testimonials: ["testimonialsVisible"], steps: ["stepsTitle", "stepsIntro", "steps", "stepsVisible"], faq: ["faq", "faqVisible"] } as const;
  type Key = keyof typeof fields;
  const values = (source: ContactContent, key: Key) => Object.fromEntries(fields[key].map((field) => [field, source[field]]));
  async function save(key: Key) {
    const content = values(data, key);
    setMessages((current) => ({ ...current, [key]: "Saving…" }));
    try {
      const response = await fetch("/api/admin/contact-sections", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section: key, content }) });
      if (!response.ok) throw new Error();
      setSaved((current) => ({ ...current, ...content }));
      setMessages((current) => ({ ...current, [key]: "Section saved." }));
    } catch { setMessages((current) => ({ ...current, [key]: "Could not save this section. Try again." })); }
  }
  function cancel(key: Key) { setData((current) => ({ ...current, ...values(saved, key) })); if (key === "steps" || key === "faq") setItemKeys((current) => ({ ...current, [key]: saved[key].map(() => crypto.randomUUID()) })); setMessages((current) => ({ ...current, [key]: "" })); }
  async function reorder(order: ContactSectionKey[]) {
    const previous = data.sectionOrder;
    setData((current) => ({ ...current, sectionOrder: order }));
    try {
      const response = await fetch("/api/admin/contact-sections", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section: "order", content: { sectionOrder: order } }) });
      if (!response.ok) throw new Error();
      setSaved((current) => ({ ...current, sectionOrder: order }));
      setMessages((current) => ({ ...current, order: "Section order saved." }));
    } catch { setData((current) => ({ ...current, sectionOrder: previous })); setMessages((current) => ({ ...current, order: "Could not save the section order. Try again." })); }
  }
  const [itemKeys, setItemKeys] = useState({ steps: initial.steps.map((_, index) => `step-${index}`), faq: initial.faq.map((_, index) => `faq-${index}`) });
  function setField(key: TextKey, value: string) { setData((current) => ({ ...current, [key]: value })); }
  function updateList(key: "steps" | "faq", index: number, field: keyof ContactPair, value: string) { setData((current) => ({ ...current, [key]: current[key].map((item, i) => i === index ? { ...item, [field]: value } : item) })); }
  function add(key: "steps" | "faq") { const id = crypto.randomUUID(); setItemKeys((current) => ({ ...current, [key]: [...current[key], id] })); setData((current) => ({ ...current, [key]: [...current[key], { title: "", body: "" }] })); }
  function remove(key: "steps" | "faq", index: number) { setItemKeys((current) => ({ ...current, [key]: current[key].filter((_, i) => i !== index) })); setData((current) => ({ ...current, [key]: current[key].filter((_, i) => i !== index) })); }
  const edit = (key: TextKey, label: string) => <Editable value={data[key]} label={label} onChange={(value) => setField(key, value)} />;
  const controls = (key: "linkedin" | "booking", label: string) => <label className={admin.field}><span className="label-small">{label}</span><input className={admin.input} value={data[key]} onChange={(event) => setData((current) => ({ ...current, [key]: event.target.value }))} /></label>;
  const cards: Record<Key, ReactElement<SectionProps>> = {
    person:     <Section title="Who replies"><div className={styles.controls}><p className="body-small">The name and photo come from Site identity and About me. Select text in the preview to edit it.</p>{controls("linkedin", "LinkedIn URL")}{controls("booking", "Booking URL")}</div><div className={styles.preview}><p className={styles.hint}>Live preview · Select text to edit.</p><div className={styles.canvas}><div className={publicStyles.person}><div className={publicStyles.personHeading}>{photo && <img src={photo} alt="" className={publicStyles.avatar} />}<div><p className="label-small">You’ll hear back from me</p><h2 className="heading-03">{author}</h2><p className="body-small">{edit("role", "Role or introduction")}</p></div></div><dl className={publicStyles.details}><div><dt>Reply</dt><dd>{edit("reply", "Expected reply time")}</dd></div><div><dt>Based in</dt><dd>{edit("location", "Location and availability")}</dd></div><div><dt>Email</dt><dd>{edit("email", "Public email")}</dd></div>{data.linkedin && <div><dt>Elsewhere</dt><dd>LinkedIn ↗</dd></div>}</dl>{data.booking && <span className={publicStyles.booking}>Book a call →</span>}</div></div></div></Section>,
    testimonials: <Section title="Testimonials" visible={data.testimonialsVisible} onVisibilityChange={(visible) => setData((current) => ({ ...current, testimonialsVisible: visible }))}><div className={styles.controls}><p className="body-small">Published testimonials appear here. Manage their content and order in Testimonials.</p><Link href="/admin/testimonials">Manage testimonials →</Link></div><div className={styles.preview}><p className={styles.hint}>Live preview</p><TestimonialsSection items={testimonials} eyebrow="In their words" title="From people I’ve worked with." preview /></div></Section>,
    steps: <Section title="What happens next" visible={data.stepsVisible} onVisibilityChange={(visible) => setData((current) => ({ ...current, stepsVisible: visible }))}><div className={styles.controls}><button type="button" className={admin.tertiaryButton} onClick={() => add("steps")}>Add step</button></div><div className={styles.preview}><p className={styles.hint}>Live preview · Select text to edit.</p><div className={`${styles.canvas} ${publicStyles.sectionInner}`}><div className={publicStyles.nextHeading}><div><p className="label-eyebrow">What happens next</p><h2 className="heading-01">{edit("stepsTitle", "Heading")}</h2></div><p className="body-default">{edit("stepsIntro", "Introduction")}</p></div><div className={publicStyles.steps}>{data.steps.map((item, index) => <article key={itemKeys.steps[index]}><span>{String(index + 1).padStart(2, "0")}</span><h3 className="heading-03"><Editable label={`Step ${index + 1} title`} value={item.title} onChange={(value) => updateList("steps", index, "title", value)} /></h3><p className="body-small"><Editable label={`Step ${index + 1} description`} value={item.body} onChange={(value) => updateList("steps", index, "body", value)} /></p><button type="button" className={admin.tertiaryButton} onClick={() => remove("steps", index)}>Remove step</button></article>)}</div></div></div></Section>,
    faq: <Section title="Frequently asked questions" visible={data.faqVisible} onVisibilityChange={(visible) => setData((current) => ({ ...current, faqVisible: visible }))}><div className={styles.controls}><button type="button" className={admin.tertiaryButton} onClick={() => add("faq")}>Add question</button></div><div className={styles.preview}><p className={styles.hint}>Live preview · Select text to edit.</p><div className={`${styles.canvas} ${publicStyles.sectionInner}`}><div><p className="label-eyebrow">Questions</p><h2 className="heading-01">Before you get in touch</h2></div><div className={publicStyles.faqGrid}>{data.faq.map((item, index) => <article key={itemKeys.faq[index]}><h3 className="heading-03"><Editable label={`Question ${index + 1}`} value={item.title} onChange={(value) => updateList("faq", index, "title", value)} /></h3><p className="body-default"><Editable label={`Answer ${index + 1}`} value={item.body} onChange={(value) => updateList("faq", index, "body", value)} /></p><button type="button" className={admin.tertiaryButton} onClick={() => remove("faq", index)}>Remove question</button></article>)}</div></div></div></Section>,
  };
  const renderCard = (key: Key, extra: Partial<SectionProps> = {}) => cloneElement(cards[key], { ...extra, dirty: JSON.stringify(values(data, key)) !== JSON.stringify(values(saved, key)), message: messages[key] || "", onSave: () => void save(key), onCancel: () => cancel(key) });
  return <div className={styles.sections}>
    <ul className={`${admin.list} ${admin.homepageSectionList}`}><li className={admin.listItem}>{renderCard("person", { fixed: true })}</li></ul>
    {messages.order && <p role="status" className="body-small">{messages.order}</p>}
    <ul className={`${admin.list} ${admin.homepageSectionList}`}>
      {data.sectionOrder.map((key, index) => <li key={key} className={admin.listItem} onDragOver={(event) => { if (dragged) event.preventDefault(); }} onDrop={(event) => { event.preventDefault(); if (!dragged || dragged === key) return; const next = data.sectionOrder.filter((item) => item !== dragged); next.splice(next.indexOf(key), 0, dragged); setDragged(null); void reorder(next); }}>
        <span className={styles.dragHandle} draggable onDragStart={() => setDragged(key)} onDragEnd={() => setDragged(null)} aria-hidden="true" title="Drag to reorder">⠿</span>
        {renderCard(key, { reorder: <span onClick={(event) => { event.preventDefault(); event.stopPropagation(); }}><button type="button" aria-label={`Move ${cards[key].props.title} up`} disabled={index === 0} onClick={() => { const next = [...data.sectionOrder]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; void reorder(next); }}><AdminIcon name="direction-arrow-up" /></button><button type="button" aria-label={`Move ${cards[key].props.title} down`} disabled={index === data.sectionOrder.length - 1} onClick={() => { const next = [...data.sectionOrder]; [next[index], next[index + 1]] = [next[index + 1], next[index]]; void reorder(next); }}><AdminIcon name="direction-arrow-down" /></button></span> })}
      </li>)}
    </ul>
  </div>;
}
