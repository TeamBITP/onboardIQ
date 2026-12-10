import {
  sendManagerEmail,
  sendManagerRequestEmail,
} from "@/server/email";

export interface DraftApprovalEmailInput {
  workflowId: string;
  requestNumber: number;
  title: string;
  category: string;
  requesterName: string;
  summary: string;
}

export interface ApprovalEmailDraft {
  subject: string;
  body: string;
}

export interface ManagerEmailContent {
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
    `Request number: ${input.requestNumber}`,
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
 * Sends an already-rendered manager notification. The caller is responsible
 * for deciding whether sending is authorized and appropriate.
 */
export async function sendManagerApprovalDraft(
  content: ManagerEmailContent,
) {
  return sendManagerEmail(content);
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
