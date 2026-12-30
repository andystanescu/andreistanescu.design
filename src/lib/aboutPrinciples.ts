const ITEMS = [
  {
    icon: "/assets/mark-design-systems.svg",
    title: "Solve causes, not symptoms",
    description:
      "I look beyond the visible problem to understand the system that created it. Whether the challenge lies in governance, collaboration, design systems or organisational structure, my goal is always to improve the underlying conditions that allow quality to emerge consistently.",
  },
  {
    icon: "/assets/mark-product-architecture.svg",
    title: "Quality is never negotiable",
    description:
      "Every engagement receives the same level of care, reasoning and attention. Budgets influence the scope of my work, not the standard of it. When trade-offs are necessary, I reduce breadth before I reduce quality.",
  },
  {
    icon: "/assets/mark-ai-design-ops.svg",
    title: "Build independence, not dependency",
    description:
      "My success isn't measured by how long you need me. It's measured by how much stronger your business becomes because I was there. I share my reasoning, challenge assumptions and leave organisations better equipped to continue evolving long after an engagement ends.",
  },
  {
    icon: "/assets/mark-governance-scale.svg",
    title: "Preserve the thinking",
    description:
      "Technology changes. Teams change. Organisations change. What should endure is the quality of the reasoning behind every decision. I help organisations capture, communicate and evolve that thinking so knowledge becomes a lasting capability.",
  },
];

export function readPrinciples(raw: string) {
  let saved: unknown;
  try { saved = raw ? JSON.parse(raw) : []; } catch { saved = []; }
  return ITEMS.map((item, index) => {
    const entry = Array.isArray(saved) ? saved[index] : undefined;
    return {
      ...item,
      title: typeof entry?.title === "string" ? entry.title : item.title,
      description: typeof entry?.description === "string" ? entry.description : item.description,
    };
  });
}

export function principlesFromForm(form: FormData) {
  const entries = ITEMS.map((_, index) => ({
    title: form.get(`principle_${index}_title`),
    description: form.get(`principle_${index}_description`),
  }));
  if (entries.some(item => typeof item.title !== "string" || typeof item.description !== "string")) return undefined;
  return JSON.stringify(entries.map(({ title, description }) => ({
    title: String(title).trim(), description: String(description).trim(),
  })));
}
