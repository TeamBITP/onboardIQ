import type {
  AgentContext,
  AgentResult,
  MailAgentOutput,
} from "@/server/ai/schemas/agent.schema";
import {
  buildManagerApprovalDraft,
  sendManagerApprovalDraft,
} from "@/server/ai/tools/email";

/**
 * MAIL Agent: prepares and sends a manager notification from TASK & domain outputs.
 * The email notifies the manager that the request is awaiting their approval;
 * it does not approve the request or provision anything.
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

  const emailResult = await sendManagerApprovalDraft({
    subject: draft.subject,
    body: draft.body,
  });

  const data: MailAgentOutput = {
    recipientRole: "manager",
    subject: draft.subject,
    draftBody: draft.body,
    isDraft: true,
    sent: emailResult.sent,
    ...(emailResult.sent ? {} : { sendError: emailResult.error }),
  };

  return {
    agent: "MAIL",
    status: "COMPLETED",
    output: emailResult.sent
      ? `Sent manager approval email for task ${task.taskId} (${data.subject}).`
      : `Prepared manager approval email draft for task ${task.taskId}, but it could not be sent: ${emailResult.error}`,
    data,
  };
}
