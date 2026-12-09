import { randomUUID } from "node:crypto";
import type { SessionUser } from "@/server/auth";
import {
  formatContactsText,
  getContactByKey,
  loadManagerContacts,
  pickPrimaryContact,
} from "@/server/ai/contacts";
import { routeRequest } from "@/server/ai/orchestrator/routing";
import { createWorkflowState, type WorkflowState } from "@/server/ai/orchestrator/state";
import { executeWorkflowDag, type AgentRunner } from "@/server/ai/orchestrator/workflow";
import type {
  AgentExecutionRecord,
  AgentName,
  AgentStep,
  Intent,
  KnowledgeRecord,
  WorkflowStatus,
} from "@/server/ai/schemas/agent.schema";
import type { WorkflowProgress } from "@/types";

export interface OrchestratorResponse {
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

function buildGreetingReply(prompt: string): string {
  if (/\b(thanks|thank\s+you|thx|ty)\b/i.test(prompt)) {
    return "You're welcome! Let me know if you need help with onboarding, laptops, IT access, learning, or office facilities.";
  }
  return "Hi! I'm OnboardIQ. Ask me about onboarding, laptops, IT access, learning, or Bengaluru office facilities.";
}

function hasSpecificContactRole(prompt: string): boolean {
  return /\b(onboarding\s+buddy|buddy|reporting\s+manager|manager|approves?|hr\s+onboarding|hr|it\s+service\s+desk|helpdesk)\b/i.test(
    prompt,
  );
}

async function buildContactLookupReply(prompt: string): Promise<string> {
  const key = pickPrimaryContact(prompt);
  if (!hasSpecificContactRole(prompt)) {
    return formatContactsText(key);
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
  const details = contact.name
    ? `${contact.name} (${contact.email}${contact.phone ? `, ${contact.phone}` : ""})`
    : `${contact.email}${contact.phone ? `, ${contact.phone}` : ""}`;
  return `Your demo ${contact.role.toLowerCase()} is ${details}.`;
}

async function buildOutOfScopeReply(prompt: string): Promise<string> {
  const primary = pickPrimaryContact(prompt);
  return [
    "I can only help with onboarding topics such as IT access, laptops, learning, and office facilities.",
    "",
    await formatContactsText(primary),
  ].join("\n");
}

function buildHowToProceedLine(state: WorkflowState): string | null {
  if (state.agentOutputs.TASK) return null;
  if (/\b(damaged|lost|delayed|not\s+assigned|not\s+connecting)\b/i.test(state.userMessage)) {
    return null;
  }

  const itAccess = state.agentOutputs.IT_ACCESS;
  const facilities = state.agentOutputs.FACILITIES;
  const learning = state.agentOutputs.LEARNING;

  if (itAccess && itAccess.sourcesUsed.length > 0 && itAccess.guidance) {
    const resource = /^laptop$/i.test(itAccess.requestedResource.trim())
      ? "my laptop"
      : itAccess.requestedResource.trim();
    return `To start a request, say "Raise a request for ${resource}" or use the Create a request button.`;
  }

  if (facilities && facilities.sourcesUsed.length > 0 && facilities.guidance) {
    return `To start a request, say "Raise a request for ${facilities.topic}" or use the Create a request button.`;
  }

  if (learning && learning.sourcesUsed.length > 0 && learning.guidance) {
    return 'To start a request, say "Raise a request for learning support" or use the Create a request button.';
  }

  return null;
}

async function buildFinalSummary(
  state: WorkflowState,
  hasMixedOutOfScope = false,
): Promise<string> {
  const task = state.agentOutputs.TASK;
  if (task) {
    const parts = [
      `Done. I've created request ${task.taskId} (${task.title}), pending your manager's approval. A notification draft is ready and will not be sent until approved.`,
    ];
    if (hasMixedOutOfScope) {
      parts.push("The non-onboarding part of your message is outside what I can help with.");
    }
    return parts.join(" ");
  }

  const parts: string[] = [];
  const search = state.agentOutputs.SEARCH;
  const itAccess = state.agentOutputs.IT_ACCESS;
  const learning = state.agentOutputs.LEARNING;
  const facilities = state.agentOutputs.FACILITIES;

  const hasDomainAnswer = Boolean(
    (itAccess && itAccess.sourcesUsed.length > 0 && itAccess.guidance) ||
      (learning && learning.sourcesUsed.length > 0 && learning.guidance) ||
      (facilities && facilities.sourcesUsed.length > 0 && facilities.guidance),
  );

  // Safety net: if SEARCH found no matches and no domain agent had matching records
  if (!hasDomainAnswer && (!search || !search.hasMatches)) {
    return [
      "I don't have details on that yet.",
      "",
      await formatContactsText(pickPrimaryContact(state.userMessage)),
    ].join("\n");
  }

  if (itAccess && itAccess.sourcesUsed.length > 0 && itAccess.guidance) {
    parts.push(`IT Access: ${itAccess.guidance}`);
  }
  if (learning && learning.sourcesUsed.length > 0 && learning.guidance) {
    parts.push(`Learning: ${learning.guidance}`);
  }
  if (facilities && facilities.sourcesUsed.length > 0 && facilities.guidance) {
    parts.push(`Facilities: ${facilities.guidance}`);
  }
  if (search && search.hasMatches && !hasDomainAnswer) {
    parts.push(search.groundedSummary);
  }

  const failedAgents = Object.values(state.executions)
    .filter((exec): exec is AgentExecutionRecord => exec?.status === "FAILED")
    .map((exec) => `${exec.agent}${exec.error ? ` (${exec.error})` : ""}`);

  if (failedAgents.length > 0) {
    parts.push(`Failed agent(s): ${failedAgents.join(", ")}.`);
  }

  const skippedDomainAgents = Object.values(state.executions)
    .filter(
      (exec): exec is AgentExecutionRecord =>
        exec?.status === "SKIPPED" &&
        !exec.output.includes("No matching") &&
        !exec.output.includes("skipped."),
    )
    .map((exec) => exec.agent);

  if (skippedDomainAgents.length > 0) {
    parts.push(`Skipped agent(s): ${skippedDomainAgents.join(", ")}.`);
  }

  const proceedLine = buildHowToProceedLine(state);
  if (proceedLine) {
    parts.push(proceedLine);
  }

  if (hasMixedOutOfScope) {
    parts.push("The non-onboarding part of your message is outside what I can help with.");
  }

  if (parts.length === 0) {
    return [
      "I don't have details on that yet.",
      "",
      await formatContactsText(pickPrimaryContact(state.userMessage)),
    ].join("\n");
  }

  return parts.join(" ");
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
  user: SessionUser;
  onProgress?: (event: WorkflowProgress) => void;
  customRunners?: Partial<Record<AgentName, AgentRunner>>;
}): Promise<OrchestratorResponse> {
  const workflowId = `ONB-${randomUUID().slice(0, 8).toUpperCase()}`;
  params.onProgress?.({ type: "routing" });
  const plan = await routeRequest(params.prompt);

  if (
    plan.intent === "GREETING" ||
    plan.intent === "CONTACT_LOOKUP" ||
    plan.intent === "OUT_OF_SCOPE"
  ) {
    params.onProgress?.({ type: "plan", steps: [] });
    params.onProgress?.({ type: "summarizing" });
    const summary =
      plan.intent === "GREETING"
        ? buildGreetingReply(params.prompt)
        : plan.intent === "CONTACT_LOOKUP"
          ? await buildContactLookupReply(params.prompt)
          : await buildOutOfScopeReply(params.prompt);

    return {
      workflowId,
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

  params.onProgress?.({ type: "plan", steps: plan.steps });

  const state = createWorkflowState({
    workflowId,
    userMessage: params.prompt,
    user: params.user,
    intent: plan.intent,
    selectedAgents: plan.agents,
    plan: plan.steps,
    requiresApproval: plan.requiresApproval,
  });

  await executeWorkflowDag(state, params.customRunners, params.onProgress);
  params.onProgress?.({ type: "summarizing" });
  state.finalResponse = await buildFinalSummary(state, plan.hasMixedOutOfScope);

  const executions = plan.steps
    .map((step) => state.executions[step.agent])
    .filter((record): record is AgentExecutionRecord => Boolean(record));

  return {
    workflowId: state.workflowId,
    userMessage: state.userMessage,
    intent: state.intent,
    agents: state.selectedAgents,
    requiresApproval: state.requiresApproval,
    summary: state.finalResponse,
    steps: state.plan,
    status: state.status,
    executions,
    sources: state.agentOutputs.SEARCH?.records ?? [],
    errors: state.errors,
  };
}
