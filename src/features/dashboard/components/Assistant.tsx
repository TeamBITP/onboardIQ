"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import {
  ArrowRight,
  Check,
  Circle,
  GitBranch,
  LoaderCircle,
  BookOpen,
  CircleHelp,
  Send,
  ShieldCheck,
  MessagesSquare,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EXAMPLE_PROMPTS } from "@/lib/constants";
import type { AgentExecution, ChatMessage, OrchestrationResult, WorkflowProgress } from "@/types";

export interface AssistantProps {
  messages: ChatMessage[];
  awaitingDescription: boolean;
  query: string;
  sending: boolean;
  progress: WorkflowProgress[];
  canCreateRequest: boolean;
  onQueryChange: (value: string) => void;
  onSend: (text?: string) => void;
  onRequest: () => void;
}

interface CreatedRequestSummary {
  taskId: string;
  requestNumber: number;
  title: string;
  status: string;
}

function extractCreatedRequest(
  workflow?: OrchestrationResult,
): CreatedRequestSummary | null {
  if (!workflow) return null;
  const taskExecution = workflow.executions.find(
    (execution) =>
      execution.agent === "TASK" &&
      (execution.status === "WAITING_FOR_APPROVAL" || execution.status === "COMPLETED"),
  );
  const data = taskExecution?.data;
  if (
    !data ||
    typeof data.taskId !== "string" ||
    typeof data.requestNumber !== "number" ||
    typeof data.title !== "string" ||
    typeof data.status !== "string"
  ) {
    return null;
  }
  return {
    taskId: data.taskId,
    requestNumber: data.requestNumber,
    title: data.title,
    status: data.status,
  };
}

const AGENT_LABELS: Record<string, string> = {
  SEARCH: "Search agent",
  TASK: "Task agent",
  MAIL: "Mail & group agent",
  IT_ACCESS: "IT & access agent",
  LEARNING: "Learning agent",
  FACILITIES: "Facilities agent",
};

const STEP_LABELS: Record<AgentExecution["status"], string> = {
  PENDING: "Queued",
  RUNNING: "Working",
  COMPLETED: "Complete",
  WAITING_FOR_APPROVAL: "Awaiting approval",
  FAILED: "Failed",
  SKIPPED: "Skipped",
};

function WorkflowActivity({ events, sending, hasReply }: {
  events: WorkflowProgress[];
  sending: boolean;
  hasReply: boolean;
}) {
  const plan = events.find((event) => event.type === "plan");
  const summarizing = events.some((event) => event.type === "summarizing");
  const statuses = new Map<string, AgentExecution["status"]>();
  for (const event of events) {
    if (event.type === "agent") statuses.set(event.agent, event.status);
  }

  const current = !sending
    ? hasReply ? "Reply ready" : "Workflow ended"
    : !plan ? "Orchestrator is routing your question"
    : summarizing ? "Preparing your reply"
    : "Agents are processing your request";

  function step(label: string, status: AgentExecution["status"], description?: string) {
    const Icon = status === "RUNNING" ? LoaderCircle : status === "COMPLETED" ? Check : Circle;
    return (
      <li key={label} data-state={status}>
        <span className="workflow-step-icon"><Icon size={16} aria-hidden="true" /></span>
        <div>
          <strong>{label}</strong>
          <span>{STEP_LABELS[status]}{description && ` ? ${description}`}</span>
        </div>
      </li>
    );
  }

  return (
    <aside className="workflow-activity" aria-labelledby="workflow-heading">
      <div className="workflow-heading">
        <GitBranch size={20} aria-hidden="true" />
        <h2 id="workflow-heading">Workflow activity</h2>
      </div>
      <p role="status" aria-atomic="true">{current}</p>
      <ol className="workflow-steps">
        {step("Employee chat", "COMPLETED")}
        {step("Orchestrator agent", plan ? "COMPLETED" : sending ? "RUNNING" : "FAILED")}
        {plan?.steps.map(({ agent, dependsOn }) =>
          step(AGENT_LABELS[agent] ?? agent, statuses.get(agent) ?? "PENDING",
            dependsOn.length ? `After ${dependsOn.map((dep) => AGENT_LABELS[dep] ?? dep).join(", ")}` : undefined),
        )}
        {step("Final response", hasReply && !sending ? "COMPLETED" : !sending ? "FAILED" : summarizing ? "RUNNING" : "PENDING")}
      </ol>
    </aside>
  );
}

/** Conversational onboarding assistant backed by local records and orchestration. */
export function Assistant({
  messages,
  awaitingDescription,
  query,
  sending,
  progress,
  canCreateRequest,
  onQueryChange,
  onSend,
  onRequest,
}: AssistantProps) {
  const thread = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = thread.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, sending]);

  return (
    <div className="assistant-page">
      <div className="page-heading">
        <div>
          <h1>AI assistant</h1>
          <p>Answers based on local, structured onboarding records.</p>
        </div>
      </div>

      <div className="assistant-layout">
        <div className="chat-panel">
          <div className="chat-top">
            <div className="agent-icon">
              <MessagesSquare size={21} aria-hidden="true" />
            </div>
            <div>
              <strong>OnboardIQ assistant</strong>
              <span>Local search · Bengaluru demo</span>
            </div>
            <span className="chat-safe">
              <ShieldCheck size={14} /> Local onboarding records
            </span>
          </div>

          <div className="messages" ref={thread} role="log" aria-label="Conversation">
            {messages.map((message, index) => {
              const createdRequest = extractCreatedRequest(message.workflow);
              const mail = message.workflow?.executions.find(({ agent }) => agent === "MAIL");
              const confirmation = message.workflow?.requestConfirmation;
              const reply = createdRequest && confirmation
                ? message.text.replace(confirmation, "").trim()
                : message.text;

              return (
                <div className={`message-row ${message.role}`} key={`${message.role}-${index}`}>
                  {message.role === "assistant" && (
                    <div className="message-avatar">
                      <MessagesSquare size={17} aria-hidden="true" />
                    </div>
                  )}
                  <div className="message-content">
                    {createdRequest ? (
                      <div className="message-bubble assistant-confirmation">
                        <strong>Request submitted</strong>
                        <div className="request-title-row">
                          <span>{createdRequest.title}</span>
                          <StatusBadge status={createdRequest.status} />
                        </div>
                        <Link
                          className="assistant-request-link"
                          href={{ pathname: "/", query: { section: "requests", request: createdRequest.taskId } }}
                        >
                          View request {createdRequest.requestNumber}
                          <ArrowRight size={15} aria-hidden="true" />
                        </Link>
                        {mail?.data?.sent === true && <small>Your manager was notified by email.</small>}
                        {mail?.data?.sent === false && <small>The notification email could not be sent.</small>}
                      </div>
                    ) : null}
                    {reply && (
                      <div className={createdRequest ? "message-bubble assistant-section" : "message-bubble"}>
                        {message.role === "assistant"
                          ? reply.split(/(\*\*[^*\n]+\*\*)/g).map((part, partIndex) =>
                            part.startsWith("**") && part.endsWith("**")
                              ? <strong key={partIndex}>{part.slice(2, -2)}</strong>
                              : part)
                          : reply}
                      </div>
                    )}

                    {message.workflow && (
                      <details className="assistant-section workflow-detail">
                        <summary>View workflow details</summary>
                        <div className="source-card">
                          <div className="orchestrator-badges">
                            <span>WORKFLOW: {message.workflow.workflowId}</span>
                            <span>
                              STATUS: {message.workflow.status.replaceAll("_", " ")}
                            </span>
                            {message.workflow.agents.length > 0 ? (
                              <span>AGENTS: {message.workflow.agents.join(" → ")}</span>
                            ) : (
                              <span>AGENTS: Direct reply</span>
                            )}
                            {message.workflow.requiresApproval && (
                              <span className="orchestrator-approval">
                                APPROVAL REQUIRED
                              </span>
                            )}
                          </div>
                          {message.workflow.executions.map((execution) => {
                            const step = message.workflow?.steps.find(
                              (item) => item.agent === execution.agent,
                            );
                            return (
                              <div className="orchestrator-execution" key={execution.agent}>
                                <strong>
                                  {execution.agent} ·{" "}
                                  {execution.status.replaceAll("_", " ")}
                                  {step && step.dependsOn.length > 0
                                    ? ` (after ${step.dependsOn.join(", ")})`
                                    : ""}
                                </strong>
                                <span>{execution.output}</span>
                              </div>
                            );
                          })}
                        </div>
                      </details>
                    )}

                    {message.sources && message.sources.length > 0 && (
                      <div className="assistant-section">
                        <div className="assistant-section-label">
                          <BookOpen size={12} /> KNOWLEDGE USED
                        </div>
                        <div className="source-list">
                          {message.sources.map((source) => (
                            <div className="source-card" key={source.id}>
                              <div>
                                <strong>{source.title}</strong>
                                <span>
                                  {source.category} · {source.location}
                                </span>
                              </div>
                              {source.isDemo && (
                                <span className="source-demo">DEMO DATA</span>
                              )}
                              <p>{source.body}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {sending && <p className="reply-pending">Your reply is in progress.</p>}
          </div>

          {messages.length < 2 && (
            <div className="example-prompts">
              <span>TRY ASKING</span>
              {EXAMPLE_PROMPTS.map((example) => (
                <button type="button" key={example} disabled={sending} onClick={() => onSend(example)}>
                  {example}
                  <ArrowRight size={13} />
                </button>
              ))}
            </div>
          )}

          <form
            className="chat-input-row"
            onSubmit={(event) => {
              event.preventDefault();
              onSend();
            }}
          >
            <input
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder={awaitingDescription ? "Enter the request description…" : "Ask a question about your onboarding…"}
              aria-label={awaitingDescription ? "Request description" : "Ask the assistant"}
            />
            <button
              className="send-button"
              type="submit"
              disabled={!query.trim() || sending}
              aria-label="Send"
            >
              <Send size={17} /> <span>Send</span>
            </button>
          </form>

          <div className="chat-disclaimer">
            Demo content may be incomplete. For authoritative information, contact your Wipro
            onboarding representative.
          </div>
        </div>

        {(sending || progress.length > 0) && (
          <WorkflowActivity events={progress} sending={sending} hasReply={Boolean(messages.at(-1)?.workflow)} />
        )}
      </div>

      {canCreateRequest && (
        <button type="button" className="inline-request" onClick={onRequest}>
          <CircleHelp size={16} /> Need someone to take action? <strong>Create a request</strong>
          <ArrowRight size={15} />
        </button>
      )}
    </div>
  );
}
