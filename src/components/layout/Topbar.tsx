"use client";

import { Bell, LogOut } from "lucide-react";
import type { Section, SessionUser } from "@/types";

export interface TopbarProps {
  user: SessionUser;
  section: Section;
  onSelectApprovals: () => void;
  onSignOut: () => void;
}

/** Top header bar with current section breadcrumb, demo badge, and sign-out action. */
export function Topbar({ user, section, onSelectApprovals, onSignOut }: TopbarProps) {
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
          <button
            type="button"
            className="icon-button"
            aria-label="Approvals"
            onClick={onSelectApprovals}
          >
            <Bell size={18} />
          </button>
        )}
        <button className="sign-out-button" type="button" onClick={onSignOut}>
          <LogOut size={15} /> <span>Sign out</span>
        </button>
        <div className="top-avatar">{user.initials}</div>
      </div>
    </header>
  );
}
