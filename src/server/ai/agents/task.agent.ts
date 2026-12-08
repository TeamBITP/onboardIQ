import type {
  AgentContext,
  AgentResult,
  TaskAgentOutput,
} from "@/server/ai/schemas/agent.schema";
import { createOnboardingTask } from "@/server/ai/tools/task-manager";

function capitalizeFirst(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function normalizeResourceName(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[.!?]+$/, "")
    .replace(/\s+(?:access\s+request|request|access)$/i, "")
    .trim();
  return cleaned || "Application";
}

function extractLearningPhrase(
  userMessage: string,
  recommendedCourses: string[],
): string {
  const match = userMessage.match(
    /\b([a-z0-9+-]+\s+(?:training|courses?|learning|checklist))\b/i,
  );
  if (match?.[1]) {
    return match[1].trim().toLowerCase();
  }
  if (recommendedCourses.length > 0 && recommendedCourses[0].trim()) {
    return recommendedCourses[0].trim();
  }
  return "learning";
}

/**
 * Derives a concise, human-readable request title from structured agent outputs
 * rather than storing raw conversational prompts.
 */
export function buildHumanReadableTitle(context: AgentContext): string {
  const itAccess = context.upstreamOutputs.IT_ACCESS;
  const facilities = context.upstreamOutputs.FACILITIES;
  const learning = context.upstreamOutputs.LEARNING;

  let title: string;

  if (itAccess && learning) {
    const resource = normalizeResourceName(itAccess.requestedResource);
    const learningTopic = extractLearningPhrase(
      context.userMessage,
      learning.recommendedCourses,
    );
    title = `${resource} access and ${learningTopic} request`;
  } else if (itAccess) {
    const resource = normalizeResourceName(itAccess.requestedResource);
    title = `${resource} access request`;
  } else if (facilities) {
    const topic = facilities.topic
      .trim()
      .replace(/[.!?]+$/, "")
      .replace(/\s+(?:guidance|request)$/i, "")
      .trim();
    title = `${capitalizeFirst(topic || "Facilities")} request`;
  } else if (learning) {
    const learningTopic = extractLearningPhrase(
      context.userMessage,
      learning.recommendedCourses,
    );
    title = `${capitalizeFirst(learningTopic)} request`;
  } else {
    let cleaned = context.userMessage.trim().replace(/[.!?]+$/, "");
    for (let i = 0; i < 2; i += 1) {
      cleaned = cleaned
        .replace(
          /^(?:please\s+|can\s+you\s+|could\s+you\s+|i\s+need\s+|i\s+want(?:\s+to)?\s+|submit\s+|create\s+|open\s+|request\s+)(?:a\s+|an\s+|the\s+)?/i,
          "",
        )
        .trim();
    }
    if (!cleaned) {
      title = "Onboarding support request";
    } else if (/\brequest$/i.test(cleaned)) {
      title = capitalizeFirst(cleaned);
    } else {
      title = `${capitalizeFirst(cleaned)} request`;
    }
  }

  return title.slice(0, 120);
}

/**
 * TASK Agent: creates a local PENDING_APPROVAL OnboardingTask using upstream agent outputs.
 */
export async function runTaskAgent(
  context: AgentContext,
): Promise<AgentResult<"TASK">> {
  const itAccess = context.upstreamOutputs.IT_ACCESS;
  const facilities = context.upstreamOutputs.FACILITIES;
  const learning = context.upstreamOutputs.LEARNING;

  const category: "Facilities" | "IT & Access" | "Learning" | "Other" = itAccess
    ? "IT & Access"
    : facilities
      ? "Facilities"
      : learning
        ? "Learning"
        : "Other";

  const title = buildHumanReadableTitle(context);

  const descriptionParts = [context.userMessage];
  if (itAccess?.prerequisites.length) {
    descriptionParts.push(`Prerequisites: ${itAccess.prerequisites.join("; ")}`);
  }
  if (learning?.checklist.length) {
    descriptionParts.push(`Learning checklist: ${learning.checklist.join("; ")}`);
  }
  if (facilities?.guidance) {
    descriptionParts.push(`Facilities notes: ${facilities.guidance}`);
  }

  const task = await createOnboardingTask({
    title,
    description: descriptionParts.join("\n\n"),
    category,
    workflowId: context.workflowId,
    username: context.user.username,
  });

  const data: TaskAgentOutput = {
    taskId: task.id,
    title: task.title,
    category: task.category,
    status: task.status,
    requiresApproval: true,
  };

  return {
    agent: "TASK",
    status: "WAITING_FOR_APPROVAL",
    output: `Created local request ${task.id} (${task.category}) with status ${task.status}. Human approval is required.`,
    data,
  };
}
