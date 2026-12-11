"use client";

import {
  ArrowRight,
  ChevronsLeft,
  ChevronsRight,
  Command,
  Sparkles,
} from "lucide-react";
import { type CSSProperties, useState } from "react";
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
export function Sidebar({ user, section, pendingCount, onSelectSection, onLocationNotice }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const visibleNavItems = NAV_ITEMS.filter(
    ({ label }) =>
      ((label !== "Approvals" && label !== "Employee tracking") || user.role === "manager") &&
      (label !== "Onboarding" || user.role === "user"),
  );

  const toggleCollapsed = () => setCollapsed((current) => !current);

  return (
    <aside
      aria-label="Primary navigation"
      data-collapsed={collapsed}
      className="sidebar-shell group fixed inset-y-0 left-0 z-30 flex h-screen w-[var(--sidebar-width)] shrink-0 flex-col overflow-hidden border-r border-[var(--sidebar-border)] bg-[var(--sidebar-surface)] px-3 py-4 text-[var(--sidebar-ink)] shadow-[8px_0_30px_rgba(74,54,120,0.06)] transition-[width] duration-300 ease-[cubic-bezier(.22,1,.36,1)] max-[720px]:w-[72px] max-[720px]:items-center max-[720px]:px-2"
      style={{ "--sidebar-width": collapsed ? "76px" : "256px" } as CSSProperties}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !collapsed) toggleCollapsed();
      }}
    >
      <div className="flex w-full items-center justify-between gap-2 px-1">
        <button className="flex min-w-0 items-center gap-2.5 rounded-xl px-1.5 py-1.5 text-left outline-none transition hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-violet-400/70" type="button" aria-label="Go to overview" onClick={() => onSelectSection("Overview")}>
          <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-[13px] bg-[linear-gradient(145deg,#6d5dfc,#8b5cf6_52%,#38bdf8)] text-white shadow-[0_8px_18px_rgba(113,91,246,0.25)]">
            <span className="absolute -right-2 -top-2 size-6 rounded-full bg-white/30 blur-md" />
            <Command className="relative" size={18} strokeWidth={2.4} />
          </span>
          <span className="truncate text-[15px] font-semibold tracking-[-0.04em] text-slate-900 transition-opacity duration-200 group-data-[collapsed=true]:pointer-events-none group-data-[collapsed=true]:w-0 group-data-[collapsed=true]:opacity-0 max-[720px]:pointer-events-none max-[720px]:w-0 max-[720px]:opacity-0">onboard<span className="text-violet-600">IQ</span></span>
        </button>
        <button className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-white hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-violet-400/70 group-data-[collapsed=true]:absolute group-data-[collapsed=true]:right-2 max-[720px]:hidden" type="button" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={toggleCollapsed}>
          {collapsed ? <ChevronsRight size={17} /> : <ChevronsLeft size={17} />}
        </button>
      </div>

      <div className="mb-2 mt-8 flex w-full items-center gap-2 px-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-400 group-data-[collapsed=true]:mt-8 group-data-[collapsed=true]:justify-center group-data-[collapsed=true]:px-0 max-[720px]:mt-8">
        <span className="group-data-[collapsed=true]:hidden max-[720px]:hidden">Workspace</span>
        <span className="h-px flex-1 bg-violet-100 group-data-[collapsed=true]:hidden max-[720px]:hidden" />
        <Sparkles className="hidden text-violet-400 group-data-[collapsed=true]:block max-[720px]:block" size={13} />
      </div>

      <nav className="grid w-full gap-1" aria-label="Main navigation">
        {visibleNavItems.map(({ label, icon: Icon }) => {
          const isActive = section === label;
          const isAssistant = label === "AI assistant";
          return (
            <button key={label} type="button" aria-current={isActive ? "page" : undefined} aria-label={label} title={collapsed || label !== "AI assistant" ? label : undefined} onClick={() => onSelectSection(label)} className={`group/nav relative flex min-h-10 w-full items-center gap-3 rounded-xl px-2.5 text-left text-xs font-medium transition-all duration-200 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-violet-400/70 group-data-[collapsed=true]:justify-center group-data-[collapsed=true]:px-0 max-[720px]:mx-auto max-[720px]:size-11 max-[720px]:justify-center max-[720px]:p-0 ${isActive && !isAssistant ? "bg-violet-50 text-violet-700 shadow-[inset_0_0_0_1px_rgba(139,92,246,0.10)]" : "text-slate-500 hover:bg-white/80 hover:text-slate-900"} ${isAssistant ? isActive ? "mt-2 min-h-[52px] border border-violet-400/60 bg-[linear-gradient(115deg,#5548d9,#7438d2_58%,#2563eb)] text-white shadow-[0_10px_24px_rgba(91,76,217,0.28),inset_0_1px_0_rgba(255,255,255,0.25)] before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-white" : "mt-2 min-h-[48px] border border-violet-200/90 bg-white/80 text-violet-700 shadow-[0_4px_14px_rgba(91,76,217,0.08)] hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800" : ""}`}>
              <span className={`grid size-8 shrink-0 place-items-center rounded-lg transition-all duration-200 ${isAssistant ? isActive ? "bg-white/15 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22)]" : "bg-violet-100 text-violet-700 group-hover/nav:bg-violet-200" : isActive ? "bg-white/75 text-violet-600" : "text-slate-400 group-hover/nav:text-slate-600"}`}>
                <Icon className="transition-transform duration-200 group-hover/nav:scale-110" size={isAssistant ? 18 : 17} strokeWidth={isActive ? 2.1 : 1.8} aria-hidden="true" />
              </span>
              <span className="truncate transition-opacity duration-200 group-data-[collapsed=true]:pointer-events-none group-data-[collapsed=true]:w-0 group-data-[collapsed=true]:opacity-0 max-[720px]:pointer-events-none max-[720px]:w-0 max-[720px]:opacity-0">{label}</span>
              {isAssistant && <ArrowRight className="ml-auto transition-transform group-hover/nav:translate-x-0.5 group-data-[collapsed=true]:hidden max-[720px]:hidden" size={15} aria-hidden="true" />}
              {label === "Approvals" && pendingCount > 0 && <span className="ml-auto min-w-5 rounded-full bg-rose-100 px-1.5 py-0.5 text-center text-[10px] font-bold text-rose-600 group-data-[collapsed=true]:absolute group-data-[collapsed=true]:right-1 group-data-[collapsed=true]:top-1 max-[720px]:absolute max-[720px]:right-0 max-[720px]:top-0">{pendingCount}</span>}
            </button>
          );
        })}
      </nav>

    </aside>
  );
}
