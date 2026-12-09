"use client";

import type { LucideIcon } from "lucide-react";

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
    <button type="button" className="stat-card" onClick={onClick}>
      <div className={`stat-icon ${tone}`}>
        <Icon size={18} />
      </div>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      <span className="stat-meta">{meta}</span>
    </button>
  );
}
