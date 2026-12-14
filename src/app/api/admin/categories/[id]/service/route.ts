import { installedExtensions } from "@/platform/extensions/installed";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const handler = installedExtensions.find((extension) => extension.isEnabled() && extension.categories?.toggleDedicatedPageRequest)?.categories?.toggleDedicatedPageRequest;
  return handler ? handler(request, context) : new Response("Not found", { status: 404 });
}
