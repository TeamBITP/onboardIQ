import type { PrismaClient } from "@prisma/client";
import { REQUIRED_STEPS, type StepId } from "../src/features/onboarding/checklist";

const employees = [
  {
    username: "onboardiq-demo-ananya",
    name: "Ananya Menon (Demo)",
    jobTitle: "Associate Software Engineer",
    department: "Engineering",
    daysSinceJoining: 2,
    steps: ["laptop", "work-access", "report-to-manager"],
    request: { title: "ID card pickup (demo)", category: "Facilities", status: "PENDING_APPROVAL", description: "Please confirm the pickup window for my employee ID card." },
  },
  {
    username: "onboardiq-demo-rahul",
    name: "Rahul Shah (Demo)",
    jobTitle: "Business Analyst",
    department: "Operations",
    daysSinceJoining: 5,
    steps: ["bank-account", "uan", "id-card", "training", "report-to-manager"],
    request: { title: "Laptop collection (demo)", category: "IT & Access", status: "APPROVED", description: "My laptop allocation was approved. I still need to collect and set it up." },
  },
  {
    username: "onboardiq-demo-kavya",
    name: "Kavya Iyer (Demo)",
    jobTitle: "Quality Engineer",
    department: "Quality Assurance",
    daysSinceJoining: 7,
    steps: REQUIRED_STEPS.map(({ id }) => id),
    request: { title: "Project tools setup (demo)", category: "IT & Access", status: "COMPLETED", description: "Project tools are installed and I verified access with the team." },
  },
  {
    username: "onboardiq-demo-vikram",
    name: "Vikram Nair (Demo)",
    jobTitle: "Service Desk Associate",
    department: "IT Support",
    daysSinceJoining: 0,
    steps: [],
    request: { title: "Laptop allocation (demo)", category: "IT & Access", status: "PENDING_APPROVAL", description: "Please review my laptop allocation request for my first week." },
  },
] satisfies Array<{
  username: string; name: string; jobTitle: string; department: string; daysSinceJoining: number;
  steps: StepId[]; request: { title: string; category: string; status: string; description: string };
}>;

export async function seedTrackingEmployees(prisma: PrismaClient, manager?: { username: string; name: string } | null) {
  const now = Date.now();
  const location = "Bengaluru · Kodathi (demo)";

  for (const demo of employees) {
    const joinedOn = new Date(now - demo.daysSinceJoining * 86_400_000);
    const requestId = `${demo.username}-tracking-request`;
    await prisma.$transaction(async (tx) => {
      await tx.user.upsert({
        where: { username: demo.username },
        update: {},
        create: {
          username: demo.username,
          name: demo.name,
          role: "user",
          passwordHash: "disabled",
        },
      });
      await tx.$executeRaw`
        INSERT INTO "EmployeeProfile" ("username", "joinedOn", "jobTitle", "department", "location")
        VALUES (${demo.username}, ${joinedOn.toISOString().slice(0, 10)}::date, ${demo.jobTitle}, ${demo.department}, ${location})
        ON CONFLICT ("username") DO NOTHING
      `;
      if (demo.steps.length) {
        await tx.onboardingCompletion.createMany({
          data: demo.steps.map((step) => ({ username: demo.username, step })),
          skipDuplicates: true,
        });
      }
      const task = await tx.onboardingTask.upsert({
        where: { id: requestId },
        update: {},
        create: {
          ...demo.request,
          id: requestId,
          owner: demo.username,
          location,
          createdAt: joinedOn,
          activities: { create: { action: "Demo request submitted", details: "Sample request for the employee tracking workspace." } },
        },
      });
      if (manager) {
        await tx.teamMessage.upsert({
          where: { requestId },
          update: {},
          create: {
            id: `${requestId}-dm`,
            requestId,
            senderUsername: demo.username,
            senderName: "OnboardIQ agent",
            senderRole: "agent",
            recipientUsername: manager.username,
            text: `Hi ${manager.name}, please review my request: ${task.title}.`,
            readAt: task.status === "PENDING_APPROVAL" ? null : task.updatedAt,
            createdAt: task.createdAt,
          },
        });
      }
    }, { timeout: 30_000 });
  }
}
