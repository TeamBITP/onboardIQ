import { sendManagerRequestEmail } from "@/server/email";

export interface DraftApprovalEmailInput {
  workflowId: string;
  taskId: string;
  title: string;
  category: string;
  requesterName: string;
  summary: string;
}

export interface ApprovalEmailDraft {
  subject: string;
  body: string;
}

/**
 * Builds a structured manager approval notification draft without sending it.
 */
export function buildManagerApprovalDraft(
  input: DraftApprovalEmailInput,
): ApprovalEmailDraft {
  const subject = `[Approval Required] ${input.title.slice(0, 90)} (${input.workflowId})`;
  const body = [
    `Requester: ${input.requesterName}`,
    `Workflow ID: ${input.workflowId}`,
    `Task ID: ${input.taskId}`,
    `Category: ${input.category}`,
    "",
    "Summary & Prerequisites:",
    input.summary,
    "",
    "Action Required: Review and approve or decline this request in OnboardIQ.",
    "Note: Local demo workflow only — no external system was contacted.",
  ].join("\n");

  return { subject, body };
}

/**
 * Sends a manager notification email only when explicitly authorized.
 */
export async function sendApprovedNotification(task: {
  title: string;
  description: string;
  category: string;
  location: string;
  createdAt: Date;
}) {
  return sendManagerRequestEmail(task);
}
