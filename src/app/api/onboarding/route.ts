import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { REQUIRED_STEPS } from "@/features/onboarding/checklist";
import { getSession } from "@/server/auth";
import { prisma } from "@/server/db";

export async function GET(request: NextRequest) {
  const user = await getSession(request);
  if (!user) return NextResponse.json({ error: "Sign in to view onboarding progress." }, { status: 401 });

  return NextResponse.json(await completedSteps(user.username));
}

async function completedSteps(username: string) {
  const rows = await prisma.$queryRaw<{ step: string }[]>`
    SELECT "step" FROM "OnboardingCompletion" WHERE "username" = ${username}
  `;
  return rows.map(({ step }) => step);
}

export async function PATCH(request: NextRequest) {
  const user = await getSession(request);
  if (!user) return NextResponse.json({ error: "Sign in to update onboarding progress." }, { status: 401 });

  const input = await request.json().catch(() => null);
  const requestedSteps = Array.isArray(input?.steps) ? input.steps : [input?.step];
  const steps = REQUIRED_STEPS.map(({ id }) => id).filter((id) => requestedSteps.includes(id));
  if (!steps.length || steps.length !== requestedSteps.length || typeof input?.complete !== "boolean") {
    return NextResponse.json({ error: "Choose valid checklist items and a completion state." }, { status: 400 });
  }

  if (input.complete) {
    const values = steps.map((step) => Prisma.sql`(${user.username}, ${step})`);
    await prisma.$executeRaw`
      INSERT INTO "OnboardingCompletion" ("username", "step")
      VALUES ${Prisma.join(values)}
      ON CONFLICT ("username", "step") DO NOTHING
    `;
  } else {
    await prisma.$executeRaw`
      DELETE FROM "OnboardingCompletion"
      WHERE "username" = ${user.username} AND "step" IN (${Prisma.join(steps)})
    `;
  }

  return NextResponse.json({
    ...(Array.isArray(input.steps) ? { steps } : { step: steps[0] }),
    complete: input.complete,
    completedSteps: await completedSteps(user.username),
  });
}
