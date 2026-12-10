import { randomUUID } from "node:crypto";
import type { SessionUser } from "@/server/auth";
import {
  formatContactsText,
  getContactByKey,
  identifyRelevantContact,
  loadManagerContacts,
} from "@/server/ai/contacts";
import { fallbackRoute, routeRequest } from "@/server/ai/orchestrator/routing";
import { createWorkflowState, type WorkflowState } from "@/server/ai/orchestrator/state";
import {
  buildDeterministicSummary,
  buildVerifiedTaskConfirmation,
  synthesizeFinalResponse,
} from "@/server/ai/orchestrator/synthesizer";
import { executeWorkflowDag, type AgentRunner } from "@/server/ai/orchestrator/workflow";
import type {
  AgentExecutionRecord,
  AgentName,
  AgentStep,
  Intent,
  KnowledgeRecord,
  RouterContactKey,
  WorkflowStatus,
} from "@/server/ai/schemas/agent.schema";
import type { WorkflowProgress } from "@/types";

export interface OrchestratorResponse {
  needsRequestDescription?: boolean;
  requestConfirmation?: string;
  workflowId: string;
  userMessage: string;
  intent: Intent;
  agents: AgentName[];
  requiresApproval: boolean;
  summary: string;
  steps: AgentStep[];
  status: WorkflowStatus;
  executions: AgentExecutionRecord[];
  sources: KnowledgeRecord[];
  errors: { agent: AgentName; message: string }[];
}

function collectUsedSources(state: WorkflowState): KnowledgeRecord[] {
  const byId = new Map<string, KnowledgeRecord>();
  const byTitle = new Map<string, KnowledgeRecord>();
  const register = (records: readonly KnowledgeRecord[]) => {
    for (const record of records) {
      if (!byId.has(record.id)) {
        byId.set(record.id, record);
      }
      if (!byTitle.has(record.title)) {
        byTitle.set(record.title, record);
      }
    }
  };

  register(state.agentOutputs.SEARCH?.records ?? []);
  for (const call of state.toolCalls) {
    if (call.name !== "search_knowledge" || call.status !== "COMPLETED") continue;
    const rawRecords = call.result?.records;
    if (!Array.isArray(rawRecords)) continue;
    register(
      rawRecords.filter(
        (item): item is KnowledgeRecord =>
          typeof item === "object" &&
          item !== null &&
          "id" in item &&
          "title" in item &&
          typeof (item as KnowledgeRecord).id === "string" &&
          typeof (item as KnowledgeRecord).title === "string",
      ),
    );
  }

  const used: KnowledgeRecord[] = [];
  const seenIds = new Set<string>();
  const addRecords = (
    ids: readonly string[] | undefined,
    titles: readonly string[] | undefined,
  ) => {
    if (ids && ids.length > 0) {
      for (const id of ids) {
        const record = byId.get(id);
        if (record && !seenIds.has(record.id)) {
          seenIds.add(record.id);
          used.push(record);
        }
      }
      return;
    }
    if (!titles) return;
    for (const title of titles) {
      const record = byTitle.get(title);
      if (record && !seenIds.has(record.id)) {
        seenIds.add(record.id);
        used.push(record);
      }
    }
  };

  if (state.executions.IT_ACCESS?.status === "COMPLETED") {
    addRecords(
      state.agentOutputs.IT_ACCESS?.sourceRecordIds,
      state.agentOutputs.IT_ACCESS?.sourcesUsed,
    );
  }
  if (state.executions.LEARNING?.status === "COMPLETED") {
    addRecords(
      state.agentOutputs.LEARNING?.sourceRecordIds,
      state.agentOutputs.LEARNING?.sourcesUsed,
    );
  }
  if (state.executions.FACILITIES?.status === "COMPLETED") {
    addRecords(
      state.agentOutputs.FACILITIES?.sourceRecordIds,
      state.agentOutputs.FACILITIES?.sourcesUsed,
    );
  }

  const hasSelectedDomainAgent = state.selectedAgents.some(
    (agent) => agent === "IT_ACCESS" || agent === "LEARNING" || agent === "FACILITIES",
  );
  if (
    used.length === 0 &&
    !hasSelectedDomainAgent &&
    state.executions.SEARCH?.status === "COMPLETED" &&
    state.agentOutputs.SEARCH?.hasMatches
  ) {
    for (const record of state.agentOutputs.SEARCH.records) {
      if (!seenIds.has(record.id)) {
        seenIds.add(record.id);
        used.push(record);
      }
    }
  }

  return used;
}

function buildGreetingReply(prompt: string): string {
  if (/\b(thanks|thank\s+you|thx|ty)\b/i.test(prompt)) {
    return "You're welcome! Let me know if you need help with onboarding, laptops, IT access, learning, or office facilities.";
  }
  return "Hi! I'm OnboardIQ. Ask me about onboarding, laptops, IT access, learning, or Bengaluru office facilities.";
}

function isGeneralContactListRequest(prompt: string): boolean {
  const asksAllContacts =
    /\b(all\s+contacts|onboarding\s+contacts|contact\s+list|who\s+can\s+i\s+contact)\b/i.test(
      prompt,
    );
  const hasSpecificRoleOrTopic =
    /\b(onboarding\s+buddy|buddy|reporting\s+manager|manager|approves?|hr(?:\s+onboarding)?|it\s+service\s+desk|helpdesk|laptop|notebook|wifi|vpn|github|jira|access|payroll|benefits|id\s+card|badge)\b/i.test(
      prompt,
    );
  return asksAllContacts && !hasSpecificRoleOrTopic;
}

async function buildContactLookupReply(
  prompt: string,
  routerContactKey?: RouterContactKey,
): Promise<string> {
  if (routerContactKey === "all" || isGeneralContactListRequest(prompt)) {
    return formatContactsText(
      routerContactKey && routerContactKey !== "all" ? routerContactKey : undefined,
    );
  }
  const key = routerContactKey ?? identifyRelevantContact(prompt);
  if (!key) {
    return formatContactsText();
  }
  if (key === "manager") {
    const managers = await loadManagerContacts();
    if (managers.length === 0) {
      return "No active manager is currently configured for approvals.";
    }
    const formatted = managers
      .map((manager) =>
        manager.email ? `${manager.name} (${manager.email})` : manager.name ?? "Manager",
      )
      .join(", ");
    return `Your requests are approved by ${formatted}.`;
  }
  const contact = getContactByKey(key);
  const lines = [
    contact.name ? `${contact.role}: ${contact.name}` : contact.role,
    contact.email,
    ...(contact.phone ? [contact.phone] : []),
  ];
  return lines.join("\n");
}

function buildClarificationReply(prompt: string): string {
  const lower = prompt.toLowerCase();
  if (/\b(laptop|notebook|work\s+device|company\s+device)\b/.test(lower)) {
    return "Could you clarify what you need with your laptop—are you looking to request one, pick it up, complete first-time setup, or troubleshoot a connectivity or hardware issue?";
  }
  if (/\b(monitors?|keyboards?|mouse|mice|headsets?|dock(?:ing\s+station)?)\b/.test(lower)) {
    return "Local onboarding records do not include a request or provisioning procedure for monitors or other peripherals. Could you clarify what you need help with?";
  }
  return "Could you share a bit more detail on what you need help with? I can assist with onboarding topics such as IT access, laptops, learning, or office facilities.";
}

function buildOutOfScopeReply(): string {
  return "I can only help with onboarding topics such as IT access, laptops, learning, and office facilities.";
}

/**
 * Main multi-agent orchestrator entry point:
 * 1. Routes the request into relevant agents and a DAG plan.
 * 2. Short-circuits GREETING, CONTACT_LOOKUP, and OUT_OF_SCOPE in code with no Gemini calls.
 * 3. Executes independent agents in parallel and dependent agents sequentially.
 * 4. Consolidates outputs, sources, and execution records.
 */
export async function orchestrateOnboardingRequest(params: {
  prompt: string;
  requestDescription?: string;
  user: SessionUser;
  onProgress?: (event: WorkflowProgress) => void;
  customRunners?: Partial<Record<AgentName, AgentRunner>>;
}): Promise<OrchestratorResponse> {
  const workflowId = `ONB-${randomUUID().slice(0, 8).toUpperCase()}`;
  params.onProgress?.({ type: "routing" });
  const genericRequest = /^(?:(?:can|could|would) you\s+)?(?:please\s+)?(?:raise|create|submit|open|file)\s+(?:a\s+)?(?:request|ticket)(?:\s+for me)?[.?!\s]*$/i.test(params.prompt);
  const workflowPrompt = genericRequest ? "Raise an onboarding support request" : params.prompt;
  const explicitPlan = fallbackRoute(workflowPrompt);
  const plan = explicitPlan.agents.includes("TASK") ? explicitPlan : await routeRequest(workflowPrompt);
  // Managers may ask informational queries, but cannot create employee approval requests.
  const managerBlockedTaskCreation =
    params.user.role !== "user" && plan.agents.includes("TASK");
  const effectiveAgents = managerBlockedTaskCreation
    ? plan.agents.filter((agent) => agent !== "TASK" && agent !== "MAIL")
    : plan.agents;
  const effectiveSteps = managerBlockedTaskCreation
    ? plan.steps.filter((step) => step.agent !== "TASK" && step.agent !== "MAIL")
    : plan.steps;
  const effectiveRequiresApproval = managerBlockedTaskCreation ? false : plan.requiresApproval;

  const requestDescription = params.requestDescription?.trim();
  const needsRequestDescription = effectiveAgents.includes("TASK") && !requestDescription;

  if (managerBlockedTaskCreation && effectiveAgents.length === 0) {
    params.onProgress?.({ type: "plan", steps: [] });
    params.onProgress?.({ type: "summarizing" });
    return {
      workflowId,
      userMessage: params.prompt,
      intent: plan.intent,
      agents: [],
      requiresApproval: false,
      summary:
        "Manager accounts can ask informational onboarding questions, but only employee accounts can submit onboarding requests for approval.",
      steps: [],
      status: "COMPLETED",
      executions: [],
      sources: [],
      errors: [],
    };
  }

  if (
    needsRequestDescription ||
    plan.intent === "GREETING" ||
    plan.intent === "CONTACT_LOOKUP" ||
    plan.intent === "CLARIFICATION_NEEDED" ||
    plan.intent === "OUT_OF_SCOPE"
  ) {
    params.onProgress?.({ type: "plan", steps: [] });
    params.onProgress?.({ type: "summarizing" });
    const summary = needsRequestDescription
      ? "**Okay, please provide a description.**"
      : plan.intent === "GREETING"
        ? buildGreetingReply(params.prompt)
        : plan.intent === "CONTACT_LOOKUP"
          ? await buildContactLookupReply(params.prompt, plan.contactKey)
          : plan.intent === "CLARIFICATION_NEEDED"
            ? buildClarificationReply(params.prompt)
            : buildOutOfScopeReply();

    return {
      workflowId,
      ...(needsRequestDescription ? { needsRequestDescription } : {}),
      userMessage: params.prompt,
      intent: plan.intent,
      agents: [],
      requiresApproval: false,
      summary,
      steps: [],
      status: "COMPLETED",
      executions: [],
      sources: [],
      errors: [],
    };
  }

  params.onProgress?.({ type: "plan", steps: effectiveSteps });

  const state = createWorkflowState({
    workflowId,
    userMessage: workflowPrompt,
    requestDescription,
    user: params.user,
    intent: plan.intent,
    selectedAgents: effectiveAgents,
    plan: effectiveSteps,
    requiresApproval: effectiveRequiresApproval,
    clarificationPrompt: plan.clarificationPrompt,
  });

  await executeWorkflowDag(state, params.customRunners, params.onProgress);
  params.onProgress?.({ type: "summarizing" });
  try {
    state.finalResponse = await synthesizeFinalResponse(state, {
      hasMixedOutOfScope: plan.hasMixedOutOfScope,
    });
  } catch {
    try {
      state.finalResponse = await buildDeterministicSummary(
        state,
        plan.hasMixedOutOfScope,
      );
    } catch {
      state.finalResponse =
        "Your onboarding workflow completed, though I couldn't format the full summary right now.";
    }
  }

  const executions = effectiveSteps
    .map((step) => state.executions[step.agent])
    .filter((record): record is AgentExecutionRecord => Boolean(record));

  const finalSummary = managerBlockedTaskCreation
    ? `${state.finalResponse} Note: Manager accounts can ask informational questions, but only employee accounts can submit onboarding requests for approval.`
    : state.finalResponse;

  return {
    workflowId: state.workflowId,
    userMessage: params.prompt,
    intent: state.intent,
    agents: state.selectedAgents,
    requiresApproval: state.requiresApproval,
    summary: finalSummary,
    requestConfirmation: buildVerifiedTaskConfirmation(state) ?? undefined,
    steps: state.plan,
    status: state.status,
    executions,
    sources: collectUsedSources(state),
    errors: state.errors,
  };
}
