import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/server/auth";
import { prisma } from "@/server/db";

type EmployeeRow = {
  username: string;
  name: string;
  joinedOn: Date | null;
  jobTitle: string | null;
  department: string | null;
  location: string | null;
};

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (session.role !== "manager") {
    return NextResponse.json({ error: "Employee tracking is available to managers." }, { status: 403 });
  }

  try {
    const employees = await prisma.$queryRaw<EmployeeRow[]>`
      SELECT u."username", u."name", p."joinedOn", p."jobTitle", p."department", p."location"
      FROM "User" u
      LEFT JOIN "EmployeeProfile" p ON p."username" = u."username"
      WHERE u."role" = 'user' AND u."isActive" = true
      ORDER BY u."name", u."username"
    `;
    const usernames = employees.map(({ username }) => username);
    const [steps, requests] = await Promise.all([
      prisma.onboardingCompletion.findMany({ where: { username: { in: usernames } } }),
      prisma.onboardingTask.findMany({
        where: { owner: { in: usernames } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true, title: true, description: true, category: true, location: true, status: true, createdAt: true, owner: true },
      }),
    ]);
    return NextResponse.json(employees.map(({ username, name, joinedOn, jobTitle, department, location }) => ({
      username,
      name,
      profile: joinedOn ? { joinedOn, jobTitle, department, location } : null,
      completedSteps: steps.filter((step) => step.username === username).map(({ step }) => step),
      requests: requests.filter(({ owner }) => owner === username),
    })));
  } catch (error) {
    console.error("Could not load employee tracking:", error);
    return NextResponse.json({ error: "Could not load employee tracking." }, { status: 500 });
  }
}
