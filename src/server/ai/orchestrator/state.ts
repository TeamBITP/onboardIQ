import type { SessionUser } from "@/server/auth";
import type {
  AgentContext,
  AgentExecutionRecord,
  AgentName,
  AgentOutputDataMap,
  AgentStep,
  Intent,
  WorkflowStatus,
} from "@/server/ai/schemas/agent.schema";

export interface WorkflowError {
  agent: AgentName;
  message: string;
}

export interface WorkflowState {
  workflowId: string;
  userMessage: string;
  user: SessionUser;
  intent: Intent;
  selectedAgents: AgentName[];
  plan: AgentStep[];
  agentInputs: Partial<Record<AgentName, Record<string, unknown>>>;
  agentOutputs: Partial<{ [K in AgentName]: AgentOutputDataMap[K] }>;
  executions: Partial<Record<AgentName, AgentExecutionRecord>>;
  errors: WorkflowError[];
  requiresApproval: boolean;
  status: WorkflowStatus;
  finalResponse: string;
}

export function createWorkflowState(params: {
  workflowId: string;
  userMessage: string;
  user: SessionUser;
  intent: Intent;
  selectedAgents: AgentName[];
  plan: AgentStep[];
  requiresApproval: boolean;
}): WorkflowState {
  const executions: Partial<Record<AgentName, AgentExecutionRecord>> = {};
  for (const step of params.plan) {
    executions[step.agent] = {
      agent: step.agent,
      status: "PENDING",
      output: "Queued for execution.",
    };
  }

  return {
    workflowId: params.workflowId,
    userMessage: params.userMessage,
    user: params.user,
    intent: params.intent,
    selectedAgents: params.selectedAgents,
    plan: params.plan,
    agentInputs: {},
    agentOutputs: {},
    executions,
    errors: [],
    requiresApproval: params.requiresApproval,
    status: "COMPLETED",
    finalResponse: "",
  };
}

export function buildAgentContext(state: WorkflowState, step: AgentStep): AgentContext {
  const upstreamOutputs: Partial<{ [K in AgentName]: AgentOutputDataMap[K] }> = {};
  for (const dep of step.dependsOn) {
    const depOutput = state.agentOutputs[dep];
    if (depOutput !== undefined) {
      (upstreamOutputs as Record<string, unknown>)[dep] = depOutput;
    }
  }

  state.agentInputs[step.agent] = {
    userMessage: state.userMessage,
    intent: state.intent,
    dependencies: step.dependsOn,
    upstreamKeys: Object.keys(upstreamOutputs),
  };

  return {
    workflowId: state.workflowId,
    userMessage: state.userMessage,
    user: state.user,
    intent: state.intent,
    upstreamOutputs,
  };
}
