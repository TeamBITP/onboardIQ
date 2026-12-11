import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/server/auth";
import { decodeAssistantCursor, loadAssistantMessages } from "@/server/assistant-chat";

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Sign in to load assistant messages." }, { status: 401 });

  const limitValue = Number(request.nextUrl.searchParams.get("limit") ?? "10");
  const limit = Number.isFinite(limitValue) ? Math.min(Math.max(Math.floor(limitValue), 1), 10) : 10;
  const beforeValue = request.nextUrl.searchParams.get("before");
  const before = decodeAssistantCursor(beforeValue);
  if (beforeValue && !before) return NextResponse.json({ error: "Invalid assistant message cursor." }, { status: 400 });

  const result = await loadAssistantMessages(session.id, before, limit);
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
