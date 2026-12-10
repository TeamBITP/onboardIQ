import type { WorkflowStreamEvent } from "@/types";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/server/auth";
import { orchestrateOnboardingRequest } from "@/server/ai/orchestrator/orchestrator";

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
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!prompt) {
    return NextResponse.json({ error: "Describe what you need help with." }, { status: 400 });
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
          .then((result) => emit({ type: "result", result }))
          .catch((error) => {
            console.error("Orchestrator workflow failed:", error);
            emit({ type: "error", error: "The orchestrator could not complete this workflow." });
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
    return NextResponse.json(result);
  } catch (error) {
    console.error("Orchestrator workflow failed:", error);
    return NextResponse.json(
      { error: "The orchestrator could not start this workflow." },
      { status: 502 },
    );
  }
}
