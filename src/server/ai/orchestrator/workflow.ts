import type { WorkflowProgress } from "@/types";
import { runFacilitiesAgent } from "@/server/ai/agents/facilities.agent";
import { runItAccessAgent } from "@/server/ai/agents/it-access.agent";
import { runLearningAgent } from "@/server/ai/agents/learning.agent";
import { runMailAgent } from "@/server/ai/agents/mail.agent";
import { runSearchAgent } from "@/server/ai/agents/search.agent";
import { runTaskAgent } from "@/server/ai/agents/task.agent";
import { buildAgentContext, type WorkflowState } from "@/server/ai/orchestrator/state";
import type {
  AgentContext,
  AgentName,
  AgentResult,
  AgentStep,
} from "@/server/ai/schemas/agent.schema";

export type AgentRunner = (context: AgentContext) => Promise<AgentResult>;

const DEFAULT_RUNNERS: Record<AgentName, AgentRunner> = {
  SEARCH: runSearchAgent,
  IT_ACCESS: runItAccessAgent,
  LEARNING: runLearningAgent,
  FACILITIES: runFacilitiesAgent,
  TASK: runTaskAgent,
  MAIL: runMailAgent,
};

function isDependencySatisfied(state: WorkflowState, dep: AgentName): boolean {
  const status = state.executions[dep]?.status;
  return status === "COMPLETED" || status === "WAITING_FOR_APPROVAL";
}

function isRequiredDependency(step: AgentStep, dependency: AgentName): boolean {
  // Requests and manager notifications can proceed without supporting guidance.
  return step.agent !== "TASK" && (step.agent !== "MAIL" || dependency === "TASK");
}

function hasFailedDependency(state: WorkflowState, step: AgentStep): AgentName | null {
  for (const dep of step.dependsOn) {
    const status = state.executions[dep]?.status;
    if (isRequiredDependency(step, dep) && (status === "FAILED" || status === "SKIPPED")) {
      return dep;
    }
  }
  return null;
}

/**
 * Executes a DAG workflow in topological waves:
 * - Independent ready steps run concurrently via Promise.allSettled.
 * - Dependent steps receive upstream structured outputs.
 * - Failed steps isolate downstream dependents (marked SKIPPED) without blocking independent branches.
 */
export async function executeWorkflowDag(
  state: WorkflowState,
  runners: Partial<Record<AgentName, AgentRunner>> = {},
  onProgress?: (event: WorkflowProgress) => void,
): Promise<WorkflowState> {
  const activeRunners: Record<AgentName, AgentRunner> = {
    ...DEFAULT_RUNNERS,
    ...runners,
  };

  function record(execution: NonNullable<WorkflowState["executions"][AgentName]>) {
    state.executions[execution.agent] = execution;
    onProgress?.({ type: "agent", agent: execution.agent, status: execution.status });
  }

  const remaining = new Set<AgentName>(state.plan.map((step) => step.agent));

  while (remaining.size > 0) {
    // 1. Mark any steps whose prerequisite failed or was skipped as SKIPPED
    let skippedAny = false;
    for (const step of state.plan) {
      if (!remaining.has(step.agent)) continue;
      const failedDep = hasFailedDependency(state, step);
      if (failedDep) {
        record({
          agent: step.agent,
          status: "SKIPPED",
          output: `Skipped because prerequisite agent ${failedDep} did not complete.`,
        });
        remaining.delete(step.agent);
        skippedAny = true;
      }
    }
    if (skippedAny && remaining.size === 0) break;

    // 2. Collect all steps whose dependencies have succeeded
    const readySteps = state.plan.filter(
      (step) =>
        remaining.has(step.agent) &&
        step.dependsOn.every((dep) =>
          isDependencySatisfied(state, dep) ||
          (!isRequiredDependency(step, dep) && !remaining.has(dep)),
        ),
    );

    if (readySteps.length === 0) {
      // Safety guard against cyclic or unresolvable plans
      for (const agent of remaining) {
        record({
          agent,
          status: "SKIPPED",
          output: "Skipped due to unresolved workflow dependencies.",
        });
      }
      break;
    }

    // 3. Execute the ready wave in parallel
    await Promise.allSettled(
      readySteps.map(async (step) => {
        remaining.delete(step.agent);
        const startedAt = new Date().toISOString();
        record({
          agent: step.agent,
          status: "RUNNING",
          output: "Executing…",
          startedAt,
        });

        try {
          const context = buildAgentContext(state, step);
          const result = await activeRunners[step.agent](context);
          (state.agentOutputs as Record<string, unknown>)[step.agent] = result.data;
          if (result.toolCalls && result.toolCalls.length > 0) {
            state.toolCalls.push(...result.toolCalls);
          }
          record({
            agent: step.agent,
            status: result.status,
            output: result.output,
            startedAt,
            finishedAt: new Date().toISOString(),
            data: result.data as unknown as Record<string, unknown>,
            ...(result.toolCalls ? { toolCalls: result.toolCalls } : {}),
          });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Agent execution failed.";
          state.errors.push({ agent: step.agent, message });
          record({
            agent: step.agent,
            status: "FAILED",
            output: `Failed: ${message}`,
            error: message,
            startedAt,
            finishedAt: new Date().toISOString(),
          });
        }
      }),
    );
  }

  // Derive overall workflow status from actual execution records
  const records = Object.values(state.executions);
  const anyFailed = records.some((record) => record?.status === "FAILED");
  const anySucceeded = records.some(
    (record) =>
      record?.status === "COMPLETED" || record?.status === "WAITING_FOR_APPROVAL",
  );
  const anyWaiting = records.some(
    (record) => record?.status === "WAITING_FOR_APPROVAL",
  );

  if (anyFailed && !anySucceeded) {
    state.status = "FAILED";
  } else if (anyFailed) {
    state.status = "PARTIAL_FAILURE";
  } else if (anyWaiting) {
    state.status = "WAITING_FOR_APPROVAL";
  } else {
    state.status = "COMPLETED";
  }

  return state;
}
