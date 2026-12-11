import type { WorkflowProgress, WorkflowStreamEvent } from "@/types";
import { DEMO_LOCATION } from "@/lib/constants";
import type { Activity, AssistantMessagesResponse, KnowledgeItem, OrchestrationResult, RequestPage, Task } from "@/types";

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
export async function fetchDashboardData(signal?: AbortSignal): Promise<DashboardData> {
  const [taskResponse, knowledgeResponse, activityResponse] = await Promise.all([
    fetch("/api/tasks", { signal }),
    fetch("/api/knowledge", { signal }),
    fetch("/api/activity", { signal }),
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

export async function fetchRequestPage(url: string, signal: AbortSignal): Promise<RequestPage> {
  const response = await fetch(url, { signal, cache: "no-store" });
  if (response.status === 401) throw new UnauthorizedError();
  if (!response.ok) throw new Error("Could not load requests.");
  return response.json() as Promise<RequestPage>;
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

  if (!response.ok) {
    const data = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(data?.error ?? "Could not update the request.");
  }
}

export async function fetchAssistantMessages(before?: string, signal?: AbortSignal): Promise<AssistantMessagesResponse> {
  const params = new URLSearchParams({ limit: "10" });
  if (before) params.set("before", before);
  const response = await fetch(`/api/assistant/messages?${params.toString()}`, { signal, cache: "no-store" });
  if (response.status === 401) throw new UnauthorizedError();
  const data = await response.json().catch(() => null) as AssistantMessagesResponse & { error?: string } | null;
  if (!response.ok) throw new Error(data?.error ?? "Could not load assistant messages.");
  return data as AssistantMessagesResponse;
}

export async function cancelAssistantPrompt(clientMessageId: string): Promise<{ summary: string }> {
  const response = await fetch("/api/orchestrate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: "cancel", cancel: true, clientMessageId }),
  });
  const data = await response.json().catch(() => null) as { summary?: string; error?: string } | null;
  if (response.status === 401) throw new UnauthorizedError();
  if (!response.ok) throw new Error(data?.error ?? "Could not cancel the request.");
  return { summary: data?.summary ?? "Okay. I've canceled the request." };
}

/** Sends a user prompt to the multi-agent onboarding orchestrator endpoint. */
export async function sendOrchestratePrompt(
  prompt: string,
  onProgress: (event: WorkflowProgress) => void,
  requestDescription?: string,
  clientMessageId?: string,
): Promise<OrchestrationResult> {
  const response = await fetch("/api/orchestrate", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
    body: JSON.stringify({ prompt, requestDescription, clientMessageId }),
  });

  if (!response.ok || !response.headers.get("content-type")?.includes("application/x-ndjson")) {
    const data = await response.json().catch(() => null);
    if (response.ok && data?.workflowId) return data as OrchestrationResult;
    throw new Error(data?.error ?? "The assistant could not start the workflow.");
  }
  if (!response.body) throw new Error("The assistant response was empty.");

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffered = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffered += value;
      const lines = buffered.split("\n");
      buffered = lines.pop() ?? "";
      for (const line of lines) {
        if (!line) continue;
        const event = JSON.parse(line) as WorkflowStreamEvent;
        if (event.type === "error") throw new Error(event.error);
        if (event.type === "result") return event.result;
        onProgress(event);
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  throw new Error("The workflow connection ended before the reply arrived.");
}
