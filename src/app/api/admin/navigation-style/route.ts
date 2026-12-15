import { NextRequest, NextResponse } from "next/server";
import { updateSettings } from "@/lib/settings";
import { isNavigationStyle } from "@/lib/navigationStyle";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!isNavigationStyle(body?.style)) return NextResponse.json({ error: "Unknown navigation style." }, { status: 400 });
  updateSettings({ navigation_style: body.style });
  return NextResponse.json({ ok: true });
}
