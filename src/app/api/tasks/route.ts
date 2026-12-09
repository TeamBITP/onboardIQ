import { NextRequest, NextResponse } from "next/server";
import { TRACKED_ONBOARDING_REQUESTS } from "@/features/onboarding/checklist";
import { sendManagerRequestEmail } from "@/server/email";
import { getSession } from "@/server/auth";
import { prisma } from "@/server/db";
import { createOnboardingTask } from "@/server/ai/tools/task-manager";

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Sign in to view requests." }, { status: 401 });

  try {
    const tasks = await prisma.onboardingTask.findMany({
      where:
        session.role === "manager"
          ? undefined
          : { owner: { in: [session.username, "Onboarding support"] } },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    // Keep the latest checklist-related requests linkable after older entries leave the main list.
    for (const preset of Object.values(TRACKED_ONBOARDING_REQUESTS)) {
      if (tasks.some(({ title, category }) => title === preset.title && category === preset.category)) continue;
      const latest = await prisma.onboardingTask.findFirst({
        where: preset,
        orderBy: { createdAt: "desc" },
      });
      if (latest) tasks.push(latest);
    }
    return NextResponse.json(tasks);
  } catch (error) {
    console.error("Failed to load onboarding tasks:", error);
    return NextResponse.json({ error: "Could not load tasks." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Sign in to submit a request." }, { status: 401 });
  if (session.role !== "user") {
    return NextResponse.json({ error: "Only the Utkarsh account can submit requests." }, { status: 403 });
  }

  let input: Record<string, unknown>;
  try {
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return NextResponse.json({ error: "A task request is required." }, { status: 400 });
    }
    input = body as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const title = typeof input.title === "string" ? input.title.trim() : "";
  const description = typeof input.description === "string" ? input.description.trim() : "";
  const category = typeof input.category === "string" ? input.category.trim() : "";
  const location = typeof input.location === "string" ? input.location.trim() : "";
  if (!title || title.length > 120 || !description || description.length > 1000) {
    return NextResponse.json(
      { error: "Add a title (up to 120 characters) and description (up to 1,000 characters)." },
      { status: 400 },
    );
  }
  if (
    category !== "Facilities" &&
    category !== "IT & Access" &&
    category !== "Learning" &&
    category !== "Other"
  ) {
    return NextResponse.json({ error: "Choose a valid request category." }, { status: 400 });
  }

  try {
    const task = await createOnboardingTask({
      title,
      description,
      category,
      location: location || "Bengaluru",
      username: session.username,
    });
    const emailNotification = await sendManagerRequestEmail(task);
    return NextResponse.json({ task, emailNotification }, { status: 201 });
  } catch (error) {
    console.error("Failed to create onboarding task:", error);
    return NextResponse.json({ error: "Could not create the request." }, { status: 500 });
  }
}
