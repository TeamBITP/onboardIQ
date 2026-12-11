"use client";

import { Bot, LockKeyhole, MessageCircle, Search, Send } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ChatPeer, SessionUser, TeamMessage } from "@/types";

const dayFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" });
const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" });
function initials(name: string) { return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(); }

export function TeamChat({ peers, messages, currentUser, error, loading, initialRecipient, initialDraft, onSent, onOpenRequest }: {
  peers: ChatPeer[]; messages: TeamMessage[]; currentUser: SessionUser; error?: string; loading: boolean; initialRecipient?: string; initialDraft?: string; onSent: () => void; onOpenRequest: (requestId: string) => void;
}) {
  const [recipient, setRecipient] = useState(initialRecipient ?? "");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState(initialDraft ?? "");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const feed = useRef<HTMLDivElement>(null);
  const latestByPeer = new Map<string, TeamMessage>();
  for (const message of messages) {
    const username = message.senderUsername === currentUser.username ? message.recipientUsername : message.senderUsername;
    if (username) latestByPeer.set(username, message);
  }
  const conversations = peers.map((contact) => ({ contact, latest: latestByPeer.get(contact.username) })).sort((a, b) => (b.latest?.createdAt ?? "").localeCompare(a.latest?.createdAt ?? ""));
  const peer = recipient ? peers.find(({ username }) => username === recipient) : conversations[0]?.contact;
  const searchTerm = search.trim().toLocaleLowerCase();
  const visibleConversations = conversations.filter(({ contact }) => contact.name.toLocaleLowerCase().includes(searchTerm));
  const conversation = messages.filter((message) => message.senderUsername === currentUser.username ? message.recipientUsername === peer?.username : message.senderUsername === peer?.username);
  const latestId = conversation.at(-1)?.id;

  useEffect(() => { if (!recipient && peer) setRecipient(peer.username); }, [peer, recipient]);
  useEffect(() => { const element = feed.current; if (element) element.scrollTop = element.scrollHeight; }, [latestId, peer?.username]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!peer || sending || !draft.trim()) return;
    setSending(true); setSendError("");
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recipient: peer.username, text: draft }) });
      if (!response.ok) throw new Error();
      setDraft(""); onSent();
    } catch { setSendError("Could not send your message. Try again."); }
    finally { setSending(false); }
  }

  return <Card className="grid min-h-[min(680px,76dvh)] grid-cols-1 overflow-hidden shadow-sm lg:sticky lg:top-4 lg:h-[calc(100dvh-124px)] lg:min-h-0 lg:grid-cols-[minmax(215px,29%)_minmax(0,1fr)]" aria-label="Chat">
    <aside className="border-b border-slate-200 bg-linear-to-b from-blue-100/75 to-white p-4 lg:flex lg:min-h-0 lg:flex-col lg:overflow-hidden lg:border-b-0 lg:border-r" aria-label="Conversations">
      <h2 className="mb-4 font-heading text-xl font-bold text-[#14243D]">Chat</h2>
      <label className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 text-slate-500 focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100"><Search size={17} aria-hidden="true" /><input className="h-9 w-full min-w-0 border-0 bg-transparent text-sm outline-none placeholder:text-slate-400" type="search" aria-label="Search conversations" placeholder="Search conversations" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <ul className="mt-3 grid max-h-40 gap-1 overflow-y-auto lg:min-h-0 lg:flex-1 lg:max-h-none">
        {visibleConversations.map(({ contact, latest }) => <li key={contact.username}><button type="button" className={`flex w-full items-center gap-2 rounded-lg border p-2 text-left transition ${contact.username === peer?.username ? "border-blue-200 bg-blue-50" : "border-transparent hover:bg-white"}`} aria-current={contact.username === peer?.username ? "true" : undefined} disabled={sending} onClick={() => { if (contact.username === peer?.username) return; setRecipient(contact.username); setDraft(""); setSendError(""); }}><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-100 text-xs font-bold text-blue-800" aria-hidden="true">{initials(contact.name)}</span><span className="min-w-0 flex-1"><strong className="block truncate text-sm text-[#14243D]">{contact.name}</strong><span className="block truncate text-xs text-slate-500">{latest ? latest.text : "No messages yet"}</span></span>{latest && <time className="self-start pt-1 text-[10px] text-slate-500" dateTime={latest.createdAt}>{dayFormat.format(new Date(latest.createdAt))}</time>}</button></li>)}
      </ul>
      {!visibleConversations.length && <p className="mt-3 px-1 text-sm text-slate-500">{loading ? "Loading conversations…" : searchTerm ? "No conversations match your search." : "No conversations available."}</p>}
    </aside>
    <div className="flex min-h-0 min-w-0 flex-col bg-linear-to-br from-blue-50 to-teal-50">
      <header className="flex items-center gap-3 border-b border-blue-200 bg-white/85 px-5 py-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-100 text-blue-800" aria-hidden="true">{peer ? initials(peer.name) : <MessageCircle size={20} />}</span><div><h3 className="font-heading text-sm font-bold text-[#14243D]">{peer?.name ?? "Direct messages"}</h3>{peer && <p className="text-xs text-slate-500">{currentUser.role === "manager" ? "Employee" : "Onboarding manager"}</p>}</div></header>
      <p className="flex items-center gap-2 px-5 py-3 text-xs text-slate-600"><LockKeyhole size={15} aria-hidden="true" /> Private to chat participants. Approval requests are sent automatically and labeled “Sent by the agent.”</p>
      <div className="flex h-[clamp(240px,49dvh,530px)] min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-3 lg:h-auto" ref={feed} role="log" aria-label="Conversation">
        {!conversation.length && <p className="m-auto text-sm text-slate-500">{loading ? "Loading messages…" : peer ? "No messages yet." : "No chat contact is available."}</p>}
        {conversation.map((message, index) => { const { requestId } = message; const date = new Date(message.createdAt); const day = dayFormat.format(date); const previous = conversation[index - 1]; const startsDay = !previous || day !== dayFormat.format(new Date(previous.createdAt)); const own = message.senderUsername === currentUser.username; return <Fragment key={message.id}>{startsDay && <time className="mx-auto rounded-full bg-slate-200 px-3 py-1 text-[11px] text-slate-600" dateTime={message.createdAt}>{day}</time>}<article className={`max-w-[90%] ${own ? "self-end" : "self-start"}`}><div className={`mb-1 flex flex-wrap gap-2 text-[11px] text-slate-500 ${own ? "justify-end" : ""}`}><strong>{message.senderRole === "agent" ? "OnboardIQ agent" : own ? "You" : message.senderName}</strong><time dateTime={message.createdAt}>{timeFormat.format(date)}</time></div><div className={`rounded-2xl border px-3 py-2.5 text-sm ${own ? "rounded-tr-sm border-primary bg-primary text-white" : "rounded-tl-sm border-slate-200 bg-white text-slate-700"}`}>{message.senderRole === "agent" && <span className={`mb-1 flex items-center gap-1 text-xs font-semibold ${own ? "text-blue-100" : "text-teal-700"}`}><Bot size={14} aria-hidden="true" /> Sent by the agent</span>}<p className="whitespace-pre-wrap break-words">{message.text}</p>{requestId && <button type="button" className={`mt-2 text-xs font-semibold underline ${own ? "text-blue-100" : "text-blue-700"}`} onClick={() => onOpenRequest(requestId)}>{currentUser.role === "manager" ? "Open approvals" : "View approval status"}</button>}</div></article></Fragment>; })}
      </div>
      {(sendError || error) && <p className="px-5 py-2 text-sm text-red-600" role="alert">{sendError || error}</p>}
      <form className="m-3 flex gap-2 rounded-xl border border-blue-300 bg-white p-1.5 focus-within:ring-2 focus-within:ring-blue-200" onSubmit={send}><input className="min-w-0 flex-1 border-0 bg-transparent px-2 text-sm outline-none placeholder:text-slate-400" aria-label="Message" placeholder="Write a message…" value={draft} maxLength={2000} disabled={!peer || sending} onChange={(event) => setDraft(event.target.value)} /><Button type="submit" disabled={!peer || !draft.trim() || sending}><Send size={16} aria-hidden="true" /><span>Send</span></Button></form>
    </div>
  </Card>;
}
