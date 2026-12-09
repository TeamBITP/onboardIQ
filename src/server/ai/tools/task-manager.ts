import { randomUUID } from "node:crypto";
import { prisma } from "@/server/db";

export interface CreateOnboardingTaskInput {
  title: string;
  description: string;
  category: "Facilities" | "IT & Access" | "Learning" | "Other";
  location?: string;
  workflowId?: string;
  username: string;
}

/**
 * Records the request, activity, and manager DM in one transaction.
 */
export async function createOnboardingTask(input: CreateOnboardingTaskInput) {
  const cleanTitle = input.title.trim().slice(0, 120) || "Onboarding support request";
  const cleanDescription =
    input.description.trim().slice(0, 1000) || "Requested via OnboardIQ.";
  const location = (input.location?.trim() || "Bengaluru · Kodathi (demo)").slice(0, 100);

  return prisma.$transaction(async (tx) => {
    const task = await tx.onboardingTask.create({
      data: {
        title: cleanTitle,
        description: cleanDescription,
        category: input.category,
        owner: input.username,
        location,
        status: "PENDING_APPROVAL",
        activities: {
          create: {
            action: input.workflowId
              ? "Orchestrated request created"
              : "Request submitted",
            details: input.workflowId
              ? `Workflow ${input.workflowId} created by ${input.username}. Awaiting human approval; no external system was contacted.`
              : "Awaiting review by an authorized human. No external system was contacted.",
          },
        },
      },
    });
    const manager = await tx.user.findFirst({
      where: { role: "manager", isActive: true },
      orderBy: [{ createdAt: "asc" }, { username: "asc" }],
    });
    if (manager) {
      await tx.teamMessage.create({
        data: {
          id: randomUUID(),
          senderUsername: input.username,
          senderName: "OnboardIQ agent",
          senderRole: "agent",
          recipientUsername: manager.username,
          requestId: task.id,
          text: `Hi ${manager.name}, please review and approve my request for ${task.title}.`,
        },
      });
    }
    return task;
  });
}
