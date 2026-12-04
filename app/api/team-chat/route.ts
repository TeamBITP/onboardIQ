import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type TeamMessage = {
  id: string;
  senderUsername: string;
  senderName: string;
  senderRole: "user" | "manager";
  text: string;
  createdAt: Date;
};

export async function GET(request: NextRequest) {
  if (!getSession(request)) {
    return NextResponse.json({ error: "Sign in to view the team chat." }, { status: 401 });
  }

  try {
    const messages = await prisma.$queryRaw<TeamMessage[]>`
      SELECT "id", "senderUsername", "senderName", "senderRole", "text", "createdAt"
      FROM "TeamMessage"
      ORDER BY "createdAt" DESC
      LIMIT 100
    `;
    return NextResponse.json(messages.reverse());
  } catch (error) {
    console.error("Failed to load team chat:", error);
    return NextResponse.json({ error: "Could not load the team chat." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Sign in to send a team message." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Message body must be valid JSON." }, { status: 400 });
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("text" in body) ||
    typeof body.text !== "string"
  ) {
    return NextResponse.json({ error: "Enter a message to send." }, { status: 400 });
  }

  const text = body.text.trim();
  if (!text || text.length > 2000) {
    return NextResponse.json({ error: "Messages must be between 1 and 2,000 characters." }, { status: 400 });
  }

  try {
    const id = randomUUID();
    await prisma.$executeRaw`
      INSERT INTO "TeamMessage" ("id", "senderUsername", "senderName", "senderRole", "text")
      VALUES (${id}, ${session.username}, ${session.name}, ${session.role}, ${text})
    `;
    const [message] = await prisma.$queryRaw<TeamMessage[]>`
      SELECT "id", "senderUsername", "senderName", "senderRole", "text", "createdAt"
      FROM "TeamMessage"
      WHERE "id" = ${id}
    `;
    if (!message) throw new Error("Inserted team message could not be read back.");
    return NextResponse.json(message, { status: 201 });
  } catch (error) {
    console.error("Failed to send team message:", error);
    return NextResponse.json({ error: "Could not send your message." }, { status: 500 });
  }
}
