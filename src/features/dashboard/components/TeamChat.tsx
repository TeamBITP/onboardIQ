import { MessageCircle, Search, Send } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { SessionUser, TeamMessage } from "@/types";

export interface TeamChatProps {
  messages: TeamMessage[];
  currentUser: SessionUser;
  draft: string;
  loading: boolean;
  sending: boolean;
  error: string;
  onDraftChange: (value: string) => void;
  onSend: (event: React.FormEvent<HTMLFormElement>) => void;
}

export function TeamChat({
  messages,
  currentUser,
  draft,
  loading,
  sending,
  error,
  onDraftChange,
  onSend,
}: TeamChatProps) {
  const composerRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "user" | "manager">("all");

  const filteredMessages = useMemo(() => {
    const term = search.trim().toLowerCase();
    return messages.filter((message) => {
      const matchesRole = roleFilter === "all" || message.senderRole === roleFilter;
      const matchesSearch = !term || `${message.senderName} ${message.text}`.toLowerCase().includes(term);
      return matchesRole && matchesSearch;
    });
  }, [messages, roleFilter, search]);

  return (
    <section className="team-chat panel" aria-label="Employee and manager group chat">
      <aside className="team-chat-sidebar">
        <button className="team-new-message" type="button" onClick={() => composerRef.current?.focus()}>
          <MessageCircle size={16} /> New message
        </button>
        <div className="team-chat-sidebar-section">
          <span>PEOPLE</span>
          <button className={`team-chat-person ${roleFilter === "user" ? "selected" : ""}`} onClick={() => setRoleFilter(roleFilter === "user" ? "all" : "user")}>
            <span className="team-person-avatar employee">U</span><span><strong>Utkarsh</strong><small>Employee</small></span>
          </button>
          <button className={`team-chat-person ${roleFilter === "manager" ? "selected" : ""}`} onClick={() => setRoleFilter(roleFilter === "manager" ? "all" : "manager")}>
            <span className="team-person-avatar manager">M</span><span><strong>Manager</strong><small>Manager</small></span>
          </button>
        </div>
      </aside>

      <div className="team-chat-main">
        <header className="team-chat-main-header">
          <div className="team-chat-title"><h2><span className="team-chat-hash">#</span> Onboarding team</h2><p>Shared conversation · Saved in the local database</p></div>
          <label className="team-chat-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search messages" aria-label="Search chat messages" /></label>
        </header>
        <div className="team-chat-tabs" role="group" aria-label="Filter messages">
          {(["all", "user", "manager"] as const).map((filter) => (
            <button type="button" className={roleFilter === filter ? "active" : ""} key={filter} onClick={() => setRoleFilter(filter)}>
              {filter === "all" ? "All" : filter === "user" ? "Employee" : "Manager"}
            </button>
          ))}
          <span>{filteredMessages.length} {filteredMessages.length === 1 ? "message" : "messages"}</span>
        </div>
        <div className="team-chat-feed" aria-live="polite">
          {loading ? <p className="team-chat-placeholder">Loading team messages…</p> : filteredMessages.length === 0 ? (
            <p className="team-chat-placeholder">{messages.length === 0 ? "No messages yet. Start the conversation with the other account." : "No messages match this filter."}</p>
          ) : filteredMessages.map((message) => (
            <article className="team-message" key={message.id}>
              <span className={`team-message-avatar ${message.senderRole}`}>{message.senderName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span>
              <div className="team-message-body">
                <div className="team-message-meta">
                  <strong>{message.senderName}{message.senderUsername === currentUser.username ? " · You" : ""}</strong>
                  <span>{message.senderRole === "manager" ? "Manager" : "Employee"} · {new Date(message.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</span>
                </div>
                <p>{message.text}</p>
              </div>
            </article>
          ))}
        </div>
        {error && <p className="team-chat-error" role="alert">{error}</p>}
        <form className="team-chat-compose" onSubmit={onSend}>
          <input
            ref={composerRef}
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            maxLength={2000}
            placeholder={`Message #onboarding-team as ${currentUser.role === "manager" ? "Manager" : "Employee"}…`}
            aria-label="Message the employee and manager group"
          />
          <button type="submit" disabled={!draft.trim() || sending} aria-label="Send"><Send size={16} /> {sending ? "Sending…" : "Send"}</button>
        </form>
      </div>
    </section>
  );
}