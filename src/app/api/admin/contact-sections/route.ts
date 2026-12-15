import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getContactContent } from "@/lib/contactPageContent";
import { parseContactContent, type ContactContent } from "@/lib/contactContent";

const fields = {
  person: ["role", "reply", "location", "email", "linkedin", "booking"],
  testimonials: ["testimonialsVisible"],
  steps: ["stepsTitle", "stepsIntro", "steps", "stepsVisible"],
  faq: ["faq", "faqVisible"],
  order: ["sectionOrder"],
} as const;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (typeof body?.section !== "string" || !Object.hasOwn(fields, body.section) || !body.content || typeof body.content !== "object") return NextResponse.json({ error: "Invalid section." }, { status: 400 });
    const keys = fields[body.section as keyof typeof fields] as readonly (keyof ContactContent)[];
    const current = getContactContent();
    const merged = { ...current };
    for (const key of keys) if (Object.hasOwn(body.content, key)) Object.assign(merged, { [key]: body.content[key] });
    const content = parseContactContent(JSON.stringify(merged));
    db.prepare("INSERT INTO settings (key, value) VALUES ('contact_page_content', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(content));
    return NextResponse.json({ content });
  } catch {
    return NextResponse.json({ error: "Could not save this section." }, { status: 500 });
  }
}
