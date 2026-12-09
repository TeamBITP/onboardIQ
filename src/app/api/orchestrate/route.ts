import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/server/auth";
import { orchestrateOnboardingRequest } from "@/server/ai/orchestrator/orchestrator";

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Sign in to use the orchestrator." }, { status: 401 });
  }
  if (session.role !== "user") {
    return NextResponse.json(
      { error: "Only an employee can start an onboarding workflow." },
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
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!prompt) {
    return NextResponse.json({ error: "Describe what you need help with." }, { status: 400 });
  }

  try {
    const result = await orchestrateOnboardingRequest({ prompt, user: session });
    return NextResponse.json(result);
  } catch (error) {
    console.error("Orchestrator workflow failed:", error);
    return NextResponse.json(
      { error: "The orchestrator could not start this workflow." },
      { status: 502 },
    );
  }
}
