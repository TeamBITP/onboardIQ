import { Bot, LockKeyhole, MessageCircle, Search, Send } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import type { ChatPeer, SessionUser, TeamMessage } from "@/types";

const dayFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" });
const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" });

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

export function TeamChat({ peers, messages, currentUser, error, loading, initialRecipient, initialDraft, onSent, onOpenRequest }: {
  peers: ChatPeer[];
  messages: TeamMessage[];
  currentUser: SessionUser;
  error?: string;
  loading: boolean;
  initialRecipient?: string;
  initialDraft?: string;
  onSent: () => void;
  onOpenRequest: (requestId: string) => void;
}) {
  const [recipient, setRecipient] = useState(initialRecipient ?? "");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState(initialDraft ?? "");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const feed = useRef<HTMLDivElement>(null);
  const latestByPeer = new Map<string, TeamMessage>();
  for (const message of messages) {
    const username = message.senderUsername === currentUser.username
      ? message.recipientUsername
      : message.senderUsername;
    if (username) latestByPeer.set(username, message);
  }
  const conversations = peers.map((contact) => ({ contact, latest: latestByPeer.get(contact.username) }))
    .sort((a, b) => (b.latest?.createdAt ?? "").localeCompare(a.latest?.createdAt ?? ""));
  const peer = recipient ? peers.find(({ username }) => username === recipient) : conversations[0]?.contact;
  const searchTerm = search.trim().toLocaleLowerCase();
  const visibleConversations = conversations.filter(({ contact }) =>
    contact.name.toLocaleLowerCase().includes(searchTerm),
  );
  const conversation = messages.filter((message) =>
    message.senderUsername === currentUser.username
      ? message.recipientUsername === peer?.username
      : message.senderUsername === peer?.username,
  );
  const latestId = conversation.at(-1)?.id;

  useEffect(() => {
    if (!recipient && peer) setRecipient(peer.username);
  }, [peer, recipient]);

  useEffect(() => {
    const element = feed.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [latestId, peer?.username]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!peer || sending || !draft.trim()) return;
    setSending(true);
    setSendError("");
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipient: peer.username, text: draft }),
      });
      if (!response.ok) throw new Error();
      setDraft("");
      onSent();
    } catch {
      setSendError("Could not send your message. Try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="panel dm-chat" aria-label="Chat">
      <aside className="dm-conversations" aria-label="Conversations">
        <h2>Chat</h2>
        <label className="dm-search">
          <Search size={17} aria-hidden="true" />
          <input type="search" aria-label="Search conversations" placeholder="Search conversations" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <ul className="dm-contact-list">
          {visibleConversations.map(({ contact, latest }) => (
            <li key={contact.username}><button type="button" className="dm-contact" aria-current={contact.username === peer?.username ? "true" : undefined} disabled={sending} onClick={() => {
              if (contact.username === peer?.username) return;
              setRecipient(contact.username);
              setDraft("");
              setSendError("");
            }}>
              <span className="dm-avatar" aria-hidden="true">{initials(contact.name)}</span>
              <span className="dm-contact-copy">
                <strong>{contact.name}</strong>
                <span>{latest ? latest.text : "No messages yet"}</span>
              </span>
              {latest && <time dateTime={latest.createdAt}>{dayFormat.format(new Date(latest.createdAt))}</time>}
            </button></li>
          ))}
        </ul>
        {!visibleConversations.length && <p className="dm-list-empty">{loading ? "Loading conversations…" : searchTerm ? "No conversations match your search." : "No conversations available."}</p>}
      </aside>
      <div className="dm-thread">
        <header className="dm-header">
          <span className="dm-avatar" aria-hidden="true">{peer ? initials(peer.name) : <MessageCircle size={20} />}</span>
          <div><h3>{peer?.name ?? "Direct messages"}</h3>{peer && <p>{currentUser.role === "manager" ? "Employee" : "Onboarding manager"}</p>}</div>
        </header>
        <p className="dm-disclaimer"><LockKeyhole size={15} aria-hidden="true" /> Private to chat participants. Approval requests are sent automatically and labeled “Sent by the agent.”</p>
        <div className="dm-feed" ref={feed} role="log" aria-label="Conversation">
          {!conversation.length && <p className="dm-empty">{loading ? "Loading messages…" : peer ? "No messages yet." : "No chat contact is available."}</p>}
          {conversation.map((message, index) => {
            const { requestId } = message;
            const date = new Date(message.createdAt);
            const day = dayFormat.format(date);
            const previous = conversation[index - 1];
            const startsDay = !previous || day !== dayFormat.format(new Date(previous.createdAt));
            return (
              <Fragment key={message.id}>
                {startsDay && <time className="dm-date" dateTime={message.createdAt}>{day}</time>}
                <article className={`dm-message ${message.senderUsername === currentUser.username ? "dm-own" : ""}`}>
                  <div className="dm-meta">
                    <strong>{message.senderRole === "agent" ? "OnboardIQ agent" : message.senderUsername === currentUser.username ? "You" : message.senderName}</strong>
                    <time dateTime={message.createdAt}>{timeFormat.format(date)}</time>
                  </div>
                  <div className="dm-bubble">
                    {message.senderRole === "agent" && <span className="dm-agent"><Bot size={14} aria-hidden="true" /> Sent by the agent</span>}
                    <p>{message.text}</p>
                    {requestId && (
                      <button type="button" onClick={() => onOpenRequest(requestId)}>
                        {currentUser.role === "manager" ? "Open approvals" : "View approval status"}
                      </button>
                    )}
                  </div>
                </article>
              </Fragment>
            );
          })}
        </div>
        {(sendError || error) && <p className="dm-error" role="alert">{sendError || error}</p>}
        <form className="team-chat-compose dm-compose" onSubmit={send}>
          <input aria-label="Message" placeholder="Write a message…" value={draft} maxLength={2000} disabled={!peer || sending} onChange={(event) => setDraft(event.target.value)} />
          <button type="submit" disabled={!peer || !draft.trim() || sending}><Send size={16} aria-hidden="true" /> Send</button>
        </form>
      </div>
    </section>
  );
}
