import type { SessionUser } from "@/server/auth";
import type {
  AgentContext,
  AgentExecutionRecord,
  AgentName,
  AgentOutputDataMap,
  AgentStep,
  Intent,
  ToolCallRecord,
  WorkflowCreatedTask,
  WorkflowStatus,
} from "@/server/ai/schemas/agent.schema";

export interface WorkflowError {
  agent: AgentName;
  message: string;
}

export interface WorkflowState {
  workflowId: string;
  userMessage: string;
  requestDescription?: string;
  user: SessionUser;
  intent: Intent;
  selectedAgents: AgentName[];
  plan: AgentStep[];
  agentInputs: Partial<Record<AgentName, Record<string, unknown>>>;
  agentOutputs: Partial<{ [K in AgentName]: AgentOutputDataMap[K] }>;
  executions: Partial<Record<AgentName, AgentExecutionRecord>>;
  toolCalls: ToolCallRecord[];
  createdTask: WorkflowCreatedTask | null;
  pendingTaskPromise: Promise<WorkflowCreatedTask> | null;
  errors: WorkflowError[];
  requiresApproval: boolean;
  status: WorkflowStatus;
  finalResponse: string;
  clarificationPrompt?: string;
}

export function createWorkflowState(params: {
  workflowId: string;
  userMessage: string;
  requestDescription?: string;
  user: SessionUser;
  intent: Intent;
  selectedAgents: AgentName[];
  plan: AgentStep[];
  requiresApproval: boolean;
  clarificationPrompt?: string;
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
    requestDescription: params.requestDescription,
    user: params.user,
    intent: params.intent,
    selectedAgents: params.selectedAgents,
    plan: params.plan,
    agentInputs: {},
    agentOutputs: {},
    executions,
    toolCalls: [],
    createdTask: null,
    pendingTaskPromise: null,
    errors: [],
    requiresApproval: params.requiresApproval,
    status: "COMPLETED",
    finalResponse: "",
    ...(params.clarificationPrompt ? { clarificationPrompt: params.clarificationPrompt } : {}),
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
    requestDescription: state.requestDescription,
    user: state.user,
    intent: state.intent,
    upstreamOutputs,
    createdTask: state.createdTask,
    onTaskCreated: (task) => {
      if (!state.createdTask) {
        state.createdTask = task;
      }
    },
    runOnceCreateTask: async (createFn) => {
      if (state.createdTask) {
        return { task: state.createdTask, created: false };
      }
      if (state.pendingTaskPromise) {
        const task = await state.pendingTaskPromise;
        return { task, created: false };
      }
      const promise = createFn();
      state.pendingTaskPromise = promise;
      try {
        const task = await promise;
        state.createdTask = task;
        return { task, created: true };
      } finally {
        if (state.pendingTaskPromise === promise) {
          state.pendingTaskPromise = null;
        }
      }
    },
  };
}
