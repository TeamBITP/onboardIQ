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
    <header className="topbar">
      <div className="breadcrumb">
        Workspace <span>/</span> <strong>{section}</strong>
      </div>
      <div className="topbar-actions">
        <span className="demo-pill">
          <span /> Prototype mode
        </span>
        {user.role === "manager" && (
          <div className="request-notifications">
            <button type="button" className="icon-button" aria-label={`Notifications, ${notifications.length} unread`} aria-expanded={open} onClick={() => {
              setOpen(!open);
              setDismissed(latest?.id);
            }}>
              <Bell size={18} aria-hidden="true" />
              {notifications.length > 0 && <span className="notification-count" aria-hidden="true">{notifications.length}</span>}
            </button>
            {open && (
              <section className="notification-popover" aria-label="Request notifications">
                <div className="notification-heading">
                  <strong>Notifications</strong>
                  {!!notifications.length && <button type="button" disabled={marking} onClick={() => void markRead()}>Mark all as read</button>}
                </div>
                {notifications.length ? (
                  <ul>{notifications.map((item) => (
                    <li key={item.id}><button type="button" onClick={openApprovals}>{item.text}</button></li>
                  ))}</ul>
                ) : <p>No unread request notifications.</p>}
                {error && <p role="alert">{error}</p>}
              </section>
            )}
            {!open && latest && dismissed !== latest.id && (
              <div className="notification-popover notification-toast">
                <button type="button" onClick={openApprovals}><strong>New approval request</strong><span role="status">{latest.text}</span></button>
                <button type="button" aria-label="Dismiss notification" onClick={() => setDismissed(latest.id)}><X size={16} /></button>
              </div>
            )}
          </div>
        )}
        <button className="sign-out-button" type="button" onClick={onSignOut}>
          <LogOut size={15} /> <span>Sign out</span>
        </button>
        <div className="top-avatar">{user.initials}</div>
      </div>
    </header>
  );
}
