"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/Button/Button";
import { ArrowIcon } from "@/components/Icon/ArrowIcon";
import type { CvPurpose } from "@/lib/cvHighlights";
import styles from "./ContactForm.module.css";

type SubmitState = { status: "idle" | "sending" } | { status: "sent"; title: string; body: string } | { status: "error"; message: string };
type FieldErrors = Partial<Record<"name" | "email" | "message", string>>;
export function ContactForm({ purposes = [] }: { purposes?: CvPurpose[] }) {
  const [state, setState] = useState<SubmitState>({ status: "idle" });
  const [errors, setErrors] = useState<FieldErrors>({});
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (state.status === "sending") return; const form = event.currentTarget; const data = new FormData(form);
    const name = String(data.get("name") || "").trim(); const email = String(data.get("email") || "").trim(); const message = String(data.get("message") || "").trim();
    const next: FieldErrors = {}; if (!name) next.name = "Enter your name."; if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = "Enter a valid email address."; if (!message) next.message = "Tell me a little about what you’re working through.";
    setErrors(next); if (Object.keys(next).length) { setState({ status: "error", message: "Please check the highlighted fields and try again." }); return; }
    setState({ status: "sending" });
    try {
      let engagementSession = ""; try { engagementSession = sessionStorage.getItem("conscept_engagement_session") || ""; } catch { /* Optional tracking. */ }
      const response = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, message, company: data.get("company"), timing: data.get("timing"), purposes: data.getAll("purposes"), company_website: data.get("company_website"), engagementSession }) });
      const payload = await response.json().catch(() => null);
      if (!response.ok) { setState({ status: "error", message: payload?.error || "Something went wrong. Please try again." }); return; }
      setState({ status: "sent", title: payload?.confirmationTitle || "Thanks — message received.", body: payload?.confirmationBody || "I’ll be in touch." });
    } catch { setState({ status: "error", message: "Something went wrong. Please try again." }); }
  }
  if (state.status === "sent") return <div className={`${styles.form} ${styles.success}`} role="status" aria-live="polite"><span className={styles.successIcon} aria-hidden="true">✓</span><h2 className="heading-02">{state.title}</h2><p className="body-default">{state.body}</p></div>;
  return <form className={styles.form} onSubmit={handleSubmit} noValidate aria-busy={state.status === "sending"}>
    <div><h2 className="heading-02">Start a conversation</h2><p className="body-small">A few details are enough to begin. Fields marked * are required.</p></div>
    {state.status === "error" && <p className={styles.error} role="alert">{state.message}</p>}
    <div className={styles.honeypot} aria-hidden="true"><label>Company website<input type="text" name="company_website" tabIndex={-1} autoComplete="off" /></label></div>
    <div className={styles.shortFields}><label className={styles.field}><span className="label-small">Name <b>*</b></span><input type="text" name="name" autoComplete="name" required placeholder="Your name" className={styles.input} aria-invalid={!!errors.name} aria-describedby={errors.name ? "contact-name-error" : undefined} />{errors.name && <span id="contact-name-error" className={styles.fieldError}>{errors.name}</span>}</label>
    <label className={styles.field}><span className="label-small">Email <b>*</b></span><input type="email" name="email" autoComplete="email" required placeholder="you@example.com" className={styles.input} aria-invalid={!!errors.email} aria-describedby={errors.email ? "contact-email-error" : undefined} />{errors.email && <span id="contact-email-error" className={styles.fieldError}>{errors.email}</span>}</label></div>
    <div className={styles.shortFields}><label className={styles.field}><span className="label-small">Company</span><input name="company" className={styles.input} placeholder="Company or organisation" /><small>Optional</small></label><label className={styles.field}><span className="label-small">When are you looking to start?</span><input name="timing" className={styles.input} placeholder="e.g. in the next month" /><small>Optional</small></label></div>
    <fieldset className={styles.purposes}><legend className="label-small">What can I help with?</legend><div className={styles.chips}>{purposes.map((purpose) => <label key={purpose.id} className={styles.chip}><input type="checkbox" name="purposes" value={purpose.id} /><span>{purpose.name}</span></label>)}<label className={styles.chip}><input type="checkbox" name="purposes" value="__not_sure" /><span>I’m not sure</span></label></div><small>Choose any that fit, or leave this blank.</small></fieldset>
    <label className={styles.field}><span className="label-small">What are you working through? <b>*</b></span><textarea name="message" required placeholder="A short description of what’s getting in the way" className={styles.textarea} aria-invalid={!!errors.message} aria-describedby={errors.message ? "contact-message-error" : "contact-message-help"} />{errors.message ? <span id="contact-message-error" className={styles.fieldError}>{errors.message}</span> : <small id="contact-message-help">A few sentences is plenty — no brief needed.</small>}</label>
    <div className={styles.submitAction}><Button type="submit" icon={<ArrowIcon size={16} />}>{state.status === "sending" ? "Sending…" : "Send enquiry"}</Button><small>I’ll only use these details to reply to you.</small></div>
  </form>;
}
