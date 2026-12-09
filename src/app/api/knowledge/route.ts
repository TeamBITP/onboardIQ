import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/server/auth";
import { prisma } from "@/server/db";

export async function GET(request: NextRequest) {
  if (!(await getSession(request))) {
    return NextResponse.json({ error: "Sign in to view onboarding guides." }, { status: 401 });
  }

  try {
    const items = await prisma.knowledgeItem.findMany({
      orderBy: [{ category: "asc" }, { title: "asc" }],
    });
    return NextResponse.json(items);
  } catch (error) {
    console.error("Failed to load local knowledge items:", error);
    return NextResponse.json({ error: "Could not load knowledge items." }, { status: 500 });
  }
}
