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
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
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

function extractCreatedRequest(workflow?: OrchestrationResult): CreatedRequestSummary | null {
  if (!workflow) return null;
  const taskExecution = workflow.executions.find((execution) => execution.agent === "TASK" && (execution.status === "WAITING_FOR_APPROVAL" || execution.status === "COMPLETED"));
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

const AGENT_LABELS: Record<string, string> = { SEARCH: "Search agent", TASK: "Task agent", MAIL: "Mail & group agent", IT_ACCESS: "IT & access agent", LEARNING: "Learning agent", FACILITIES: "Facilities agent" };
const STEP_LABELS: Record<AgentExecution["status"], string> = { PENDING: "Queued", RUNNING: "Working", COMPLETED: "Complete", WAITING_FOR_APPROVAL: "Awaiting approval", FAILED: "Failed", SKIPPED: "Skipped" };

function WorkflowActivity({ events, sending, hasReply }: { events: WorkflowProgress[]; sending: boolean; hasReply: boolean }) {
  const plan = events.find((event) => event.type === "plan");
  const summarizing = events.some((event) => event.type === "summarizing");
  const statuses = new Map<string, AgentExecution["status"]>();
  for (const event of events) if (event.type === "agent") statuses.set(event.agent, event.status);
  const current = !sending ? hasReply ? "Reply ready" : "Workflow ended" : !plan ? "Orchestrator is routing your question" : summarizing ? "Preparing your reply" : "Agents are processing your request";

  function step(label: string, status: AgentExecution["status"], description?: string) {
    const Icon = status === "RUNNING" ? LoaderCircle : status === "COMPLETED" ? Check : Circle;
    return <li key={label} className="flex items-start gap-3" data-state={status}><span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", status === "RUNNING" ? "bg-blue-100 text-blue-700" : status === "COMPLETED" ? "bg-emerald-100 text-emerald-700" : status === "FAILED" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-500")}><Icon className={status === "RUNNING" ? "animate-spin" : undefined} size={16} aria-hidden="true" /></span><div className="min-w-0 pt-1"><strong className="block text-sm text-[#14243D]">{label}</strong><span className="text-xs text-slate-500">{STEP_LABELS[status]}{description && ` · ${description}`}</span></div></li>;
  }

  return <aside className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="workflow-heading">
    <div className="flex items-center gap-2 text-teal-700"><GitBranch size={20} aria-hidden="true" /><h2 id="workflow-heading" className="font-heading text-base font-bold text-[#14243D]">Workflow activity</h2></div>
    <p className="mt-3 text-sm text-slate-500" role="status" aria-atomic="true">{current}</p>
    <ol className="mt-5 grid gap-4">{step("Employee chat", "COMPLETED")}{step("Orchestrator agent", plan ? "COMPLETED" : sending ? "RUNNING" : "FAILED")}{plan?.steps.map(({ agent, dependsOn }) => step(AGENT_LABELS[agent] ?? agent, statuses.get(agent) ?? "PENDING", dependsOn.length ? `After ${dependsOn.map((dep) => AGENT_LABELS[dep] ?? dep).join(", ")}` : undefined))}{step("Final response", hasReply && !sending ? "COMPLETED" : !sending ? "FAILED" : summarizing ? "RUNNING" : "PENDING")}</ol>
  </aside>;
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
  useEffect(() => { const element = thread.current; if (element) element.scrollTop = element.scrollHeight; }, [messages, sending]);

  return <div className="space-y-6">
    <div><h1 className="font-heading text-3xl font-bold tracking-tight text-[#14243D]">AI assistant</h1><p className="mt-1 text-sm text-slate-500">Answers based on local, structured onboarding records.</p></div>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
      <Card className="overflow-hidden shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4"><div className="grid h-10 w-10 place-items-center rounded-lg bg-teal-600 text-white"><MessagesSquare size={21} aria-hidden="true" /></div><div className="min-w-0 flex-1"><strong className="block text-sm text-[#14243D]">OnboardIQ assistant</strong><span className="text-xs text-slate-500">Local search · Bengaluru demo</span></div><span className="hidden items-center gap-1.5 text-xs font-semibold text-emerald-700 sm:flex"><ShieldCheck size={14} /> Local onboarding records</span></div>
        <div className="max-h-[480px] min-h-[280px] space-y-5 overflow-y-auto px-5 py-5" ref={thread} role="log" aria-label="Conversation">
          {messages.map((message, index) => { const createdRequest = extractCreatedRequest(message.workflow); return <div className={cn("flex items-start gap-2", message.role === "user" && "justify-end")} key={`${message.role}-${index}`}>
            {message.role === "assistant" && <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-teal-600 text-white"><MessagesSquare size={16} aria-hidden="true" /></div>}
            <div className="max-w-[85%] space-y-3"><div className={cn("rounded-xl px-3 py-2.5 text-sm leading-relaxed", message.role === "user" ? "rounded-tr-sm bg-blue-600 text-white" : "rounded-tl-sm bg-slate-100 text-slate-700")}>{message.text}</div>
              {createdRequest && <div><div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500"><ClipboardList size={12} /> CREATED REQUEST</div><div className="rounded-lg border border-blue-100 bg-blue-50/60 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm text-[#14243D]">{createdRequest.title}</strong><StatusBadge status={createdRequest.status} /></div><div className="mt-1 text-xs text-slate-500">ID: {createdRequest.taskId} · {createdRequest.category}</div></div></div>}
              {message.workflow && <details className="text-sm"><summary className="cursor-pointer font-semibold text-blue-700">View workflow details</summary><div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3"><div className="flex flex-wrap gap-1.5">{[<span key="workflow">WORKFLOW: {message.workflow.workflowId}</span>, <span key="status">STATUS: {message.workflow.status.replaceAll("_", " ")}</span>, <span key="agents">AGENTS: {message.workflow.agents.join(" → ")}</span>, ...(message.workflow.requiresApproval ? [<span key="approval" className="bg-amber-100 text-amber-800">APPROVAL REQUIRED</span>] : [])].map((badge) => <span className="rounded bg-white px-2 py-1 text-[10px] font-bold tracking-wide text-slate-600" key={String(badge.key)}>{badge}</span>)}</div>{message.workflow.executions.map((execution) => <div className="mt-3 border-t border-slate-200 pt-2" key={execution.agent}><strong className="block text-xs text-[#14243D]">{execution.agent} · {execution.status.replaceAll("_", " ")}</strong><span className="text-xs text-slate-500">{execution.output}</span></div>)}</div></details>}
              {message.sources && message.sources.length > 0 && <div><div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500"><BookOpen size={12} /> KNOWLEDGE USED</div><div className="grid gap-2">{message.sources.map((source) => <div className="rounded-lg border border-slate-200 bg-white p-3" key={source.id}><strong className="block text-sm text-[#14243D]">{source.title}</strong><span className="text-xs text-slate-500">{source.category} · {source.location}</span>{source.isDemo && <span className="mt-1 block text-[10px] font-bold tracking-wide text-amber-700">DEMO DATA</span>}<p className="mt-2 text-xs leading-relaxed text-slate-600">{source.body}</p></div>)}</div></div>}
            </div></div>; })}
          {sending && <p className="pl-9 text-xs text-slate-500" role="status">Your reply is in progress.</p>}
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
    {canCreateRequest && <Button type="button" variant="ghost" className="mx-auto flex text-sm text-blue-700 hover:bg-blue-50" onClick={onRequest}><CircleHelp size={16} /> Need someone to take action? <strong>Create a request</strong><ArrowRight size={15} /></Button>}
  </div>;
}
