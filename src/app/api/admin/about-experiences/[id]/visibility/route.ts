import { db } from "@/lib/db";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const body = await request.json().catch(() => null);
  if (!Number.isSafeInteger(id) || id < 1 || typeof body?.visible !== "boolean") {
    return Response.json({ error: "Invalid experience or visibility." }, { status: 400 });
  }
  const result = db.prepare("UPDATE about_experiences SET published = ? WHERE id = ?").run(Number(body.visible), id);
  if (!result.changes) return Response.json({ error: "Experience not found." }, { status: 404 });
  return Response.json({ visible: body.visible });
}
