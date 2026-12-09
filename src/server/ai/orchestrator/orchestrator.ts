import type { WorkflowProgress } from "@/types";
import { randomUUID } from "node:crypto";
import type { SessionUser } from "@/server/auth";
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

function buildFinalSummary(state: WorkflowState): string {
  const parts: string[] = [];
  const search = state.agentOutputs.SEARCH;
  const itAccess = state.agentOutputs.IT_ACCESS;
  const learning = state.agentOutputs.LEARNING;
  const facilities = state.agentOutputs.FACILITIES;
  const task = state.agentOutputs.TASK;
  const mail = state.agentOutputs.MAIL;

  if (itAccess) {
    parts.push(`IT Access: ${itAccess.guidance}`);
  }
  if (learning) {
    parts.push(`Learning: ${learning.guidance}`);
  }
  if (facilities) {
    parts.push(`Facilities: ${facilities.guidance}`);
  }
  if (search && !itAccess && !learning && !facilities) {
    parts.push(search.groundedSummary);
  } else if (search && !search.hasMatches && (itAccess || learning || facilities)) {
    parts.push("Knowledge Search: No direct keyword matches were found in general search; domain-specific records were consulted.");
  }

  if (task) {
    parts.push(
      `Request Created: ${task.taskId} (${task.category}, status: ${task.status}).`,
    );
  }

  if (mail) {
    parts.push(
      mail.sent
        ? "Manager notification email sent."
        : `Manager notification draft prepared (not sent; ${mail.blockedReason ?? "awaiting approval"}).`,
    );
  }

  const failedAgents = Object.values(state.executions)
    .filter((exec): exec is AgentExecutionRecord => exec?.status === "FAILED")
    .map((exec) => `${exec.agent}${exec.error ? ` (${exec.error})` : ""}`);

  if (failedAgents.length > 0) {
    parts.push(`Failed agent(s): ${failedAgents.join(", ")}.`);
  }

  const skippedAgents = Object.values(state.executions)
    .filter((exec): exec is AgentExecutionRecord => exec?.status === "SKIPPED")
    .map((exec) => exec.agent);

  if (skippedAgents.length > 0) {
    parts.push(`Skipped agent(s): ${skippedAgents.join(", ")}.`);
  }

  if (parts.length === 0) {
    return "The onboarding workflow could not produce a result. Please try again or contact your onboarding coordinator.";
  }

  return parts.join(" ");
}

/**
 * Main multi-agent orchestrator entry point:
 * 1. Routes the request into relevant agents and a DAG plan.
 * 2. Executes independent agents in parallel and dependent agents sequentially.
 * 3. Consolidates outputs, sources, and execution records.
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
  state.finalResponse = buildFinalSummary(state);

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
