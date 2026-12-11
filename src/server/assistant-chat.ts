import { Prisma } from "@prisma/client";
import type { ChatMessage, OrchestrationResult, KnowledgeItem } from "@/types";
import { prisma } from "@/server/db";

const MAX_PAGE_SIZE = 10;

type Cursor = { createdAt: string; id: string };

export function encodeAssistantCursor(cursor: Cursor) {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

export function decodeAssistantCursor(value: string | null | undefined): Cursor | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Partial<Cursor>;
    if (typeof parsed.id !== "string" || typeof parsed.createdAt !== "string") return null;
    const date = new Date(parsed.createdAt);
    return Number.isNaN(date.getTime()) ? null : { id: parsed.id, createdAt: date.toISOString() };
  } catch {
    return null;
  }
}

export async function getOrCreateAssistantConversation(userId: string) {
  return prisma.assistantConversation.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
}

type PersistedMessage = {
  id: string;
  role: string;
  text: string;
  workflow: Prisma.JsonValue | null;
  sources: Prisma.JsonValue | null;
  createdAt: Date;
};

function jsonObject<T>(value: Prisma.JsonValue | null): T | undefined {
  return value === null ? undefined : value as T;
}

export function mapAssistantMessage(message: PersistedMessage): ChatMessage {
  return {
    id: message.id,
    createdAt: message.createdAt.toISOString(),
    role: message.role === "user" ? "user" : "assistant",
    text: message.text,
    workflow: jsonObject<OrchestrationResult>(message.workflow),
    sources: jsonObject<KnowledgeItem[]>(message.sources),
  };
}

export async function loadAssistantMessages(userId: string, before?: Cursor | null, limit = MAX_PAGE_SIZE) {
  const conversation = await getOrCreateAssistantConversation(userId);
  const take = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);
  const messages = await prisma.assistantMessage.findMany({
    where: {
      conversationId: conversation.id,
      ...(before ? {
        OR: [
          { createdAt: { lt: new Date(before.createdAt) } },
          { createdAt: new Date(before.createdAt), id: { lt: before.id } },
        ],
      } : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: take + 1,
  });
  const hasMore = messages.length > take;
  const page = messages.slice(0, take).reverse();
  const oldest = page[0];
  return {
    messages: page.map(mapAssistantMessage),
    hasMore,
    nextCursor: hasMore && oldest ? encodeAssistantCursor({ createdAt: oldest.createdAt.toISOString(), id: oldest.id }) : undefined,
    pendingPrompt: conversation.pendingPrompt ?? undefined,
  };
}

export async function saveAssistantMessage(input: {
  userId: string;
  role: "user" | "assistant";
  text: string;
  workflow?: OrchestrationResult;
  sources?: KnowledgeItem[];
  clientMessageId?: string;
}) {
  const conversation = await getOrCreateAssistantConversation(input.userId);
  if (input.clientMessageId) {
    const existing = await prisma.assistantMessage.findUnique({ where: { conversationId_clientMessageId: { conversationId: conversation.id, clientMessageId: input.clientMessageId } } });
    if (existing) return existing;
  }
  try {
    return await prisma.assistantMessage.create({
      data: {
        conversationId: conversation.id,
        role: input.role,
        text: input.text,
        workflow: input.workflow as Prisma.InputJsonValue | undefined,
        sources: input.sources as Prisma.InputJsonValue | undefined,
        clientMessageId: input.clientMessageId,
      },
    });
  } catch (error) {
    if (input.clientMessageId && error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await prisma.assistantMessage.findUnique({ where: { conversationId_clientMessageId: { conversationId: conversation.id, clientMessageId: input.clientMessageId } } });
      if (existing) return existing;
    }
    throw error;
  }
}

export async function updateAssistantConversation(userId: string, pendingPrompt: string | undefined) {
  const conversation = await getOrCreateAssistantConversation(userId);
  return prisma.assistantConversation.update({
    where: { id: conversation.id },
    data: { pendingPrompt: pendingPrompt ?? null },
  });
}

export async function findAssistantMessage(userId: string, clientMessageId: string) {
  const conversation = await getOrCreateAssistantConversation(userId);
  return prisma.assistantMessage.findUnique({ where: { conversationId_clientMessageId: { conversationId: conversation.id, clientMessageId } } });
}
