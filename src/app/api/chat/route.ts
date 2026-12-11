import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/server/auth";
import { prisma } from "@/server/db";

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Sign in to view chat." }, { status: 401 });

  const [peers, messages, notifications] = await Promise.all([
    prisma.user.findMany({
      where: { isActive: true, role: session.role === "manager" ? "user" : "manager" },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, name: true },
      take: session.role === "user" ? 1 : undefined,
    }),
    prisma.teamMessage.findMany({
      where: {
        OR: [
          { senderUserId: session.id, recipientUserId: { not: null } },
          { recipientUserId: session.id },
        ],
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 200,
    }),
    prisma.teamMessage.findMany({
      where: {
        recipientUserId: session.id,
        readAt: null,
        ...(session.role === "manager"
          ? { OR: [{ requestId: { not: null } }, { decisionRequestId: { not: null } }] }
          : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 50,
    }),
  ]);
  return NextResponse.json({ peers, messages: messages.reverse(), notifications });
}

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Sign in to send a message." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const recipient = typeof body?.recipient === "string" ? body.recipient : "";
  if (!recipient || !text || text.length > 2000) {
    return NextResponse.json({ error: "Choose a recipient and enter up to 2,000 characters." }, { status: 400 });
  }

  const peer = await prisma.user.findFirst({
    where: {
      isActive: true,
      ...(session.role === "manager" ? { role: "user", id: recipient } : { role: "manager" }),
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  if (peer?.id !== recipient) {
    return NextResponse.json({ error: "This recipient is unavailable." }, { status: 404 });
  }

  const message = await prisma.teamMessage.create({
    data: {
      id: randomUUID(),
      senderUserId: session.id,
      senderName: session.name,
      senderRole: session.role,
      recipientUserId: recipient,
      text,
    },
  });
  return NextResponse.json(message, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Sign in to update notifications." }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const ids: unknown = body?.ids;
  if (!Array.isArray(ids) || ids.length > 50 || ids.some((id) => typeof id !== "string")) {
    return NextResponse.json({ error: "Invalid notification IDs." }, { status: 400 });
  }
  await prisma.teamMessage.updateMany({
    where: {
      id: { in: ids },
      recipientUserId: session.id,
      readAt: null,
      ...(session.role === "manager"
        ? { OR: [{ requestId: { not: null } }, { decisionRequestId: { not: null } }] }
        : {}),
    },
    data: { readAt: new Date() },
  });
  return new NextResponse(null, { status: 204 });
}
