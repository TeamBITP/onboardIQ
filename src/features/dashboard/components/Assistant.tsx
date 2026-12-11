"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Check, ChevronDown, Circle, CircleAlert, Clock3, GitBranch, LoaderCircle, Plus, Send, Sparkles } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
// @ts-expect-error Orb.jsx does not currently provide a TypeScript declaration.
import Orb from "@/components/Orb";
import { cn } from "@/lib/utils";
import { EXAMPLE_PROMPTS } from "@/lib/constants";
import type { AgentExecution, ChatMessage, OrchestrationResult, WorkflowProgress } from "@/types";

export interface AssistantProps {
  messages: ChatMessage[];
  awaitingDescription: boolean;
  query: string;
  sending: boolean;
  progress: WorkflowProgress[];
  loadingInitial: boolean;
  loadingOlder: boolean;
  hasMore: boolean;
  onLoadOlder: () => void;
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
const STEP_STYLES = {
  PENDING: { label: "Queued", icon: Circle, color: "bg-slate-100 text-slate-600" },
  RUNNING: { label: "Working", icon: LoaderCircle, color: "bg-blue-100 text-blue-800" },
  COMPLETED: { label: "Complete", icon: Check, color: "bg-emerald-100 text-emerald-800" },
  WAITING_FOR_APPROVAL: { label: "Awaiting approval", icon: Clock3, color: "bg-amber-100 text-amber-900" },
  FAILED: { label: "Failed", icon: CircleAlert, color: "bg-rose-100 text-rose-800" },
  SKIPPED: { label: "Skipped", icon: Circle, color: "bg-slate-100 text-slate-600" },
} satisfies Record<AgentExecution["status"], { label: string; icon: typeof Circle; color: string }>;

function WorkflowActivity({ events, sending, awaitingDescription, messages }: {
  events: WorkflowProgress[];
  sending: boolean;
  awaitingDescription: boolean;
  messages: ChatMessage[];
}) {
  const [expanded, setExpanded] = useState(false);
  const plan = events.find((event): event is Extract<WorkflowProgress, { type: "plan" }> => event.type === "plan");
  const summarizing = events.some(({ type }) => type === "summarizing");
  const latestReply = messages.at(-1)?.workflow;
  const started = sending || messages.length > 1;
  const statuses = new Map<string, AgentExecution["status"]>();
  for (const event of events) {
    if (event.type === "agent") statuses.set(event.agent, event.status);
  }
  const approval = latestReply?.executions.some(({ status }) => status === "WAITING_FOR_APPROVAL");
  const failed = started && !sending && !awaitingDescription && (latestReply?.status === "FAILED" || (!latestReply && events.length > 0));
  const current = sending
    ? !plan ? "Routing your message" : summarizing ? "Preparing your reply" : "Agents at work"
    : awaitingDescription ? "Waiting for your description"
      : approval ? "Request awaiting approval"
        : failed ? "Workflow ended"
          : started ? "Reply ready" : "Ready for your message";
  const summaryColor = sending ? STEP_STYLES.RUNNING.color
    : approval || awaitingDescription ? STEP_STYLES.WAITING_FOR_APPROVAL.color
      : failed ? STEP_STYLES.FAILED.color : started ? STEP_STYLES.COMPLETED.color : STEP_STYLES.PENDING.color;

  function step(label: string, status: AgentExecution["status"], description?: string) {
    const { icon: Icon, color, label: statusLabel } = STEP_STYLES[status];
    return (
      <li key={label} className={cn("relative flex items-start gap-3 rounded-xl p-2", status === "RUNNING" && "bg-blue-50 ring-1 ring-blue-100")}>
        <span className={cn("relative z-10 grid size-8 shrink-0 place-items-center rounded-xl", color)}>
          <Icon className={status === "RUNNING" ? "motion-safe:animate-spin" : undefined} size={16} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <strong className="block text-sm font-bold leading-tight text-foreground">{label}</strong>
          <span className="text-xs font-semibold text-muted-foreground">{statusLabel}</span>
          {description && <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{description}</p>}
        </div>
      </li>
    );
  }

  return (
    <aside className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-blue-200/90 bg-white shadow-sm lg:col-start-2 lg:row-start-1" aria-label="Workflow activity">
      <div className="relative h-36 shrink-0 overflow-hidden bg-[#000000] sm:h-44" aria-hidden="true">
        <Orb
          backgroundColor="#000000"
          size={0.72}
          glow={1.25}
          bleed={1.2}
          className="absolute inset-0"
        />
        <div className="pointer-events-none absolute inset-0 bg-linear-to-b from-transparent via-transparent to-[#101b36]/70" />
      </div>
      <div className="flex shrink-0 items-center gap-2.5 bg-linear-to-br from-indigo-50 to-cyan-50 px-3 py-2.5 lg:flex-wrap lg:gap-3 lg:border-b lg:border-blue-100 lg:px-4 lg:py-4">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-indigo-100 text-indigo-800 lg:size-10" aria-hidden="true"><GitBranch size={18} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-extrabold text-foreground lg:text-lg">Workflow activity</h2>
          <p className={cn("mt-0.5 inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-bold lg:mt-1.5", summaryColor)} role="status">
            <span className={cn("size-1.5 shrink-0 rounded-full bg-current", sending && "motion-safe:animate-pulse")} aria-hidden="true" />
            {current}
          </p>
        </div>
        <button type="button" className="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-indigo-800 ring-1 ring-blue-200 lg:hidden" aria-label={expanded ? "Hide workflow steps" : "Show workflow steps"} aria-controls="assistant-workflow-steps" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          <ChevronDown size={17} className={cn("transition-transform", expanded && "rotate-180")} aria-hidden="true" />
        </button>
      </div>
      <div id="assistant-workflow-steps" className={cn("min-h-0 overflow-y-auto overscroll-contain px-2 py-2 lg:block lg:flex-1 lg:px-3 lg:py-3", expanded ? "block max-h-[min(24dvh,12rem)] [@media(max-height:480px)]:max-h-[15dvh] lg:max-h-none" : "hidden")}>
        <ol className="relative space-y-1 before:absolute before:inset-y-5 before:left-6 before:w-px before:bg-blue-100">
          {step("Assistant chat", started ? "COMPLETED" : "PENDING")}
          {step("Orchestrator agent", plan || latestReply || awaitingDescription ? "COMPLETED" : sending ? "RUNNING" : failed ? "FAILED" : "PENDING")}
          {plan?.steps.map(({ agent, dependsOn }) => step(
            AGENT_LABELS[agent] ?? agent,
            statuses.get(agent) ?? "PENDING",
            dependsOn.length ? `After ${dependsOn.map((dep) => AGENT_LABELS[dep] ?? dep).join(", ")}` : undefined,
          ))}
          {step("Final response", sending ? summarizing ? "RUNNING" : "PENDING" : failed ? "FAILED" : started ? "COMPLETED" : "PENDING")}
        </ol>
      </div>
    </aside>
  );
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
      <div className="min-w-0 max-w-[min(94%,44rem)] space-y-2.5">
        <h2 className={cn("text-xs font-extrabold text-slate-600 sm:text-sm", own && "text-right")}>
          {own ? "You" : "OnboardIQ assistant"}
        </h2>
        {reply && (
          <div className={cn(
            "whitespace-pre-wrap rounded-2xl px-3.5 py-3 text-sm leading-6 sm:text-base sm:leading-7 [overflow-wrap:anywhere] sm:px-4",
            own ? "rounded-tr-sm bg-[#214fc4] text-white" : "rounded-tl-sm border border-blue-200/80 bg-white font-medium text-slate-900 shadow-sm",
          )}>
            {own ? reply : reply.split(/\*\*([^*\n]+)\*\*/g).map((part, index) =>
              index % 2 ? <strong className="font-bold text-indigo-900" key={index}>{part}</strong> : part,
            )}
          </div>
        )}
        {createdRequest && (
          <section className="overflow-hidden rounded-2xl border border-teal-300 bg-white shadow-md shadow-teal-900/10">
            <div className="flex items-center justify-between gap-2 bg-linear-to-r from-[#0f534e] to-[#176d62] px-3 py-2.5 text-white sm:px-4">
              <h3 className="flex items-center gap-2 text-sm font-bold"><Check size={17} aria-hidden="true" /> Request created</h3>
              <span className="text-xs font-bold text-teal-100">#{createdRequest.requestNumber}</span>
            </div>
            <div className="space-y-3 px-3 py-3 sm:px-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <strong className="block text-base font-extrabold text-foreground sm:text-lg">{createdRequest.title}</strong>
                  <p className="text-sm text-muted-foreground">{createdRequest.category}</p>
                </div>
                <StatusBadge status={createdRequest.status} />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-teal-100 pt-3">
                <Link className="inline-flex items-center gap-2 rounded-lg bg-teal-50 px-3 py-2 text-sm font-bold text-teal-900 hover:bg-teal-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700" href={{ pathname: "/", query: { section: "requests", request: createdRequest.taskId } }}>
                  View request <ArrowRight size={15} aria-hidden="true" />
                </Link>
                {mail?.data?.sent === true && <p className="text-xs text-muted-foreground">Approval email sent</p>}
                {mail?.data?.sent === false && <p className="text-xs font-semibold text-amber-800">Approval email could not be sent</p>}
              </div>
            </div>
          </section>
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
export function Assistant({ messages, awaitingDescription, query, sending, progress, loadingInitial, loadingOlder, hasMore, onLoadOlder, onQueryChange, onSend, onRequest }: AssistantProps) {
  const thread = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const preservePosition = useRef<{ height: number; top: number } | undefined>(undefined);
  const canSend = Boolean(query.trim()) && !sending;

  useEffect(() => {
    const element = thread.current;
    if (!element) return;
    if (preservePosition.current) {
      const previous = preservePosition.current;
      element.scrollTop = previous.top + (element.scrollHeight - previous.height);
      preservePosition.current = undefined;
    } else if (loadingInitial || nearBottom.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [loadingInitial, messages, sending]);

  function handleScroll() {
    const element = thread.current;
    if (!element) return;
    nearBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 96;
    if (element.scrollTop <= 80 && hasMore && !loadingOlder) {
      preservePosition.current = { height: element.scrollHeight, top: element.scrollTop };
      onLoadOlder();
    }
  }

  return (
    <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(220px,28%)] lg:grid-rows-[minmax(0,1fr)] lg:gap-4">
      <WorkflowActivity events={progress} sending={sending} awaitingDescription={awaitingDescription} messages={messages} />
      <Card className="row-start-2 flex min-h-0 min-w-0 flex-col overflow-hidden border-blue-200/90 shadow-lg shadow-blue-950/10 lg:col-start-1 lg:row-start-1">
        <header className="flex shrink-0 items-center gap-2.5 bg-linear-to-r from-[#14234a] via-[#233f86] to-[#176674] px-3 py-2.5 text-white sm:px-5 sm:py-4">
          <span className="grid size-9 shrink-0 sm:size-11 place-items-center rounded-xl border border-white/25 bg-white/15 backdrop-blur-md" aria-hidden="true"><Sparkles size={19} /></span>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-extrabold tracking-tight sm:text-2xl">AI assistant</h1>
            <p className="hidden text-sm text-blue-100 sm:block">Onboarding guidance and support requests</p>
          </div>
          <Button type="button" variant="outline" size="sm" className="border-white/40 bg-white px-2 font-bold text-indigo-900 hover:bg-blue-100 hover:text-indigo-900 sm:px-3" onClick={onRequest} aria-label="Create a request">
            <Plus size={16} aria-hidden="true" /><span className="hidden sm:inline">New request</span>
          </Button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[radial-gradient(ellipse_at_top_left,#dfebff,transparent_60%),linear-gradient(145deg,#f4f7fc,#edf7f7)]" ref={thread} onScroll={handleScroll} role="log" aria-label="Conversation" tabIndex={0}>
          <div className="mx-auto max-w-3xl space-y-5 px-3 py-4 sm:px-6 sm:py-6">
            {loadingOlder && <p className="text-center text-xs font-semibold text-muted-foreground" role="status">Loading older messages...</p>}
            {messages.map((message) => <AssistantMessage message={message} key={message.id ?? `${message.role}-${message.createdAt ?? message.text}`} />)}
            {!loadingInitial && !hasMore && messages.length > 1 && <p className="text-center text-xs font-semibold text-muted-foreground">Beginning of conversation</p>}
            {loadingInitial && <p className="text-center text-sm font-semibold text-muted-foreground" role="status">Loading conversation...</p>}
            {messages.length < 2 && (
              <div className="sm:pl-[42px]">
                <h2 className="mb-2 text-sm font-extrabold text-foreground">Suggested questions</h2>
                <div className="grid gap-2 xl:grid-cols-3">
                  {EXAMPLE_PROMPTS.map((example) => (
                    <Button type="button" variant="outline" size="sm" className="h-auto min-h-12 w-full justify-between whitespace-normal rounded-xl border-blue-200 bg-white px-3 py-2.5 text-left text-sm font-bold text-indigo-900 shadow-sm hover:border-blue-400 hover:bg-blue-50" key={example} disabled={sending} onClick={() => onSend(example)}>
                      {example}<ArrowRight className="shrink-0" size={13} aria-hidden="true" />
                    </Button>
                  ))}
                </div>
              </div>
            )}
            {sending && (
              <p className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-3 py-2 text-sm font-semibold text-indigo-900" role="status">
                <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" /> Preparing your reply...
              </p>
            )}
          </div>
        </div>

        <div className={cn("shrink-0 border-t px-2.5 pt-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3", awaitingDescription ? "border-amber-300 bg-amber-50" : "border-blue-200 bg-white")}>
          <form className="mx-auto max-w-3xl" onSubmit={(event) => { event.preventDefault(); if (canSend) onSend(); }}>
            <label htmlFor="assistant-query" className="mb-1.5 block text-sm font-extrabold text-foreground">
              {awaitingDescription ? "Describe your request" : "Message the assistant"}
            </label>
            <div className={cn("flex items-end gap-1.5 rounded-xl border-2 bg-white p-1.5 shadow-sm", awaitingDescription ? "border-amber-400 focus-within:ring-2 focus-within:ring-amber-200" : "border-blue-300 focus-within:border-blue-700 focus-within:ring-2 focus-within:ring-blue-200")}>
              <textarea
                id="assistant-query"
                className="field-sizing-content max-h-20 min-h-10 [@media(max-height:480px)]:max-h-12 min-w-0 flex-1 resize-none rounded-md bg-transparent px-1.5 py-2 text-base font-medium leading-6 text-slate-950 placeholder:font-normal placeholder:text-slate-600 focus-visible:outline-none sm:px-2"
                rows={1}
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    if (canSend) onSend();
                  }
                }}
                placeholder={awaitingDescription ? "What do you need?" : "Type a message..."}
              />
              <Button type="submit" className="assistant-action h-10 shrink-0 rounded-lg px-2.5 font-bold disabled:bg-none disabled:bg-blue-100 disabled:text-blue-800 disabled:opacity-100 disabled:shadow-none sm:px-4" disabled={!canSend} aria-label="Send">
                <Send size={16} aria-hidden="true" /><span>Send</span>
              </Button>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}
