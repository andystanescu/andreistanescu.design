export type ContactPair = { title: string; body: string };
export const contactSectionKeys = ["testimonials", "steps", "faq"] as const;
export type ContactSectionKey = typeof contactSectionKeys[number];
export type ContactContent = { role: string; reply: string; location: string; email: string; linkedin: string; booking: string; stepsTitle: string; stepsIntro: string; steps: ContactPair[]; faq: ContactPair[]; testimonialsVisible: boolean; stepsVisible: boolean; faqVisible: boolean; sectionOrder: ContactSectionKey[] };
export const defaultContactContent: ContactContent = { role: "", reply: "", location: "", email: "", linkedin: "", booking: "", stepsTitle: "A thoughtful first conversation, with no hard sell.", stepsIntro: "", steps: [], faq: [], testimonialsVisible: true, stepsVisible: true, faqVisible: true, sectionOrder: [...contactSectionKeys] };
export function parseContactContent(raw: string): ContactContent {
  try {
    const value = JSON.parse(raw);
    const pairs = (items: unknown): ContactPair[] => Array.isArray(items) ? items.slice(0, 30).filter((item) => item && typeof item.title === "string" && typeof item.body === "string").map((item) => ({ title: item.title.slice(0, 300), body: item.body.slice(0, 4000) })) : [];
    const field = (key: keyof ContactContent) => typeof value?.[key] === "string" ? value[key].slice(0, 4000) : defaultContactContent[key] as string;
    const order = Array.isArray(value?.sectionOrder) ? value.sectionOrder.filter((key: unknown, index: number, list: unknown[]) => typeof key === "string" && contactSectionKeys.includes(key as ContactSectionKey) && list.indexOf(key) === index) as ContactSectionKey[] : [];
    return { role: field("role"), reply: field("reply"), location: field("location"), email: field("email"), linkedin: field("linkedin"), booking: field("booking"), stepsTitle: field("stepsTitle"), stepsIntro: field("stepsIntro"), steps: pairs(value?.steps), faq: pairs(value?.faq), testimonialsVisible: value?.testimonialsVisible !== false, stepsVisible: value?.stepsVisible !== false, faqVisible: value?.faqVisible !== false, sectionOrder: [...order, ...contactSectionKeys.filter((key) => !order.includes(key))] };
  } catch { return { ...defaultContactContent }; }
}
