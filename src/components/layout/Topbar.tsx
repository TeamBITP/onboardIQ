"use client";

import { Bell, LogOut, X } from "lucide-react";
import { useState } from "react";
import type { Section, SessionUser, TeamMessage } from "@/types";

export interface TopbarProps {
  user: SessionUser;
  section: Section;
  onSelectApprovals: () => void;
  notifications: TeamMessage[];
  onNotificationsRead: () => void;
  onSignOut: () => void;
}

/** Top header bar with current section breadcrumb, demo badge, and sign-out action. */
export function Topbar({ user, section, onSelectApprovals, notifications, onNotificationsRead, onSignOut }: TopbarProps) {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState<string>();
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState("");
  const latest = notifications[0];

  async function markRead() {
    setMarking(true);
    setError("");
    try {
      const response = await fetch("/api/chat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: notifications.map(({ id }) => id) }),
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

  function openApprovals() {
    setDismissed(latest?.id);
    setOpen(false);
    onSelectApprovals();
  }
  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-[clamp(22px,4vw,57px)]">
      <div className="text-[11px] text-slate-500">
        Workspace <span>/</span> <strong>{section}</strong>
      </div>
      <div className="flex items-center gap-4">
        <span className="inline-flex h-7 items-center gap-1.5 rounded-md border border-blue-100 bg-blue-50 px-2 text-[10px] font-semibold text-blue-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Prototype mode
        </span>
        {user.role === "manager" && (
          <div className="relative">
            <button type="button" className="grid h-8 w-8 place-items-center rounded-md text-slate-500 hover:bg-slate-100" aria-label={`Notifications, ${notifications.length} unread`} aria-expanded={open} onClick={() => {
              setOpen(!open);
              setDismissed(latest?.id);
            }}>
              <Bell size={18} aria-hidden="true" />
              {notifications.length > 0 && <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold text-white" aria-hidden="true">{notifications.length}</span>}
            </button>
            {open && (
              <section className="absolute right-0 top-11 z-20 w-[min(320px,calc(100vw-28px))] rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-[#14243D] shadow-xl" aria-label="Request notifications">
                <div className="flex justify-between gap-2">
                  <strong>Notifications</strong>
                  {!!notifications.length && <button className="text-xs font-semibold text-blue-700 hover:underline" type="button" disabled={marking} onClick={() => void markRead()}>Mark all as read</button>}
                </div>
                {notifications.length ? (
                  <ul className="mt-2 max-h-64 overflow-auto">
                    {notifications.map((item) => (
                    <li className="border-t border-slate-200 first:border-0" key={item.id}><button className="block w-full rounded-md p-2 text-left text-sm hover:bg-blue-50" type="button" onClick={openApprovals}>{item.text}</button></li>
                  ))}</ul>
                ) : <p>No unread request notifications.</p>}
                {error && <p role="alert">{error}</p>}
              </section>
            )}
            {!open && latest && dismissed !== latest.id && (
              <div className="absolute right-0 top-11 z-20 flex w-[min(320px,calc(100vw-28px))] items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-xl">
                <button className="block flex-1 text-left" type="button" onClick={openApprovals}><strong className="block text-[#14243D]">New approval request</strong><span className="mt-1 block text-slate-500" role="status">{latest.text}</span></button>
                <button className="rounded p-1 text-slate-500 hover:bg-slate-100" type="button" aria-label="Dismiss notification" onClick={() => setDismissed(latest.id)}><X size={16} /></button>
              </div>
            )}
          </div>
        )}
        <button className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100" type="button" onClick={onSignOut}>
          <LogOut size={15} /> <span>Sign out</span>
        </button>
        <div className="grid h-8 w-8 place-items-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">{user.initials}</div>
      </div>
    </header>
  );
}
