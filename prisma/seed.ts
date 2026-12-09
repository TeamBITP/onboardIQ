import { PrismaClient } from "@prisma/client";
import { seedTrackingEmployees } from "./seed-employees";

const prisma = new PrismaClient({ datasourceUrl: process.env.DIRECT_URL || process.env.DATABASE_URL });

async function main() {
  if ((await prisma.knowledgeItem.count()) === 0) {
    await prisma.knowledgeItem.createMany({
      data: [
        {
          title: "Bengaluru office orientation",
          category: "Facilities",
          location: "Bengaluru · Kodathi (demo)",
          body: "This prototype is scoped to a single Bengaluru office. Confirm the exact Kodathi campus, entry process, working hours and facilities with your Wipro onboarding contact. This is a demo placeholder, not an official Wipro instruction.",
        },
        {
          title: "Cab registration",
          category: "Facilities",
          location: "Bengaluru · demo",
          body: "Submit a cab request with your work location, shift timing and pickup area. The Facilities team must confirm service availability and registration steps. No transport booking is made by this prototype.",
        },
        {
          title: "Requesting application access",
          category: "IT & Access",
          location: "All locations · demo",
          body: "Access requests should include the application name, business justification and manager or project approver. An authorized person must approve access; this prototype does not grant accounts or permissions.",
        },
        {
          title: "New joiner learning checklist",
          category: "Learning",
          location: "All locations · demo",
          body: "Confirm mandatory courses, due dates and project-specific learning with your manager or Learning coordinator. Course names and requirements must be replaced with approved Wipro information before production use.",
        },
        {
          title: "Where to get onboarding help",
          category: "Contacts",
          location: "Bengaluru · demo",
          body: "For this demo, route facilities, IT and learning questions through the onboarding support owner in the task tracker. No Wipro employee names, email addresses or internal contacts are included.",
        },
      ],
    });
  }

  const now = Date.now();
  const hoursAgo = (hours: number) => new Date(now - hours * 60 * 60 * 1000);
  const demoTasks = [
    {
      id: "demo-cab-registration",
      title: "Cab registration guidance (demo)",
      description: "Synthetic sample request to confirm cab registration steps for the Kodathi office. No transport is booked.",
      category: "Facilities",
      status: "PENDING_APPROVAL",
      createdAt: hoursAgo(2),
      activities: [
        {
          action: "Demo request submitted",
          details: "Synthetic sample record. Awaiting human review.",
          createdAt: hoursAgo(2),
        },
      ],
    },
    {
      id: "demo-project-tools",
      title: "Project tools access review (demo)",
      description: "Synthetic sample request to review project-tool access needs. No accounts or permissions are granted.",
      category: "IT & Access",
      status: "PENDING_APPROVAL",
      createdAt: hoursAgo(12),
      activities: [
        {
          action: "Demo request submitted",
          details: "Synthetic sample record. Awaiting human review; no access has been granted.",
          createdAt: hoursAgo(12),
        },
      ],
    },
    {
      id: "demo-learning-checklist",
      title: "Learning checklist review (demo)",
      description: "Synthetic sample request to confirm which approved onboarding courses apply before project work begins.",
      category: "Learning",
      status: "APPROVED",
      createdAt: hoursAgo(28),
      activities: [
        {
          action: "Demo request submitted",
          details: "Synthetic sample record. No external system was contacted.",
          createdAt: hoursAgo(28),
        },
        {
          action: "Demo request approved",
          details: "Sample status only; no real course assignment was made.",
          createdAt: hoursAgo(20),
        },
      ],
    },
    {
      id: "demo-office-orientation",
      title: "Office orientation information (demo)",
      description: "Synthetic sample request to verify entry and orientation details with an authorized onboarding contact.",
      category: "Facilities",
      status: "COMPLETED",
      createdAt: hoursAgo(96),
      activities: [
        {
          action: "Demo request submitted",
          details: "Synthetic sample record. No official office instructions are included.",
          createdAt: hoursAgo(96),
        },
        {
          action: "Demo request approved",
          details: "Sample workflow event only; no Wipro system was contacted.",
          createdAt: hoursAgo(80),
        },
        {
          action: "Demo request completed",
          details: "Sample workflow event only; verify office details with an authorized contact.",
          createdAt: hoursAgo(72),
        },
      ],
    },
  ];

  const [employee, manager] = await Promise.all([
    prisma.user.findFirst({ where: { username: "utkarsh", role: "user", isActive: true } }),
    prisma.user.findFirst({
      where: { role: "manager", isActive: true },
      orderBy: [{ createdAt: "asc" }, { username: "asc" }],
    }),
  ]);

  const demoConversations = [
    {
      username: "onboardiq-demo-meera",
      name: "Meera Rao (Demo)",
      hoursAgo: 10,
      messages: [
        "Hi! I’ve finished my laptop setup. Where should I submit my first timesheet?",
        "Open First timesheet in Onboarding and follow the checklist there.",
        "Found it, thank you! I’ll submit it after my orientation session.",
      ],
    },
    {
      username: "onboardiq-demo-arjun",
      name: "Arjun Desai (Demo)",
      hoursAgo: 5,
      messages: [
        "Hi! I picked up my ID card this morning. Can we review my project access next?",
        "Yes. Please add the tools you need to your access request so I can review them together.",
        "Will do. I’ll also add a short description of what I need each tool for.",
      ],
    },
  ];

  await prisma.$transaction(async (tx) => {
    for (const { activities, ...task } of demoTasks) {
      const existing = await tx.onboardingTask.findFirst({
        where: { title: task.title, description: task.description, owner: "Onboarding support" },
        orderBy: { createdAt: "asc" },
      });
      const saved = existing ?? await tx.onboardingTask.upsert({
        where: { id: task.id },
        update: {},
        create: { ...task, location: "Bengaluru · Kodathi (demo)", activities: { create: activities } },
      });

      if (!employee || !manager || task.status !== "PENDING_APPROVAL") continue;
      await tx.teamMessage.upsert({
        where: { requestId: saved.id },
        update: {},
        create: {
          id: `${task.id}-dm`,
          senderUsername: employee.username,
          senderName: "OnboardIQ agent",
          senderRole: "agent",
          recipientUsername: manager.username,
          requestId: saved.id,
          readAt: saved.status === "PENDING_APPROVAL" ? null : saved.updatedAt,
          text: `Hi ${manager.name}, please review my request for ${task.title}.`,
          createdAt: saved.createdAt,
        },
      });
    }

    if (employee && manager) {
      await tx.teamMessage.createMany({
        skipDuplicates: true,
        data: [
          {
            id: "demo-chat-welcome",
            senderUsername: manager.username,
            senderName: manager.name,
            senderRole: "manager",
            recipientUsername: employee.username,
            text: "Welcome aboard! (Demo) Send me a message here if you need help with your first-week checklist.",
            createdAt: hoursAgo(30),
          },
          {
            id: "demo-chat-employee-reply",
            senderUsername: employee.username,
            senderName: employee.name,
            senderRole: "user",
            recipientUsername: manager.username,
            text: "Thanks! (Demo) I’ll send over my cab registration and project access requests for review.",
            createdAt: hoursAgo(29),
          },
          {
            id: "demo-chat-manager-reply",
            senderUsername: manager.username,
            senderName: manager.name,
            senderRole: "manager",
            recipientUsername: employee.username,
            text: "Thanks for the heads-up. (Demo) I’ll review both requests in Approvals.",
            createdAt: hoursAgo(1),
          },
        ],
      });
    }

    if (manager) {
      for (const demo of demoConversations) {
        const contact = await tx.user.upsert({
          where: { username: demo.username },
          update: {},
          create: {
            username: demo.username,
            name: demo.name,
            role: "user",
            passwordHash: "disabled",
          },
          select: { username: true, name: true },
        });

        await tx.teamMessage.createMany({
          skipDuplicates: true,
          data: demo.messages.map((message, index) => {
            const fromManager = index === 1;
            const sender = fromManager ? manager : contact;
            return {
              id: `demo-chat-${demo.username}-${index}`,
              senderUsername: sender.username,
              senderName: sender.name,
              senderRole: fromManager ? "manager" : "user",
              recipientUsername: fromManager ? contact.username : manager.username,
              text: message,
              createdAt: hoursAgo(demo.hoursAgo - index / 6),
            };
          }),
        });
      }
    }
  }, { timeout: 30_000 });
  await seedTrackingEmployees(prisma, manager);
  if (!employee || !manager) {
    console.log("Demo requests are ready. Run db:seed-users, then rerun db:seed to add the demo chat.");
  }
}

main()
  .catch((error: unknown) => {
    console.error("Could not seed the local database:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
