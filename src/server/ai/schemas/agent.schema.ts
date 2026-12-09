import type { SessionUser } from "@/server/auth";

export const AGENT_NAMES = [
  "SEARCH",
  "IT_ACCESS",
  "LEARNING",
  "FACILITIES",
  "TASK",
  "MAIL",
] as const;

export type AgentName = (typeof AGENT_NAMES)[number];

export const INTENTS = [
  "REQUEST_ACCESS",
  "SEARCH_GUIDANCE",
  "SUBMIT_REQUEST",
  "LEARNING_GUIDANCE",
  "FACILITIES_GUIDANCE",
  "GENERAL_ONBOARDING",
  "CONTACT_LOOKUP",
  "OUT_OF_SCOPE",
  "GREETING",
] as const;

export type Intent = (typeof INTENTS)[number];

export type AgentExecutionStatus =
  | "PENDING"
  | "RUNNING"
  | "COMPLETED"
  | "WAITING_FOR_APPROVAL"
  | "FAILED"
  | "SKIPPED";

export type WorkflowStatus =
  | "COMPLETED"
  | "WAITING_FOR_APPROVAL"
  | "PARTIAL_FAILURE"
  | "FAILED";

export interface KnowledgeRecord {
  id: string;
  title: string;
  category: string;
  location: string;
  body: string;
  isDemo: boolean;
}

export interface SearchAgentOutput {
  query: string;
  records: KnowledgeRecord[];
  groundedSummary: string;
  hasMatches: boolean;
}

export interface ItAccessAgentOutput {
  requestedResource: string;
  prerequisites: string[];
  approvalRequired: boolean;
  recommendedCategory: "IT & Access";
  guidance: string;
  sourcesUsed: string[];
}

export interface LearningAgentOutput {
  recommendedCourses: string[];
  checklist: string[];
  guidance: string;
  sourcesUsed: string[];
  isDemoOnly: boolean;
}

export interface FacilitiesAgentOutput {
  topic: string;
  guidance: string;
  requiresActionRequest: boolean;
  verifiedVsDemoNote: string;
  sourcesUsed: string[];
}

export interface TaskAgentOutput {
  taskId: string;
  title: string;
  category: string;
  status: string;
  requiresApproval: boolean;
}

export interface MailAgentOutput {
  recipientRole: "manager";
  subject: string;
  draftBody: string;
  isDraft: true;
  sent: false;
  blockedReason?: string;
}

export type AgentOutputDataMap = {
  SEARCH: SearchAgentOutput;
  IT_ACCESS: ItAccessAgentOutput;
  LEARNING: LearningAgentOutput;
  FACILITIES: FacilitiesAgentOutput;
  TASK: TaskAgentOutput;
  MAIL: MailAgentOutput;
};

export interface AgentResult<T extends AgentName = AgentName> {
  agent: T;
  status: "COMPLETED" | "WAITING_FOR_APPROVAL" | "SKIPPED";
  output: string;
  data: AgentOutputDataMap[T];
  toolCalls?: ToolCallRecord[];
}

export interface ToolCallRecord {
  name: string;
  arguments: Record<string, unknown>;
  status: "COMPLETED" | "FAILED" | "REJECTED";
  result?: Record<string, unknown>;
  error?: string;
}

export interface WorkflowCreatedTask {
  taskId: string;
  title: string;
  category: string;
  status: string;
  createdBy: string;
}

export interface AgentStep {
  agent: AgentName;
  purpose: string;
  dependsOn: AgentName[];
  input: string[];
  output: string[];
}

export interface AgentExecutionRecord {
  agent: AgentName;
  status: AgentExecutionStatus;
  output: string;
  error?: string;
  startedAt?: string;
  finishedAt?: string;
  data?: Record<string, unknown>;
  toolCalls?: ToolCallRecord[];
}

export interface AgentContext {
  workflowId: string;
  userMessage: string;
  user: SessionUser;
  intent: Intent;
  upstreamOutputs: Partial<{ [K in AgentName]: AgentOutputDataMap[K] }>;
  createdTask?: WorkflowCreatedTask | null;
  onTaskCreated?: (task: WorkflowCreatedTask) => void;
  runOnceCreateTask?: (
    createFn: () => Promise<WorkflowCreatedTask>,
  ) => Promise<{ task: WorkflowCreatedTask; created: boolean }>;
}

export function isAgentName(value: unknown): value is AgentName {
  return typeof value === "string" && (AGENT_NAMES as readonly string[]).includes(value);
}

export function isIntent(value: unknown): value is Intent {
  return typeof value === "string" && (INTENTS as readonly string[]).includes(value);
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && item.trim().length > 0);
}

export function validateSearchModelOutput(
  parsed: Record<string, unknown> | null,
): { groundedSummary: string } | null {
  if (!parsed || !isNonEmptyString(parsed.groundedSummary)) return null;
  return { groundedSummary: parsed.groundedSummary.trim() };
}

export function validateItAccessModelOutput(
  parsed: Record<string, unknown> | null,
): { requestedResource: string; prerequisites: string[]; guidance: string } | null {
  if (
    !parsed ||
    !isNonEmptyString(parsed.requestedResource) ||
    !isStringArray(parsed.prerequisites) ||
    !isNonEmptyString(parsed.guidance)
  ) {
    return null;
  }
  return {
    requestedResource: parsed.requestedResource.trim(),
    prerequisites: parsed.prerequisites.map((item) => item.trim()),
    guidance: parsed.guidance.trim(),
  };
}

export function validateLearningModelOutput(
  parsed: Record<string, unknown> | null,
): { recommendedCourses: string[]; checklist: string[]; guidance: string } | null {
  if (
    !parsed ||
    !Array.isArray(parsed.recommendedCourses) ||
    !parsed.recommendedCourses.every((item) => typeof item === "string") ||
    !isStringArray(parsed.checklist) ||
    !isNonEmptyString(parsed.guidance)
  ) {
    return null;
  }
  return {
    recommendedCourses: parsed.recommendedCourses
      .map((item) => item.trim())
      .filter(Boolean),
    checklist: parsed.checklist.map((item) => item.trim()),
    guidance: parsed.guidance.trim(),
  };
}

export function validateFacilitiesModelOutput(
  parsed: Record<string, unknown> | null,
): {
  topic: string;
  guidance: string;
  requiresActionRequest: boolean;
  verifiedVsDemoNote: string;
} | null {
  if (
    !parsed ||
    !isNonEmptyString(parsed.topic) ||
    !isNonEmptyString(parsed.guidance) ||
    typeof parsed.requiresActionRequest !== "boolean" ||
    !isNonEmptyString(parsed.verifiedVsDemoNote)
  ) {
    return null;
  }
  return {
    topic: parsed.topic.trim(),
    guidance: parsed.guidance.trim(),
    requiresActionRequest: parsed.requiresActionRequest,
    verifiedVsDemoNote: parsed.verifiedVsDemoNote.trim(),
  };
}

export function validateRouterModelOutput(
  parsed: Record<string, unknown> | null,
): { intent: Intent; agents: AgentName[]; hasMixedOutOfScope: boolean } | null {
  if (!parsed || typeof parsed.intent !== "string" || !Array.isArray(parsed.agents)) {
    return null;
  }
  const normalizedIntent = parsed.intent.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (!isIntent(normalizedIntent)) return null;

  const agents = parsed.agents.filter(isAgentName);
  const allowsEmpty =
    normalizedIntent === "OUT_OF_SCOPE" ||
    normalizedIntent === "GREETING" ||
    normalizedIntent === "CONTACT_LOOKUP";
  if (!allowsEmpty && agents.length === 0) return null;

  return {
    intent: normalizedIntent,
    agents,
    hasMixedOutOfScope: parsed.hasMixedOutOfScope === true,
  };
}

export function parseJsonObjectFromModel(raw: string): Record<string, unknown> | null {
  try {
    const cleaned = raw
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}
