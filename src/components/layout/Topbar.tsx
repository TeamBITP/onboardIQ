"use client";

import { Bell, LogOut, X } from "lucide-react";
import { useState } from "react";
import type { Section, SessionUser, TeamMessage } from "@/types";

export interface TopbarProps {
  user: SessionUser;
  section: Section;
  onOpenNotification: (message: TeamMessage) => void;
  notifications: TeamMessage[];
  onNotificationsRead: () => void;
  onSignOut: () => void;
}

/** Top header bar with the current section breadcrumb, notifications, and sign-out action. */
export function Topbar({ user, section, onOpenNotification, notifications, onNotificationsRead, onSignOut }: TopbarProps) {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState<string>();
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState("");
  const latest = notifications.find(({ requestId, decisionRequestId }) => requestId || decisionRequestId);

  async function markRead(ids: string[]) {
    setMarking(true);
    setError("");
    try {
      const response = await fetch("/api/chat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      if (!response.ok) throw new Error();
      setDismissed(latest?.id);
      onNotificationsRead();
    } catch {
      setError("Could not mark notifications as read.");
    } finally {
      setMarking(false);
    }
  }

  function openNotification(message: TeamMessage) {
    setDismissed(latest?.id);
    setOpen(false);
    void markRead([message.id]);
    onOpenNotification(message);
  }
  return (
    <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-white/80 px-2.5 backdrop-blur-md sm:h-16 sm:px-[clamp(22px,4vw,57px)]">
      <div className="min-w-0 truncate text-xs text-muted-foreground sm:text-sm">
        <span className="hidden sm:inline">Workspace / </span><strong className="text-foreground">{section}</strong>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-4">
        <div className="sm:relative">
          <button type="button" className="relative grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-primary hover:bg-blue-100" aria-label={`Notifications, ${notifications.length} unread`} aria-expanded={open} onClick={() => {
            setOpen(!open);
            setDismissed(latest?.id);
          }}>
            <Bell size={18} aria-hidden="true" />
            {notifications.length > 0 && <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold text-white" aria-hidden="true">{notifications.length}</span>}
          </button>
          {open && (
            <section className="absolute right-2 top-full z-20 mt-2 w-[min(320px,calc(100vw-76px))] sm:right-0 rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-[#14243D] shadow-xl" aria-label="Notifications">
              <div className="flex justify-between gap-2">
                <strong>Notifications</strong>
                {!!notifications.length && <button className="text-xs font-semibold text-blue-700 hover:underline" type="button" disabled={marking} onClick={() => void markRead(notifications.map(({ id }) => id))}>Mark all as read</button>}
              </div>
              {notifications.length ? (
                <ul className="mt-2 max-h-64 overflow-auto">
                  {notifications.map((item) => (
                  <li className="border-t border-slate-200 first:border-0" key={item.id}><button className="block w-full rounded-md p-2 text-left text-sm [overflow-wrap:anywhere] hover:bg-blue-50" type="button" disabled={marking} onClick={() => openNotification(item)}>{item.text}</button></li>
                ))}</ul>
              ) : <p className="mt-2 text-muted-foreground">No unread notifications.</p>}
              {error && <p role="alert">{error}</p>}
            </section>
          )}
          {!open && latest && dismissed !== latest.id && (
            <div className="absolute right-2 top-full z-20 mt-2 flex w-[min(320px,calc(100vw-76px))] sm:right-0 items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-xl">
              <button className="block flex-1 text-left" type="button" onClick={() => openNotification(latest)}><strong className="block text-[#14243D]">{latest.decisionRequestId ? "Request update" : "New approval request"}</strong><span className="mt-1 block text-slate-500" role="status">{latest.text}</span></button>
              <button className="rounded p-1 text-slate-500 hover:bg-slate-100" type="button" aria-label="Dismiss notification" onClick={() => setDismissed(latest.id)}><X size={16} /></button>
            </div>
          )}
        </div>
        <button className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100" type="button" aria-label="Sign out" onClick={onSignOut}>
          <LogOut size={15} /> <span className="hidden sm:inline">Sign out</span>
        </button>
        <div className="hidden h-8 w-8 place-items-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-800 sm:grid">{user.initials}</div>
      </div>
    </header>
  );
}
