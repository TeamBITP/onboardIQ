"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StatCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
  tone: string;
  meta: string;
  onClick: () => void;
}

/** Clickable stat card with icon, value, label, and meta. */
export function StatCard({ label, value, icon: Icon, tone, meta, onClick }: StatCardProps) {
  return (
    <button type="button" className="group grid min-h-[120px] w-full grid-cols-[38px_minmax(0,1fr)] grid-rows-[auto_1fr_auto] gap-x-3 gap-y-1 rounded-2xl border border-border bg-linear-to-br from-white to-blue-50/50 p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2" onClick={onClick}>
      <div className={cn(
        "grid h-9 w-9 place-items-center rounded-lg",
        tone === "peach" && "bg-amber-100 text-amber-800",
        tone === "mint" && "bg-emerald-100 text-emerald-800",
        tone === "blue" && "bg-blue-50 text-blue-600",
        tone === "lavender" && "bg-violet-100 text-violet-800",
      )}>
        <Icon size={18} />
      </div>
      <span className="self-center text-sm font-semibold text-slate-700">{label}</span>
      <strong className="self-center font-heading text-3xl tracking-tight text-[#14243D]">{value}</strong>
      <span className="col-start-2 self-end text-xs leading-relaxed text-slate-500">{meta}</span>
    </button>
  );
}
