import type {
  AgentContext,
  AgentResult,
  MailAgentOutput,
} from "@/server/ai/schemas/agent.schema";
import { buildManagerApprovalDraft } from "@/server/ai/tools/email";

/**
 * MAIL Agent: prepares a manager notification draft from TASK & domain outputs.
 * Never sends emails automatically when human approval is required.
 */
export async function runMailAgent(
  context: AgentContext,
): Promise<AgentResult<"MAIL">> {
  const task = context.upstreamOutputs.TASK;
  const itAccess = context.upstreamOutputs.IT_ACCESS;
  const learning = context.upstreamOutputs.LEARNING;
  const facilities = context.upstreamOutputs.FACILITIES;

  if (!task) {
    throw new Error("MAIL agent requires TASK agent output to reference a created request.");
  }

  const summaryLines: string[] = [];
  if (itAccess) {
    summaryLines.push(`Requested resource: ${itAccess.requestedResource}`);
    if (itAccess.prerequisites.length) {
      summaryLines.push(`Prerequisites: ${itAccess.prerequisites.join("; ")}`);
    }
  }
  if (learning) {
    summaryLines.push(`Learning guidance: ${learning.guidance}`);
  }
  if (facilities) {
    summaryLines.push(`Facilities topic: ${facilities.topic}`);
  }
  if (summaryLines.length === 0) {
    summaryLines.push(context.userMessage);
  }

  const draft = buildManagerApprovalDraft({
    workflowId: context.workflowId,
    taskId: task.taskId,
    title: task.title,
    category: task.category,
    requesterName: context.user.name,
    summary: summaryLines.join("\n"),
  });

  const data: MailAgentOutput = {
    recipientRole: "manager",
    subject: draft.subject,
    draftBody: draft.body,
    isDraft: true,
    sent: false,
    blockedReason: "Human approval required before sending manager notifications.",
  };

  return {
    agent: "MAIL",
    status: "WAITING_FOR_APPROVAL",
    output: `Prepared manager approval email draft for task ${task.taskId} (${data.subject}). Not sent until approved.`,
    data,
  };
}
