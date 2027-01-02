import { cvLibraries, libraryRevision } from "@/lib/cvPublication";
import { parseCvDraft, personaliseCv } from "@/lib/cvDraft";
import { cvPdf } from "@/lib/cvPdf";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  let draft;
  try { draft = parseCvDraft(body?.draft); }
  catch { return new Response("Review your draft before previewing.", { status: 400 }); }
  const libraries = cvLibraries();
  const purpose = libraries.purposes.find(item => item.id === body.purpose);
  if (body.libraryVersion !== libraryRevision(libraries) || (body.purpose && !purpose)) {
    return new Response("Linked content changed. Reload the editor to review the latest version.", { status: 409 });
  }
  return cvPdf(personaliseCv(draft, libraries.sources, purpose?.id ?? "", purpose), libraries.sources,
    libraries.author, purpose?.name ?? "", true);
}
