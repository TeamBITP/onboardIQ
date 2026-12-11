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
export function Sidebar({ user, section, pendingCount, onSelectSection, onLocationNotice }: SidebarProps) {
  const visibleNavItems = NAV_ITEMS.filter(
    ({ label }) =>
      ((label !== "Approvals" && label !== "Employee tracking") || user.role === "manager") &&
      (label !== "Onboarding" || user.role === "user"),
  );

  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex h-screen w-64 shrink-0 flex-col overflow-hidden overscroll-none border-r border-white/10 bg-[#10213c] px-[15px] py-6 text-slate-100 shadow-[4px_0_18px_rgba(7,26,51,0.12)] max-[1000px]:w-[215px] max-[720px]:w-[58px] max-[720px]:items-center max-[720px]:px-2">
      <a
        className="flex items-center gap-2.5 px-2 text-xl font-extrabold tracking-[-1px] text-white no-underline max-[720px]:p-0"
        href="#"
        onClick={(event) => {
          event.preventDefault();
          onSelectSection("Overview");
        }}
      >
        <span className="grid size-8 place-items-center rounded-[10px] bg-gradient-to-br from-[#2b82e0] to-[#1769d2] text-white shadow-[0_4px_10px_rgba(23,105,210,0.25)]">
          <Command size={19} strokeWidth={2.2} />
        </span>
        <span>
          onboard<span className="text-[#56d3c1]">IQ</span>
        </span>
      </a>

      <div className="mb-2.5 mt-[39px] px-2 text-[9px] font-bold tracking-[1.15px] text-[#91a6c2] max-[720px]:hidden">WORKSPACE</div>
      <button className="flex w-full items-center gap-2.5 rounded-[9px] border border-white/10 bg-white/5 px-2 py-2.5 text-left transition hover:bg-white/10 max-[720px]:hidden" type="button" onClick={onLocationNotice}>
        <span className="grid size-[30px] shrink-0 place-items-center rounded-lg bg-[#16a99524] text-[#76e0d0]"><MapPin size={15} /></span>
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <strong className="text-[11px] font-bold text-[#f5f8fd]">Wipro · Bengaluru</strong>
          <small className="text-[10px] text-[#a7b8ce]">Kodathi office</small>
        </span>
        <ChevronDown size={15} className="shrink-0 text-[#a7b8ce]" />
      </button>

      <div className="mb-2.5 mt-[30px] px-2 text-[9px] font-bold tracking-[1.15px] text-[#91a6c2] max-[720px]:hidden">MENU</div>
      <nav className="grid gap-1 max-[720px]:mt-[30px] max-[720px]:w-full" aria-label="Main navigation">
        {visibleNavItems.map(({ label, icon: Icon }) => (
          <button
            key={label}
            type="button"
            aria-current={section === label ? "page" : undefined}
            onClick={() => onSelectSection(label)}
            className={`flex min-h-10 items-center gap-2.5 rounded-lg px-2.5 text-left text-xs text-[#b7c5d8] transition hover:bg-white/10 hover:text-white max-[720px]:mx-auto max-[720px]:h-[42px] max-[720px]:w-[42px] max-[720px]:justify-center max-[720px]:p-0${label === "AI assistant" ? section === label ? " mt-2.5 min-h-[54px] border border-[#885318] bg-[#ffe6b3] px-[15px] text-[15px] font-[750] text-black shadow-[inset_0_0_0_2px_#885318] hover:bg-[#ffe9bc] hover:text-black focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-[3px] max-[720px]:w-[42px] max-[720px]:min-h-12 max-[720px]:rounded-[14px_14px_14px_5px] max-[720px]:px-0 [&_svg]:text-black" : " mt-2.5 min-h-[54px] border border-[#f7d58f] bg-[#f6bd66] px-[15px] text-[15px] font-[750] text-black shadow-[0_4px_12px_#080e1f38] hover:bg-[#ffe9bc] hover:text-black focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-[3px] max-[720px]:w-[42px] max-[720px]:min-h-12 max-[720px]:rounded-[14px_14px_14px_5px] max-[720px]:px-0 [&_svg]:text-black" : ""}${section === label && label !== "AI assistant" ? " bg-[#1769d233] font-bold text-white" : ""}`}
            aria-label={label === "AI assistant" ? "AI assistant" : undefined}
          >
            <Icon size={label === "AI assistant" ? 22 : 18} strokeWidth={1.8} aria-hidden="true" />
            <span className="max-[720px]:hidden">{label}</span>
            {label === "AI assistant" && <ArrowRight className="max-[720px]:hidden" size={16} aria-hidden="true" />}
            {label === "Approvals" && pendingCount > 0 && (
              <span className="ml-auto min-w-5 rounded-full bg-[#df744c] px-1 text-center text-[10px] font-bold text-white">{pendingCount}</span>
            )}
          </button>
        ))}
      </nav>

      <div className="mt-auto max-[720px]:hidden">
        <div className="flex items-center gap-2.5 rounded-lg border border-[#ffffff20] bg-[#16a9951a] px-2.5 py-2.5">
          <ShieldCheck size={17} />
          <div className="flex flex-col gap-1">
            <strong className="text-[10px] text-[#e8f8f5]">Private by design</strong>
            <span className="text-[9px] text-[#a9c5c6]">Workspace data</span>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2.5 border-t border-white/10 px-1.5 pt-3.5">
          <div className="grid size-8 shrink-0 place-items-center rounded-full bg-[#1769d2] text-[10px] font-bold text-white">{user.initials}</div>
          <div className="flex min-w-0 flex-col gap-[3px]">
            <strong className="truncate text-[10px] font-bold text-[#f5f8fd]">{user.name}</strong>
            <span className="truncate text-[9px] text-[#a7b8ce]">{user.role === "manager" ? "Manager · Bengaluru" : "New joiner · Bengaluru"}</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
