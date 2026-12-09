import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  if (!(await getSession(request))) {
    return NextResponse.json({ error: "Sign in to view activity." }, { status: 401 });
  }

  try {
    const activity = await prisma.activity.findMany({
      include: { task: { select: { title: true, category: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return NextResponse.json(activity);
  } catch (error) {
    console.error("Failed to load activity:", error);
    return NextResponse.json({ error: "Could not load activity." }, { status: 500 });
  }
}
