"use client";

import { ArrowRight, ChevronDown, Command, MapPin, ShieldCheck } from "lucide-react";
import { NAV_ITEMS } from "@/lib/constants";
import type { Section, SessionUser } from "@/types";

export interface SidebarProps {
  user: SessionUser;
  section: Section;
  pendingCount: number;
  onSelectSection: (section: Section) => void;
  onLocationNotice: () => void;
}

/** Primary application sidebar with workspace switcher, navigation, and user profile. */
export function Sidebar({
  user,
  section,
  pendingCount,
  onSelectSection,
  onLocationNotice,
}: SidebarProps) {
  const visibleNavItems = NAV_ITEMS.filter(
    ({ label }) =>
      ((label !== "Approvals" && label !== "Employee tracking") || user.role === "manager") &&
      (label !== "Onboarding" || user.role === "user"),
  );

  return (
    <aside className="sidebar">
      <a
        className="brand"
        href="#"
        onClick={(event) => {
          event.preventDefault();
          onSelectSection("Overview");
        }}
      >
        <span className="brand-mark">
          <Command size={19} strokeWidth={2.2} />
        </span>
        <span>
          onboard<span className="brand-iq">IQ</span>
        </span>
      </a>

      <div className="workspace-label">WORKSPACE</div>
      <button className="location-switcher" type="button" onClick={onLocationNotice}>
        <span className="location-icon">
          <MapPin size={15} />
        </span>
        <span className="location-copy">
          <strong>Wipro · Bengaluru</strong>
          <small>Kodathi office</small>
        </span>
        <ChevronDown size={15} className="muted-icon" />
      </button>

      <div className="nav-section-label">MENU</div>
      <nav className="main-nav" aria-label="Main navigation">
        {visibleNavItems.map(({ label, icon: Icon }) => (
          <button
            key={label}
            type="button"
            aria-current={section === label ? "page" : undefined}
            onClick={() => onSelectSection(label)}
            className={`nav-item${label === "Chat" ? " nav-chat" : ""}${section === label ? " active" : ""}`}
            aria-label={label === "Chat" ? "Chat" : undefined}
          >
            <Icon size={label === "Chat" ? 22 : 18} strokeWidth={1.8} aria-hidden="true" />
            <span>{label}</span>
            {label === "Chat" && <ArrowRight className="nav-chat-arrow" size={16} aria-hidden="true" />}
            {label === "Approvals" && pendingCount > 0 && (
              <span className="nav-count">{pendingCount}</span>
            )}
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="privacy-card">
          <ShieldCheck size={17} />
          <div>
            <strong>Private by design</strong>
            <span>Workspace data</span>
          </div>
        </div>
        <div className="profile">
          <div className="avatar">{user.initials}</div>
          <div className="profile-copy">
            <strong>{user.name}</strong>
            <span>{user.role === "manager" ? "Manager · Bengaluru" : "New joiner · Bengaluru"}</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
