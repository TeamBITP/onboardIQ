import { ArrowRight } from "lucide-react";
import { OrchestrationResult } from "@/types/index";

export interface OrchestratorProps {
  prompt: string;
  plan: OrchestrationResult | null;
  loading: boolean;
  error: string;
  onPromptChange: (value: string) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

export function Orchestrator({
  prompt,
  plan,
  loading,
  error,
  onPromptChange,
  onSubmit,
}: OrchestratorProps) {
  return (
    <div className="page-section orchestrator-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">MULTI-AGENT WORKFLOW</div>
          <h1>Ask the onboarding team</h1>
          <p>The Orchestrator identifies intent, routes specialized agents, and pauses sensitive work for approval.</p>
        </div>
      </div>
      <form className="orchestrator-form panel" onSubmit={onSubmit}>
        <label htmlFor="orchestrator-prompt">What do you need help with?</label>
        <textarea
          id="orchestrator-prompt"
          value={prompt}
          onChange={(event) => onPromptChange(event.target.value)}
          maxLength={4000}
          rows={5}
          placeholder="Example: I need Udemy access. Can you check the requirements and start the request?"
        />
        <div className="orchestrator-form-footer">
          <span>{prompt.length}/4000 · Sensitive actions require human approval.</span>
          <button className="primary-button" type="submit" disabled={!prompt.trim() || loading}>
            {loading ? "Routing…" : "Start workflow"} <ArrowRight size={16} />
          </button>
        </div>
      </form>
      {error && <div className="notice" role="alert"><span>{error}</span></div>}
      {plan && (
        <section className="orchestrator-plan">
          <div className="panel orchestrator-summary">
            <div className="eyebrow">WORKFLOW {plan.workflowId}</div>
            <h2>{plan.intent.replaceAll("_", " ")}</h2>
            <p>{plan.summary}</p>
            <div className="orchestrator-badges"><span>STATUS: {plan.status.replaceAll("_", " ")}</span><span>AGENTS: {plan.agents.join(" → ")}</span>{plan.requiresApproval && <span className="orchestrator-approval">HUMAN APPROVAL REQUIRED</span>}</div>
          </div>
          <div className="orchestrator-tasks">
            {plan.steps.map((step, index) => (
              <article className="panel orchestrator-task" key={step.agent}>
                <div className="orchestrator-task-header">
                  <span className="orchestrator-task-number">{index + 1}</span>
                  <div><div className="eyebrow">AGENT {step.agent}</div><h3>{step.purpose}</h3></div>
                </div>
                {step.dependsOn.length > 0 && <p className="orchestrator-dependencies">Depends on: {step.dependsOn.join(", ")}</p>}
                <div className="orchestrator-task-columns">
                  <div><strong>Input</strong><ul>{step.input.map((item) => <li key={item}>{item}</li>)}</ul></div>
                  <div><strong>Output</strong><ul>{step.output.map((item) => <li key={item}>{item}</li>)}</ul></div>
                </div>
                {plan.executions.filter((execution) => execution.agent === step.agent).map((execution) => (
                  <div className="orchestrator-execution" key={`${execution.agent}-${execution.status}`}><strong>{execution.status.replaceAll("_", " ")}</strong><span>{execution.output}</span></div>
                ))}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}