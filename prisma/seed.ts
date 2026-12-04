import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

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

  if ((await prisma.onboardingTask.count()) > 0) return;

  const now = Date.now();
  const hoursAgo = (hours: number) => new Date(now - hours * 60 * 60 * 1000);
  const demoTasks = [
    {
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

  for (const task of demoTasks) {
    await prisma.onboardingTask.create({
      data: {
        title: task.title,
        description: task.description,
        category: task.category,
        status: task.status,
        location: "Bengaluru · Kodathi (demo)",
        createdAt: task.createdAt,
        activities: { create: task.activities },
      },
    });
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
