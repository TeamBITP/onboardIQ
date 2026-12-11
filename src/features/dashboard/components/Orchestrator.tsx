import { ArrowRight } from "lucide-react";
import { OrchestrationResult } from "@/types/index";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export interface OrchestratorProps {
  prompt: string;
  plan: OrchestrationResult | null;
  loading: boolean;
  error: string;
  onPromptChange: (value: string) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

export function Orchestrator({ prompt, plan, loading, error, onPromptChange, onSubmit }: OrchestratorProps) {
  return (
    <div className="space-y-6">
      <div>
        <div className="text-[10px] font-bold tracking-[1.15px] text-slate-500">MULTI-AGENT WORKFLOW</div>
        <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight text-[#14243D]">Ask the onboarding team</h1>
        <p className="mt-1 text-sm text-slate-500">The Orchestrator identifies intent, routes specialized agents, and pauses sensitive work for approval.</p>
      </div>
      <Card className="p-5">
        <form className="space-y-4" onSubmit={onSubmit}>
          <label className="block text-sm font-semibold text-[#14243D]" htmlFor="orchestrator-prompt">What do you need help with?</label>
          <textarea className="min-h-32 w-full resize-y rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100" id="orchestrator-prompt" value={prompt} onChange={(event) => onPromptChange(event.target.value)} maxLength={4000} rows={5} placeholder="Example: I need Udemy access. Can you check the requirements and start the request?" />
          <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-xs text-slate-500">{prompt.length}/4000 · Sensitive actions require human approval.</span><Button type="submit" disabled={!prompt.trim() || loading}>{loading ? "Routing…" : "Start workflow"} <ArrowRight size={16} /></Button></div>
        </form>
      </Card>
      {error && <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800" role="alert">{error}</div>}
      {plan && <section className="space-y-4">
        <Card className="space-y-3 p-5"><div className="text-[10px] font-bold tracking-[1.15px] text-slate-500">WORKFLOW {plan.workflowId}</div><h2 className="font-heading text-xl font-bold capitalize text-[#14243D]">{plan.intent.replaceAll("_", " ")}</h2><p className="text-sm leading-relaxed text-slate-600">{plan.summary}</p><div className="flex flex-wrap gap-2 text-xs font-semibold text-slate-600"><span className="rounded-full bg-slate-100 px-2.5 py-1">STATUS: {plan.status.replaceAll("_", " ")}</span><span className="rounded-full bg-slate-100 px-2.5 py-1">AGENTS: {plan.agents.join(" → ")}</span>{plan.requiresApproval && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-800">HUMAN APPROVAL REQUIRED</span>}</div></Card>
        <div className="grid gap-4">{plan.steps.map((step, index) => <Card className="space-y-4 p-5" key={step.agent}><div className="flex items-center gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">{index + 1}</span><div><div className="text-[10px] font-bold tracking-[1.15px] text-slate-500">AGENT {step.agent}</div><h3 className="mt-1 text-base font-bold text-[#14243D]">{step.purpose}</h3></div></div>{step.dependsOn.length > 0 && <p className="text-xs text-slate-500">Depends on: {step.dependsOn.join(", ")}</p>}<div className="grid gap-4 sm:grid-cols-2"><div><strong className="text-sm text-[#14243D]">Input</strong><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">{step.input.map((item) => <li key={item}>{item}</li>)}</ul></div><div><strong className="text-sm text-[#14243D]">Output</strong><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">{step.output.map((item) => <li key={item}>{item}</li>)}</ul></div></div>{plan.executions.filter((execution) => execution.agent === step.agent).map((execution) => <div className="grid gap-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm" key={`${execution.agent}-${execution.status}`}><strong className="text-[#14243D]">{execution.status.replaceAll("_", " ")}</strong><span className="text-slate-600">{execution.output}</span></div>)}</Card>)}</div>
      </section>}
    </div>
  );
}
