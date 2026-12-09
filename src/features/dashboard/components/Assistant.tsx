"use client";

import {
  ArrowRight,
  BookOpen,
  CircleHelp,
  ClipboardList,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EXAMPLE_PROMPTS } from "@/lib/constants";
import type { ChatMessage, OrchestrationResult } from "@/types";

export interface AssistantProps {
  messages: ChatMessage[];
  query: string;
  sending: boolean;
  canCreateRequest: boolean;
  onQueryChange: (value: string) => void;
  onSend: (text?: string) => void;
  onRequest: () => void;
}

interface CreatedRequestSummary {
  taskId: string;
  title: string;
  category: string;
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
    typeof data.title !== "string" ||
    typeof data.category !== "string" ||
    typeof data.status !== "string"
  ) {
    return null;
  }
  return {
    taskId: data.taskId,
    title: data.title,
    category: data.category,
    status: data.status,
  };
}

/** Conversational onboarding assistant backed by local records and orchestration. */
export function Assistant({
  messages,
  query,
  sending,
  canCreateRequest,
  onQueryChange,
  onSend,
  onRequest,
}: AssistantProps) {
  return (
    <div className="assistant-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">ONBOARDING SUPPORT</div>
          <h1>AI assistant</h1>
          <p>Answers based on local, structured onboarding records.</p>
        </div>
        <span className="online-tag page-ready">
          <span /> ONLINE
        </span>
      </div>

      <div className="chat-panel">
        <div className="chat-top">
          <div className="agent-icon">
            <Sparkles size={18} />
          </div>
          <div>
            <strong>OnboardIQ assistant</strong>
            <span>Local search · Bengaluru demo</span>
          </div>
          <span className="chat-safe">
            <ShieldCheck size={14} /> Verified sources only
          </span>
        </div>

        <div className="messages">
          {messages.map((message, index) => {
            const createdRequest = extractCreatedRequest(message.workflow);

            return (
              <div className={`message-row ${message.role}`} key={`${message.role}-${index}`}>
                {message.role === "assistant" && (
                  <div className="message-avatar">
                    <Sparkles size={14} />
                  </div>
                )}
                <div className="message-content">
                  <div className="message-bubble">{message.text}</div>

                  {createdRequest && (
                    <div className="assistant-section">
                      <div className="assistant-section-label">
                        <ClipboardList size={12} /> CREATED REQUEST
                      </div>
                      <div className="created-request-card">
                        <div className="request-title-row">
                          <strong>{createdRequest.title}</strong>
                          <StatusBadge status={createdRequest.status} />
                        </div>
                        <div className="request-meta">
                          <span>ID: {createdRequest.taskId}</span>
                          <span>·</span>
                          <span>{createdRequest.category}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {message.workflow && (
                    <div className="assistant-section">
                      <div className="assistant-section-label">WORKFLOW &amp; AGENTS</div>
                      <div className="source-card">
                        <div className="orchestrator-badges">
                          <span>WORKFLOW: {message.workflow.workflowId}</span>
                          <span>
                            STATUS: {message.workflow.status.replaceAll("_", " ")}
                          </span>
                          <span>AGENTS: {message.workflow.agents.join(" → ")}</span>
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
                    </div>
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
          {sending && (
            <div className="typing-indicator">
              <span />
              <span />
              <span /> Coordinating onboarding agents…
            </div>
          )}
        </div>

        {messages.length < 2 && (
          <div className="example-prompts">
            <span>TRY ASKING</span>
            {EXAMPLE_PROMPTS.map((example) => (
              <button type="button" key={example} onClick={() => onSend(example)}>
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
            placeholder="Ask a question about your onboarding…"
            aria-label="Ask the assistant"
          />
          <button
            className="send-button"
            type="submit"
            disabled={!query.trim() || sending}
            aria-label="Send"
          >
            <Send size={17} />
          </button>
        </form>

        <div className="chat-disclaimer">
          Demo content may be incomplete. For authoritative information, contact your Wipro
          onboarding representative.
        </div>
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
