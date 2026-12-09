import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/server/auth";
import { prisma } from "@/server/db";

const allowedTransitions: Record<string, string[]> = {
  PENDING_APPROVAL: ["APPROVED", "REJECTED"],
  APPROVED: ["COMPLETED"],
};

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Sign in to update a request." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (typeof body !== "object" || body === null || !("status" in body) || typeof body.status !== "string") {
    return NextResponse.json({ error: "A new task status is required." }, { status: 400 });
  }
  if (["APPROVED", "REJECTED"].includes(body.status) && session.role !== "manager") {
    return NextResponse.json({ error: "Only the manager can approve or decline requests." }, { status: 403 });
  }
  if (body.status === "COMPLETED" && session.role !== "user") {
    return NextResponse.json({ error: "Only the request owner can mark a request complete." }, { status: 403 });
  }

  const { id } = await params;
  try {
    const task = await prisma.onboardingTask.findUnique({ where: { id } });
    if (!task) return NextResponse.json({ error: "Request not found." }, { status: 404 });
    if (
      session.role === "user" &&
      task.owner !== session.username &&
      task.owner !== "Onboarding support"
    ) {
      return NextResponse.json({ error: "You can only update your own requests." }, { status: 403 });
    }
    if (!allowedTransitions[task.status]?.includes(body.status)) {
      return NextResponse.json(
        { error: `Cannot change a ${task.status.toLowerCase().replace("_", " ")} request to that status.` },
        { status: 409 },
      );
    }

    const updated = await prisma.onboardingTask.update({
      where: { id, status: task.status },
      data: {
        status: body.status,
        activities: {
          create: {
            action: `Request ${body.status.toLowerCase().replace("_", " ")}`,
            details: `Status updated by ${session.name}.`,
          },
        },
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return NextResponse.json({ error: "This request changed. Review its latest status." }, { status: 409 });
    }
    console.error("Failed to update onboarding task:", error);
    return NextResponse.json({ error: "Could not update the request." }, { status: 500 });
  }
}
