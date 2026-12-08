"use client";

import { statusLabel } from "@/lib/utils";

export interface StatusBadgeProps {
  status: string;
}

/** Renders a status pill with matching tone class. */
export function StatusBadge({ status }: StatusBadgeProps) {
  const tone =
    status === "APPROVED"
      ? "approved"
      : status === "COMPLETED"
        ? "completed"
        : status === "REJECTED"
          ? "rejected"
          : "pending";

  return (
    <span className={`status-badge ${tone}`}>
      <span />
      {statusLabel(status)}
    </span>
  );
}
