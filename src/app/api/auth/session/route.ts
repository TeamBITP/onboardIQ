import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/server/auth";

export async function GET(request: NextRequest) {
  return NextResponse.json({ user: await getSession(request) });
}
