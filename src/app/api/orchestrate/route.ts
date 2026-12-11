import type { WorkflowStreamEvent } from "@/types";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/server/auth";
import { orchestrateOnboardingRequest } from "@/server/ai/orchestrator/orchestrator";
import { findAssistantMessage, saveAssistantMessage, updateAssistantConversation } from "@/server/assistant-chat";

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Sign in to use the orchestrator." }, { status: 401 });
  }
  if (session.role !== "user" && session.role !== "manager") {
    return NextResponse.json(
      { error: "Sign in with an employee or manager account to use the assistant." },
      { status: 403 },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "Gemini is not configured. Add GEMINI_API_KEY to .env and restart the app." },
      { status: 503 },
    );
  }

  let prompt: string;
  let requestDescription: string | undefined;
  let clientMessageId: string | undefined;
  let cancelRequest = false;
  try {
    const body: unknown = await request.json();
    if (
      typeof body !== "object" ||
      body === null ||
      !("prompt" in body) ||
      typeof body.prompt !== "string"
    ) {
      return NextResponse.json({ error: "A user message is required." }, { status: 400 });
    }
    prompt = body.prompt.trim().slice(0, 4000);
    if ("requestDescription" in body && typeof body.requestDescription === "string") {
      requestDescription = body.requestDescription.trim().slice(0, 1000);
    }
    if ("clientMessageId" in body && typeof body.clientMessageId === "string") {
      clientMessageId = body.clientMessageId.trim().slice(0, 100);
    }
    cancelRequest = "cancel" in body && body.cancel === true;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!prompt) {
    return NextResponse.json({ error: "Describe what you need help with." }, { status: 400 });
  }

  const assistantMessageId = clientMessageId ? `${clientMessageId}:assistant` : undefined;
  const existingAssistant = assistantMessageId ? await findAssistantMessage(session.id, assistantMessageId) : null;
  if (existingAssistant?.workflow && typeof existingAssistant.workflow === "object" && !Array.isArray(existingAssistant.workflow)) {
    return NextResponse.json(existingAssistant.workflow);
  }
  await saveAssistantMessage({ userId: session.id, role: "user", text: requestDescription ? requestDescription : prompt, clientMessageId });

  const persistAssistantResult = async (result: import("@/types").OrchestrationResult) => {
    await saveAssistantMessage({
      userId: session.id,
      role: "assistant",
      text: result.summary,
      workflow: result,
      sources: result.sources,
      clientMessageId: assistantMessageId,
    });
    await updateAssistantConversation(session.id, result.needsRequestDescription ? requestDescription ?? prompt : undefined);
  };

  const persistAssistantError = async (message: string) => {
    await saveAssistantMessage({ userId: session.id, role: "assistant", text: message, clientMessageId: assistantMessageId });
    await updateAssistantConversation(session.id, undefined);
  };

  if (cancelRequest) {
    const message = "Okay. I've canceled the request.";
    await saveAssistantMessage({ userId: session.id, role: "assistant", text: message, clientMessageId: assistantMessageId });
    await updateAssistantConversation(session.id, undefined);
    return NextResponse.json({ summary: message });
  }

  if (request.headers.get("accept") === "application/x-ndjson") {
    const encoder = new TextEncoder();
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        const emit = (event: WorkflowStreamEvent) => {
          if (!cancelled) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        };

        void orchestrateOnboardingRequest({ prompt, requestDescription, user: session, onProgress: emit })
          .then(async (result) => {
            await persistAssistantResult(result);
            emit({ type: "result", result });
          })
          .catch(async (error) => {
            console.error("Orchestrator workflow failed:", error);
            const message = "The orchestrator could not complete this workflow.";
            await persistAssistantError(message);
            emit({ type: "error", error: message });
          })
          .finally(() => {
            if (!cancelled) controller.close();
          });
      },
      cancel() {
        cancelled = true;
      },
    });

    return new Response(body, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  }

  try {
    const result = await orchestrateOnboardingRequest({ prompt, requestDescription, user: session });
    await persistAssistantResult(result);
    return NextResponse.json(result);
  } catch (error) {
    console.error("Orchestrator workflow failed:", error);
    await persistAssistantError("The orchestrator could not start this workflow.");
    return NextResponse.json(
      { error: "The orchestrator could not start this workflow." },
      { status: 502 },
    );
  }
}
