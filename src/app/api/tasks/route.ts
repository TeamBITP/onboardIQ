import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import type { RequestPage, Task } from "@/types";
import { TRACKED_ONBOARDING_REQUESTS } from "@/features/onboarding/checklist";
import { sendManagerRequestEmail } from "@/server/email";
import { getSession } from "@/server/auth";
import { prisma } from "@/server/db";
import { createOnboardingTask } from "@/server/ai/tools/task-manager";

const REQUESTS_PER_PAGE = 5;
const newestFirst = [{ createdAt: "desc" }, { id: "desc" }] satisfies Prisma.OnboardingTaskOrderByWithRelationInput[];

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Sign in to view requests." }, { status: 401 });

  try {
    const ownership = session.role === "manager"
      ? {}
      : { owner: { in: [session.username, "Onboarding support"] } };
    const params = request.nextUrl.searchParams;
    const requestId = params.get("requestId");
    const requestedPage = params.get("page");
    let tasks: Awaited<ReturnType<typeof prisma.onboardingTask.findMany>>;
    let pagination: Omit<RequestPage, "tasks"> | undefined;

    if (requestedPage !== null) {
      const pending = params.get("filter") === "pending";
      const pendingWhere = { ...ownership, status: "PENDING_APPROVAL" };
      const where = pending ? pendingWhere : ownership;
      const [totalCount, pendingCount, linked] = await Promise.all([
        prisma.onboardingTask.count({ where: ownership }),
        prisma.onboardingTask.count({ where: pendingWhere }),
        requestId ? prisma.onboardingTask.findFirst({
          where: { ...where, id: requestId },
          select: { id: true, createdAt: true },
        }) : null,
      ]);
      const pageCount = Math.max(1, Math.ceil((pending ? pendingCount : totalCount) / REQUESTS_PER_PAGE));
      const parsedPage = Number(requestedPage);
      let page = Number.isSafeInteger(parsedPage) ? Math.min(pageCount, Math.max(1, parsedPage)) : 1;
      if (linked) {
        const newer = await prisma.onboardingTask.count({
          where: {
            ...where,
            OR: [
              { createdAt: { gt: linked.createdAt } },
              { createdAt: linked.createdAt, id: { gt: linked.id } },
            ],
          },
        });
        page = Math.min(pageCount, Math.floor(newer / REQUESTS_PER_PAGE) + 1);
      }
      tasks = await prisma.onboardingTask.findMany({
        where,
        orderBy: newestFirst,
        skip: (page - 1) * REQUESTS_PER_PAGE,
        take: REQUESTS_PER_PAGE,
      });
      pagination = { page, pageCount, totalCount, pendingCount };
    } else {
      tasks = await prisma.onboardingTask.findMany({
        where: ownership,
        orderBy: { createdAt: "desc" },
        take: 50,
      });
      if (requestId && !tasks.some(({ id }) => id === requestId)) {
        const linkedTask = await prisma.onboardingTask.findFirst({ where: { id: requestId, ...ownership } });
        if (linkedTask) tasks.push(linkedTask);
      }
      // Keep the latest checklist-related requests linkable after older entries leave the main list.
      for (const preset of Object.values(TRACKED_ONBOARDING_REQUESTS)) {
        if (tasks.some(({ title, category }) => title === preset.title && category === preset.category)) continue;
        const latest = await prisma.onboardingTask.findFirst({
          where: { ...preset, ...ownership },
          orderBy: { createdAt: "desc" },
        });
        if (latest) tasks.push(latest);
      }
    }

    if (!tasks.length) return NextResponse.json(pagination ? { ...pagination, tasks } : tasks);

    const requesters = await prisma.$queryRaw<Array<NonNullable<Task["requester"]> & { taskId: string }>>`
      SELECT t."id" AS "taskId", u."name", p."department", p."jobTitle", p."location"
      FROM "OnboardingTask" t
      LEFT JOIN "TeamMessage" m ON m."requestId" = t."id" AND t."owner" = 'Onboarding support'
      JOIN "User" u ON u."username" = CASE
        WHEN t."owner" = 'Onboarding support' THEN m."senderUsername"
        ELSE t."owner"
      END
      LEFT JOIN "EmployeeProfile" p ON p."username" = u."username"
      WHERE t."id" IN (${Prisma.join(tasks.map(({ id }) => id))})
        AND (${session.role === "manager"} OR u."username" = ${session.username})
    `;
    const requesterByTask = new Map(requesters.map(({ taskId, ...requester }) => [taskId, requester]));
    const rows = tasks.map((task) => ({
      ...task,
      requester: requesterByTask.get(task.id) ?? {
        name: task.owner === "Onboarding support" ? task.owner : "Requester unavailable",
        department: null,
        jobTitle: null,
        location: null,
      },
    }));
    return NextResponse.json(pagination ? { ...pagination, tasks: rows } : rows);
  } catch (error) {
    console.error("Failed to load onboarding tasks:", error);
    return NextResponse.json({ error: "Could not load tasks." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Sign in to submit a request." }, { status: 401 });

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
