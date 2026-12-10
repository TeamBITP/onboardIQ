import { formatRelevantContactText } from "@/server/ai/contacts";
import type { WorkflowState } from "@/server/ai/orchestrator/state";
import {
  collectVerificationStatuses,
  type AgentName,
  type SourceVerificationStatus,
  type WorkflowStatus,
} from "@/server/ai/schemas/agent.schema";
import { generateAgentText, type GeminiTextOptions } from "@/server/ai/tools/gemini";

export interface RetrievedTopicInfo {
  topic: "IT & access" | "learning" | "facilities" | "general onboarding";
  summary: string;
  details?: string[];
  verificationStatuses: SourceVerificationStatus[];
}

export interface SynthesisInput {
  userMessage: string;
  workflowStatus: WorkflowStatus;
  retrievedInformation: RetrievedTopicInfo[];
  unavailableTopics: string[];
  noRecordsTopics: string[];
  hasTaskCreated: boolean;
  hasMixedOutOfScope: boolean;
  clarificationPrompt: string | null;
  relevantContacts: string | null;
}

export interface SynthesizeOptions {
  hasMixedOutOfScope?: boolean;
  generateTextFn?: (options: GeminiTextOptions) => Promise<string>;
  timeoutMs?: number;
}

const TOPIC_LABELS: Record<AgentName, string> = {
  SEARCH: "onboarding search",
  IT_ACCESS: "IT & access",
  LEARNING: "learning recommendations",
  FACILITIES: "office & facilities",
  TASK: "request submission",
  MAIL: "manager notification",
};

const SYNTHESIZER_SYSTEM_PROMPT = [
  "You are the OnboardIQ response writer.",
  "Write ONE concise, natural, helpful answer to the employee's question using ONLY the supplied JSON facts.",
  "Rules:",
  "1. Never invent policies, steps, links, course names, or contact details not present in the JSON. If any item's verificationStatuses includes 'demo', clearly note it is demo placeholder information; never describe 'unknown' or 'unverified' items as verified.",
  "2. Never mention internal agent names, tool names, or technical error messages.",
  "3. If unavailableTopics is non-empty, briefly mention in plain language that those details could not be retrieved right now. If noRecordsTopics is non-empty, state that no matching information for those topics was found in the available local records (never claim the service/course does not exist).",
  "4. If hasTaskCreated is true, do NOT write a request-creation confirmation or claim anything was approved or emailed; the system appends the exact task confirmation separately.",
  "5. Return plain text only (no JSON, no markdown headings).",
].join(" ");

const RECOGNIZED_TASK_STATUSES = new Set([
  "PENDING_APPROVAL",
  "APPROVED",
  "IN_PROGRESS",
  "COMPLETED",
  "REJECTED",
]);

function getVerifiedCreatedTask(
  state: WorkflowState,
): { taskId: string; title: string; status: string } | null {
  const taskExecStatus = state.executions.TASK?.status;
  const candidate = state.createdTask
    ? state.createdTask
    : state.agentOutputs.TASK &&
        (taskExecStatus === "WAITING_FOR_APPROVAL" || taskExecStatus === "COMPLETED")
      ? state.agentOutputs.TASK
      : null;

  if (!candidate) return null;

  const taskId = typeof candidate.taskId === "string" ? candidate.taskId.trim() : "";
  const title = typeof candidate.title === "string" ? candidate.title.trim() : "";
  const status = typeof candidate.status === "string" ? candidate.status.trim() : "";

  if (!taskId || !title || !RECOGNIZED_TASK_STATUSES.has(status)) {
    return null;
  }

  return { taskId, title, status };
}

function buildVerifiedTaskConfirmation(state: WorkflowState): string | null {
  const task = getVerifiedCreatedTask(state);
  if (!task) return null;

  const statusText =
    task.status === "PENDING_APPROVAL"
      ? "pending your manager's approval"
      : `status: ${task.status}`;

  const mail = state.agentOutputs.MAIL;
  const mailSentence = mail
    ? mail.sent
      ? " A manager notification email was sent; the request still requires approval."
      : ` The manager notification email could not be sent${mail.sendError ? `: ${mail.sendError}` : "."} The request remains available for approval.`
    : "";

  return `Done. I've created request ${task.taskId} (${task.title}), ${statusText}.${mailSentence}`;
}

function collectRetrievedInformation(state: WorkflowState): RetrievedTopicInfo[] {
  const info: RetrievedTopicInfo[] = [];
  const search = state.agentOutputs.SEARCH;
  const itAccess = state.agentOutputs.IT_ACCESS;
  const learning = state.agentOutputs.LEARNING;
  const facilities = state.agentOutputs.FACILITIES;

  if (itAccess && itAccess.sourcesUsed.length > 0 && itAccess.guidance) {
    const statuses =
      itAccess.verificationStatuses ??
      (itAccess.verificationStatus
        ? [itAccess.verificationStatus]
        : collectVerificationStatuses(
            (search?.records ?? []).filter((r) => r.category === "IT & Access"),
          ));
    info.push({
      topic: "IT & access",
      summary: itAccess.guidance,
      ...(itAccess.prerequisites.length > 0 ? { details: itAccess.prerequisites } : {}),
      verificationStatuses: statuses,
    });
  }
  if (learning && learning.sourcesUsed.length > 0 && learning.guidance) {
    const statuses =
      learning.verificationStatuses ??
      (learning.verificationStatus
        ? [learning.verificationStatus]
        : learning.isDemoOnly
          ? ["demo"]
          : ["unknown"]);
    info.push({
      topic: "learning",
      summary: learning.guidance,
      ...(learning.checklist.length > 0 ? { details: learning.checklist } : {}),
      verificationStatuses: statuses,
    });
  }
  if (facilities && facilities.sourcesUsed.length > 0 && facilities.guidance) {
    const statuses =
      facilities.verificationStatuses ??
      (facilities.verificationStatus
        ? [facilities.verificationStatus]
        : collectVerificationStatuses(
            (search?.records ?? []).filter((r) => r.category === "Facilities"),
          ));
    info.push({
      topic: "facilities",
      summary: facilities.guidance,
      verificationStatuses: statuses,
    });
  }

  if (info.length === 0 && search && search.hasMatches && search.groundedSummary) {
    const statuses =
      search.verificationStatuses ??
      (search.verificationStatus
        ? [search.verificationStatus]
        : collectVerificationStatuses(search.records));
    info.push({
      topic: "general onboarding",
      summary: search.groundedSummary,
      verificationStatuses: statuses,
    });
  }

  return info;
}

function collectUnavailableTopics(state: WorkflowState): string[] {
  const unavailable: string[] = [];
  for (const [agent, exec] of Object.entries(state.executions)) {
    if (exec?.status === "FAILED") {
      const label = TOPIC_LABELS[agent as AgentName] ?? "requested information";
      unavailable.push(label);
    }
  }
  return unavailable;
}

function collectNoRecordsTopics(state: WorkflowState): string[] {
  const noRecords: string[] = [];
  const stepMap = new Map(state.plan.map((step) => [step.agent, step]));

  for (const agent of state.selectedAgents) {
    if (agent === "SEARCH" || agent === "TASK" || agent === "MAIL") continue;
    const exec = state.executions[agent];
    if (exec?.status !== "SKIPPED") continue;

    // Only treat as "no matching records" if not skipped due to a failed/skipped prerequisite
    const deps = stepMap.get(agent)?.dependsOn ?? [];
    const skippedDueToDependency = deps.some((dep) => {
      const depStatus = state.executions[dep]?.status;
      return depStatus === "FAILED" || depStatus === "SKIPPED";
    });
    if (skippedDueToDependency) continue;

    noRecords.push(TOPIC_LABELS[agent] ?? "requested information");
  }
  return noRecords;
}

/**
 * Builds a sanitized, structured synthesis payload containing only grounded
 * domain outputs, verified task state, and safe labels for failed/no-record topics.
 */
export async function buildSynthesisInput(
  state: WorkflowState,
  hasMixedOutOfScope = false,
): Promise<SynthesisInput> {
  const retrievedInformation = collectRetrievedInformation(state);
  const unavailableTopics = collectUnavailableTopics(state);
  const noRecordsTopics = collectNoRecordsTopics(state);
  const hasTaskCreated = Boolean(getVerifiedCreatedTask(state));

  const relevantContacts =
    unavailableTopics.length > 0
      ? await formatRelevantContactText(state.userMessage)
      : null;

  return {
    userMessage: state.userMessage,
    workflowStatus: state.status,
    retrievedInformation,
    unavailableTopics,
    noRecordsTopics,
    hasTaskCreated,
    hasMixedOutOfScope,
    clarificationPrompt: state.clarificationPrompt ?? null,
    relevantContacts,
  };
}

/**
 * Deterministic summary builder used both as a fast-path for simple workflows
 * and as a safe fallback if Gemini synthesis fails or returns invalid text.
 */
export async function buildDeterministicSummary(
  state: WorkflowState,
  hasMixedOutOfScope = false,
): Promise<string> {
  const taskConfirmation = buildVerifiedTaskConfirmation(state);
  const retrieved = collectRetrievedInformation(state);
  const unavailable = collectUnavailableTopics(state);
  const noRecords = collectNoRecordsTopics(state);
  const clarificationPrompt = state.clarificationPrompt;

  // If a task was created without separate learning/multi-domain info to include,
  // return the verified task confirmation directly.
  const hasNonTaskDomainGuidance = retrieved.some(
    (item) => item.topic === "learning" || (item.topic === "facilities" && state.agentOutputs.IT_ACCESS),
  );

  if (
    taskConfirmation &&
    !hasNonTaskDomainGuidance &&
    unavailable.length === 0 &&
    noRecords.length === 0 &&
    !clarificationPrompt
  ) {
    const parts = [taskConfirmation];
    if (hasMixedOutOfScope) {
      parts.push("The non-onboarding part of your message is outside what I can help with.");
    }
    return parts.join(" ");
  }

  if (retrieved.length === 0 && !taskConfirmation) {
    const contactText = await formatRelevantContactText(state.userMessage);
    const unavailableText =
      unavailable.length > 0
        ? `I couldn't retrieve ${unavailable.join(" or ")} right now.`
        : "I couldn't find matching details for that in the available local records.";

    const extraParts: string[] = [];
    if (clarificationPrompt) extraParts.push(clarificationPrompt);
    if (hasMixedOutOfScope) {
      extraParts.push("The non-onboarding part of your message is outside what I can help with.");
    }
    const suffix = extraParts.length > 0 ? ` ${extraParts.join(" ")}` : "";

    if (!contactText) {
      return unavailable.length > 0
        ? `${unavailableText} Please try again later.${suffix}`
        : `${unavailableText}${suffix}`;
    }

    const message =
      unavailable.length > 0
        ? `${unavailableText} Please try again or reach out to the relevant contact below:${suffix}`
        : `${unavailableText}${suffix}`;

    return [message, "", contactText].join("\n");
  }

  const parts: string[] = [];
  const includedItems: RetrievedTopicInfo[] = [];

  for (const item of retrieved) {
    // When a task was created for IT_ACCESS/FACILITIES, omit redundant guidance for that same domain
    if (
      taskConfirmation &&
      ((item.topic === "IT & access" && state.agentOutputs.IT_ACCESS) ||
        (item.topic === "facilities" && state.agentOutputs.FACILITIES && !state.agentOutputs.IT_ACCESS))
    ) {
      continue;
    }
    includedItems.push(item);
    parts.push(item.summary);
  }

  const allIncludedStatuses = new Set(
    includedItems.flatMap((item) => item.verificationStatuses),
  );
  if (
    allIncludedStatuses.has("demo") &&
    !parts.some((p) => /\bdemo\b/i.test(p))
  ) {
    parts.push("Note: This guidance is based on demo placeholder records, not official company policy.");
  }
  if (
    allIncludedStatuses.has("unknown") &&
    !parts.some((p) => /\bverification status is unknown|not officially verified\b/i.test(p))
  ) {
    parts.push("Note: Some source records have an unknown verification status and should not be treated as officially verified.");
  }

  if (taskConfirmation) {
    parts.push(taskConfirmation);
  }

  if (unavailable.length > 0) {
    parts.push(
      `I couldn't retrieve ${unavailable.join(" or ")} right now.`,
    );
  }

  if (noRecords.length > 0) {
    parts.push(
      `No matching information for ${noRecords.join(" or ")} was found in the available local records.`,
    );
  }

  if (clarificationPrompt) {
    parts.push(clarificationPrompt);
  }

  if (hasMixedOutOfScope) {
    parts.push("The non-onboarding part of your message is outside what I can help with.");
  }

  return parts.join(" ");
}

function isValidSynthesizedInfo(
  text: string,
  hasTaskCreated: boolean,
  hasNonVerifiedSources = false,
): boolean {
  const clean = text.trim();
  if (!clean) return false;

  // Reject hallucinated approvals, provisioning, or sent emails
  if (
    /\b(has been approved|already approved|access(?: has been)? granted|laptop(?: has been)? (?:issued|assigned)|email(?: was| has been)? sent)\b/i.test(
      clean,
    )
  ) {
    return false;
  }

  // Reject claiming demo/unknown/unverified sources are official or verified
  if (
    hasNonVerifiedSources &&
    /\b(officially verified|verified official|is official company policy)\b/i.test(clean)
  ) {
    return false;
  }

  // Reject leaked internal agent names or raw error markers
  if (
    /\b(IT_ACCESS|SEARCH|LEARNING|FACILITIES|TASK|MAIL|Model request timed out|PrismaClient)\b/.test(
      clean,
    )
  ) {
    return false;
  }

  // Reject unverified or duplicated task-creation claims
  if (!hasTaskCreated && /\b(created request|I've created request)\b/i.test(clean)) {
    return false;
  }
  if (
    hasTaskCreated &&
    /\b(created request|I've created request|pending your manager's approval)\b/i.test(clean)
  ) {
    return false;
  }

  return true;
}

/**
 * Produces the final user-facing response from WorkflowState.
 * Uses deterministic fast-paths for simple/task-only workflows and falls back
 * to `buildDeterministicSummary` if Gemini synthesis fails or violates safety checks.
 */
export async function synthesizeFinalResponse(
  state: WorkflowState,
  options: SynthesizeOptions = {},
): Promise<string> {
  const hasMixedOutOfScope = options.hasMixedOutOfScope ?? false;
  const input = await buildSynthesisInput(state, hasMixedOutOfScope);
  const taskConfirmation = buildVerifiedTaskConfirmation(state);

  // Determine whether Gemini synthesis is genuinely needed:
  // - Multiple informational topics, OR
  // - Task created alongside extra informational guidance (e.g. LEARNING), OR
  // - Partial failure alongside available info/task.
  const hasExtraInfoWithTask =
    Boolean(taskConfirmation) &&
    input.retrievedInformation.some(
      (item) =>
        item.topic === "learning" ||
        (item.topic === "facilities" && Boolean(state.agentOutputs.IT_ACCESS)),
    );

  const needsSynthesis =
    input.retrievedInformation.length > 1 ||
    hasExtraInfoWithTask ||
    ((input.unavailableTopics.length > 0 || input.noRecordsTopics.length > 0) &&
      (input.retrievedInformation.length > 0 || Boolean(taskConfirmation)));

  if (!needsSynthesis) {
    return buildDeterministicSummary(state, hasMixedOutOfScope);
  }

  // Exclude redundant task-driving guidance when TASK already created the request
  const synthesisPayload: SynthesisInput = taskConfirmation
    ? {
        ...input,
        retrievedInformation: input.retrievedInformation.filter(
          (item) =>
            !(item.topic === "IT & access" && state.agentOutputs.IT_ACCESS) &&
            !(
              item.topic === "facilities" &&
              state.agentOutputs.FACILITIES &&
              !state.agentOutputs.IT_ACCESS
            ),
        ),
      }
    : input;

  try {
    const callModel = options.generateTextFn ?? generateAgentText;
    const synthesizedInfo = await callModel({
      systemInstruction: SYNTHESIZER_SYSTEM_PROMPT,
      input: JSON.stringify(synthesisPayload),
      temperature: 0.1,
      maxOutputTokens: 400,
      retries: 0,
      timeoutMs: options.timeoutMs ?? 10_000,
    });

    const hasNonVerifiedSources = synthesisPayload.retrievedInformation.length > 0;
    if (!isValidSynthesizedInfo(synthesizedInfo, input.hasTaskCreated, hasNonVerifiedSources)) {
      return buildDeterministicSummary(state, hasMixedOutOfScope);
    }

    const parts = [synthesizedInfo.trim()];
    const allSynthesizedStatuses = new Set(
      synthesisPayload.retrievedInformation.flatMap((item) => item.verificationStatuses),
    );
    if (allSynthesizedStatuses.has("demo") && !/\bdemo\b/i.test(synthesizedInfo)) {
      parts.push("Note: This guidance is based on demo placeholder records, not official company policy.");
    }
    if (
      allSynthesizedStatuses.has("unknown") &&
      !/\bverification status is unknown|not officially verified\b/i.test(synthesizedInfo)
    ) {
      parts.push("Note: Some source records have an unknown verification status and should not be treated as officially verified.");
    }
    if (taskConfirmation) {
      parts.push(taskConfirmation);
    }
    if (
      state.clarificationPrompt &&
      !synthesizedInfo.toLowerCase().includes("clarify what you need")
    ) {
      parts.push(state.clarificationPrompt);
    }
    if (hasMixedOutOfScope && !/outside what i can help with/i.test(synthesizedInfo)) {
      parts.push("The non-onboarding part of your message is outside what I can help with.");
    }

    return parts.join(" ");
  } catch {
    return buildDeterministicSummary(state, hasMixedOutOfScope);
  }
}
