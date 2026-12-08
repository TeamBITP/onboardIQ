"use client";

import { ArrowRight, CircleHelp, Send, ShieldCheck, Sparkles } from "lucide-react";
import { EXAMPLE_PROMPTS } from "@/lib/constants";
import type { ChatMessage } from "@/types";

export interface AssistantProps {
  messages: ChatMessage[];
  query: string;
  sending: boolean;
  canCreateRequest: boolean;
  onQueryChange: (value: string) => void;
  onSend: (text?: string) => void;
  onRequest: () => void;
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
          {messages.map((message, index) => (
            <div className={`message-row ${message.role}`} key={`${message.role}-${index}`}>
              {message.role === "assistant" && (
                <div className="message-avatar">
                  <Sparkles size={14} />
                </div>
              )}
              <div className="message-content">
                <div className="message-bubble">{message.text}</div>
                {message.sources && message.sources.length > 0 && (
                  <div className="source-list">
                    {message.sources.map((source) => (
                      <div className="source-card" key={source.id}>
                        <div>
                          <strong>{source.title}</strong>
                          <span>
                            {source.category} · {source.location}
                          </span>
                        </div>
                        {source.isDemo && <span className="source-demo">DEMO DATA</span>}
                        <p>{source.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {sending && (
            <div className="typing-indicator">
              <span />
              <span />
              <span /> Searching the local directory…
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
