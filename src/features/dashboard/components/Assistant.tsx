"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRight, BookOpen, Check, Circle, CircleHelp, ClipboardList, GitBranch, LoaderCircle, Send, Sparkles } from "lucide-react";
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
  onQueryChange: (value: string) => void;
  onSend: (text?: string) => void;
  onRequest: () => void;
}

interface CreatedRequestSummary { taskId: string; requestNumber: number; title: string; category: string; status: string; }

function extractCreatedRequest(workflow?: OrchestrationResult): CreatedRequestSummary | null {
  if (!workflow) return null;
  const execution = workflow.executions.find(({ agent, status }) => agent === "TASK" && (status === "WAITING_FOR_APPROVAL" || status === "COMPLETED"));
  const data = execution?.data;
  if (!data || typeof data.taskId !== "string" || typeof data.requestNumber !== "number" || typeof data.title !== "string" || typeof data.category !== "string" || typeof data.status !== "string") return null;
  return { taskId: data.taskId, requestNumber: data.requestNumber, title: data.title, category: data.category, status: data.status };
}

const AGENT_LABELS: Record<string, string> = { SEARCH: "Search agent", TASK: "Task agent", MAIL: "Mail & group agent", IT_ACCESS: "IT & access agent", LEARNING: "Learning agent", FACILITIES: "Facilities agent" };
const STEP_LABELS: Record<AgentExecution["status"], string> = { PENDING: "Queued", RUNNING: "Working", COMPLETED: "Complete", WAITING_FOR_APPROVAL: "Awaiting approval", FAILED: "Failed", SKIPPED: "Skipped" };

function WorkflowActivity({ events, sending, hasReply }: { events: WorkflowProgress[]; sending: boolean; hasReply: boolean }) {
  const plan = events.find((event): event is Extract<WorkflowProgress, { type: "plan" }> => event.type === "plan");
  const summarizing = events.some(({ type }) => type === "summarizing");
  const statuses = new Map<string, AgentExecution["status"]>();
  for (const event of events) if (event.type === "agent") statuses.set(event.agent, event.status);
  const current = !sending ? hasReply ? "Reply ready" : "Workflow ended" : !plan ? "Orchestrator is routing your question" : summarizing ? "Preparing your reply" : "Agents are processing your request";

  function step(label: string, status: AgentExecution["status"], description?: string) {
    const Icon = status === "RUNNING" ? LoaderCircle : status === "COMPLETED" ? Check : Circle;
    return <li key={label} className="flex items-start gap-3" data-state={status}><span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", status === "RUNNING" ? "bg-blue-100 text-blue-700" : status === "COMPLETED" ? "bg-emerald-100 text-emerald-700" : status === "FAILED" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-500")}><Icon className={status === "RUNNING" ? "animate-spin" : undefined} size={16} aria-hidden="true" /></span><div className="min-w-0 pt-1"><strong className="block text-sm text-[#14243D]">{label}</strong><span className="text-xs text-slate-500">{STEP_LABELS[status]}{description && ` · ${description}`}</span></div></li>;
  }

  return <aside className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm" aria-label="Workflow activity"><div className="flex items-center gap-2 text-teal-700"><GitBranch size={20} aria-hidden="true" /><h2 className="font-heading text-base font-bold text-[#14243D]">Workflow activity</h2></div><p className="mt-3 text-sm text-slate-500" role="status" aria-atomic="true">{current}</p><ol className="mt-5 grid gap-4">{step("Assistant chat", "COMPLETED")}{step("Orchestrator agent", plan ? "COMPLETED" : sending ? "RUNNING" : "FAILED")}{plan?.steps.map(({ agent, dependsOn }) => step(AGENT_LABELS[agent] ?? agent, statuses.get(agent) ?? "PENDING", dependsOn.length ? `After ${dependsOn.map((dep) => AGENT_LABELS[dep] ?? dep).join(", ")}` : undefined))}{step("Final response", hasReply && !sending ? "COMPLETED" : !sending ? "FAILED" : summarizing ? "RUNNING" : "PENDING")}</ol></aside>;
}

function AssistantMessage({ message }: { message: ChatMessage }) {
  const createdRequest = extractCreatedRequest(message.workflow);
  const confirmation = message.workflow?.requestConfirmation;
  const reply = createdRequest && confirmation ? message.text.replace(confirmation, "").trim() : message.text;
  const mail = message.workflow?.executions.find(({ agent }) => agent === "MAIL");
  const own = message.role === "user";

  return (
    <article className={cn("flex items-start gap-2.5", own && "justify-end")}>
      {!own && (
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-indigo-100 text-indigo-700" aria-hidden="true">
          <Sparkles size={17} />
        </span>
      )}
      <div className="min-w-0 max-w-[85%] space-y-3">
        <h2 className={cn("text-xs font-bold text-muted-foreground", own && "text-right")}>
          {own ? "You" : "OnboardIQ assistant"}
        </h2>
        {reply && (
          <div className={cn(
            "whitespace-pre-wrap rounded-2xl px-3.5 py-3 text-sm leading-relaxed [overflow-wrap:anywhere] sm:px-4",
            own ? "rounded-tr-sm bg-primary text-white" : "rounded-tl-sm border border-blue-200/80 bg-white font-semibold text-foreground shadow-sm",
          )}>
            {own ? reply : reply.split(/\*\*([^*\n]+)\*\*/g).map((part, index) =>
              index % 2 ? <strong className="font-bold text-indigo-900" key={index}>{part}</strong> : part,
            )}
          </div>
        )}
        {createdRequest && (
          <div className="rounded-xl border border-teal-200 bg-teal-50 p-3">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-teal-800"><ClipboardList size={14} /> Request created</h3>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-sm text-foreground">{createdRequest.title}</strong>
              <StatusBadge status={createdRequest.status} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{createdRequest.category}</p>
            <Link className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline" href={{ pathname: "/", query: { section: "requests", request: createdRequest.taskId } }}>
              View request {createdRequest.requestNumber}<ArrowRight size={13} aria-hidden="true" />
            </Link>
            {mail?.data?.sent === true && <p className="mt-1 text-xs text-muted-foreground">The approval notification was sent by email.</p>}
            {mail?.data?.sent === false && <p className="mt-1 text-xs text-muted-foreground">The notification email could not be sent.</p>}
          </div>
        )}
        {message.workflow && (
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold text-primary">View workflow details</summary>
            <div className="mt-2 rounded-xl border border-border bg-white p-3">
              <dl className="space-y-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">
                <div><dt className="inline font-bold text-foreground">Workflow </dt><dd className="inline">{message.workflow.workflowId}</dd></div>
                <div><dt className="inline font-bold text-foreground">Status </dt><dd className="inline">{message.workflow.status.replaceAll("_", " ")}</dd></div>
                <div><dt className="inline font-bold text-foreground">Agents </dt><dd className="inline">{message.workflow.agents.join(", ") || "Direct reply"}</dd></div>
              </dl>
              {message.workflow.requiresApproval && <p className="mt-2 text-xs font-bold text-amber-800">Approval required</p>}
              {message.workflow.executions.map((execution) => (
                <div className="mt-3 border-t border-border pt-2" key={execution.agent}>
                  <strong className="block text-xs text-foreground">{execution.agent} / {execution.status.replaceAll("_", " ")}</strong>
                  <span className="text-xs text-muted-foreground">{execution.output}</span>
                </div>
              ))}
            </div>
          </details>
        )}
        {!!message.sources?.length && (
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold text-primary"><BookOpen className="mr-1 inline" size={14} aria-hidden="true" /> Sources ({message.sources.length})</summary>
            <div className="mt-2 grid gap-2">
              {message.sources.map((source) => (
                <div className="rounded-xl border border-border bg-white p-3" key={source.id}>
                  <strong className="block text-sm text-foreground">{source.title}</strong>
                  <p className="text-xs text-muted-foreground">{source.category} / {source.location}</p>
                  {source.isDemo && <p className="mt-1 text-xs font-semibold text-amber-800">Example data</p>}
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{source.body}</p>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    </article>
  );
}

/** Conversational onboarding assistant backed by local records and orchestration. */
export function Assistant({ messages, awaitingDescription, query, sending, progress, onQueryChange, onSend, onRequest }: AssistantProps) {
  const thread = useRef<HTMLDivElement>(null);
  const showActivity = sending || progress.length > 0;

  useEffect(() => {
    const element = thread.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, sending]);

  return (
    <div className={cn("grid min-h-0 flex-1 gap-4", showActivity && "xl:grid-cols-[minmax(0,1fr)_minmax(230px,28%)]")}>
      <Card className="flex min-h-0 min-w-0 flex-col overflow-hidden border-blue-200/80 shadow-lg shadow-blue-950/10">
        <header className="flex shrink-0 items-center gap-2.5 bg-linear-to-r from-[#15274a] via-[#233c80] to-[#15566a] px-3 py-3 text-white sm:px-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/25 bg-white/15 backdrop-blur-md" aria-hidden="true"><Sparkles size={19} /></span>
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-bold tracking-tight sm:text-xl">AI assistant</h1>
            <p className="hidden text-xs text-blue-100 sm:block">Onboarding guidance and support requests</p>
          </div>
          <Button type="button" variant="outline" size="sm" className="border-white/25 bg-white/10 px-2 text-white hover:bg-white/20 hover:text-white sm:px-3" onClick={onRequest} aria-label="Create a request">
              <CircleHelp size={16} aria-hidden="true" /><span className="hidden sm:inline">New request</span>
          </Button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-linear-to-br from-blue-50 via-[#f1f6fc] to-teal-50 px-3 py-4 sm:px-6 sm:py-6" ref={thread} role="log" aria-label="Conversation" tabIndex={0}>
          <div className="mx-auto max-w-3xl space-y-5">
            {messages.map((message, index) => <AssistantMessage message={message} key={`${message.role}-${index}`} />)}
            {messages.length < 2 && (
              <div className="pl-[42px]">
                <h2 className="mb-2 text-xs font-bold text-muted-foreground">Suggested questions</h2>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_PROMPTS.map((example) => (
                    <Button type="button" variant="outline" size="sm" className="h-auto max-w-full whitespace-normal border-blue-200 bg-white px-2.5 py-2 text-left text-primary" key={example} disabled={sending} onClick={() => onSend(example)}>
                      {example}<ArrowRight className="shrink-0" size={13} aria-hidden="true" />
                    </Button>
                  ))}
                </div>
              </div>
            )}
            {showActivity && (
              <details className="rounded-xl border border-teal-200 bg-white xl:hidden">
                <summary className="cursor-pointer px-3 py-2 text-sm font-semibold text-teal-800">Workflow activity</summary>
                <WorkflowActivity events={progress} sending={sending} hasReply={Boolean(messages.at(-1)?.workflow)} />
              </details>
            )}
            {sending && <p className="pl-[42px] text-sm text-muted-foreground" role="status">Preparing your reply...</p>}
          </div>
        </div>

        <div className="shrink-0 border-t border-blue-200 bg-white p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3">
          <form className="mx-auto max-w-3xl" onSubmit={(event) => { event.preventDefault(); onSend(); }}>
            <label htmlFor="assistant-query" className="mb-1.5 block text-xs font-bold text-foreground">{awaitingDescription ? "Request description" : "Message the assistant"}</label>
            <div className="flex items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50/75 p-1.5 focus-within:border-primary focus-within:ring-2 focus-within:ring-blue-200">
              <input id="assistant-query" className="h-10 min-w-0 flex-1 rounded-md border-0 bg-transparent px-1.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none sm:px-2 sm:text-sm" value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder={awaitingDescription ? "Describe what you need" : "Ask about onboarding"} />
              <Button type="submit" className="assistant-action size-10 shrink-0 px-0 sm:w-auto sm:px-4" disabled={!query.trim() || sending} aria-label="Send">
                <Send size={17} aria-hidden="true" /><span className="hidden sm:inline">Send</span>
              </Button>
            </div>
          </form>
        </div>
      </Card>
      {showActivity && (
        <div className="hidden min-h-0 overflow-y-auto overscroll-contain xl:block">
          <WorkflowActivity events={progress} sending={sending} hasReply={Boolean(messages.at(-1)?.workflow)} />
        </div>
      )}
    </div>
  );
}
