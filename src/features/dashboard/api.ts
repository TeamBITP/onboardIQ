import { DEMO_LOCATION } from "@/lib/constants";
import type { Activity, KnowledgeItem, OrchestrationResult, Task } from "@/types";

export class UnauthorizedError extends Error {
  constructor() {
    super("Your session expired. Sign in again.");
    this.name = "UnauthorizedError";
  }
}

export interface DashboardData {
  tasks: Task[];
  knowledge: KnowledgeItem[];
  activity: Activity[];
}

export interface CreateRequestPayload {
  title: string;
  description: string;
  category: string;
  location?: string;
}

export interface CreateRequestResponse {
  error?: string;
  emailNotification?: { sent: boolean; error?: string };
}

/** Fetches tasks, knowledge items, and recent activity in parallel. */
export async function fetchDashboardData(): Promise<DashboardData> {
  const [taskResponse, knowledgeResponse, activityResponse] = await Promise.all([
    fetch("/api/tasks"),
    fetch("/api/knowledge"),
    fetch("/api/activity"),
  ]);

  if ([taskResponse, knowledgeResponse, activityResponse].some((response) => response.status === 401)) {
    throw new UnauthorizedError();
  }
  if (!taskResponse.ok || !knowledgeResponse.ok || !activityResponse.ok) {
    throw new Error("Could not load your local onboarding data.");
  }

  const [tasks, knowledge, activity] = (await Promise.all([
    taskResponse.json(),
    knowledgeResponse.json(),
    activityResponse.json(),
  ])) as [Task[], KnowledgeItem[], Activity[]];

  return { tasks, knowledge, activity };
}

/** Submits a new onboarding request to the local API. */
export async function submitTaskRequest(payload: CreateRequestPayload): Promise<CreateRequestResponse> {
  const response = await fetch("/api/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: payload.title,
      description: payload.description,
      category: payload.category,
      location: payload.location ?? DEMO_LOCATION,
    }),
  });

  const data = (await response.json()) as CreateRequestResponse;
  if (!response.ok) {
    throw new Error(data.error ?? "Could not submit the request.");
  }
  return data;
}

/** Updates an existing task's workflow status. */
export async function updateTaskStatus(taskId: string, status: string): Promise<void> {
  const response = await fetch(`/api/tasks/${taskId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });

  const data = (await response.json()) as { error?: string };
  if (!response.ok) {
    throw new Error(data.error ?? "Could not update the request.");
  }
}

/** Sends a user prompt to the multi-agent onboarding orchestrator endpoint. */
export async function sendOrchestratePrompt(prompt: string): Promise<OrchestrationResult> {
  const response = await fetch("/api/orchestrate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
  });

  const data = (await response.json()) as OrchestrationResult | { error?: string };
  if (!response.ok || !("workflowId" in data)) {
    throw new Error(
      "error" in data
        ? (data.error ?? "The assistant could not start the workflow.")
        : "The assistant could not start the workflow.",
    );
  }
  return data;
}
