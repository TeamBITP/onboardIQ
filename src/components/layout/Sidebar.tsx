"use client";

import { ChevronDown, Command, MapPin, ShieldCheck } from "lucide-react";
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
    <aside className="!fixed !inset-y-0 !left-0 !z-30 !flex !h-screen !w-64 !shrink-0 !flex-col !overflow-hidden !overscroll-none border-r border-[#ffffff14] bg-[#10213c] px-[15px] py-6 text-slate-100 shadow-[4px_0_18px_rgba(7,26,51,0.12)] max-[1000px]:!w-[215px] max-[720px]:!w-[58px] max-[720px]:items-center max-[720px]:px-2">
      <a
        className="brand max-[720px]:p-0"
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

      <div className="workspace-label max-[720px]:hidden">WORKSPACE</div>
      <button className="location-switcher max-[720px]:hidden" type="button" onClick={onLocationNotice}>
        <span className="location-icon">
          <MapPin size={15} />
        </span>
        <span className="location-copy">
          <strong>Wipro · Bengaluru</strong>
          <small>Kodathi office</small>
        </span>
        <ChevronDown size={15} className="muted-icon" />
      </button>

      <div className="nav-section-label max-[720px]:hidden">MENU</div>
      <nav className="main-nav max-[720px]:mt-[30px] max-[720px]:w-full" aria-label="Main navigation">
        {visibleNavItems.map(({ label, icon: Icon }) => (
          <button
            key={label}
            type="button"
            aria-current={section === label ? "page" : undefined}
            onClick={() => onSelectSection(label)}
            className={`nav-item max-[720px]:mx-auto max-[720px]:h-[42px] max-[720px]:w-[42px] max-[720px]:justify-center max-[720px]:p-0 ${section === label ? "active" : ""}`}
          >
            <Icon size={18} strokeWidth={1.8} />
            <span className="max-[720px]:hidden">{label}</span>
            {label === "Approvals" && pendingCount > 0 && (
              <span className="nav-count">{pendingCount}</span>
            )}
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom max-[720px]:hidden">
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
