"use client";

import { statusLabel } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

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

  const variant = tone === "approved" ? "success" : tone === "completed" ? "info" : tone === "rejected" ? "danger" : "warning";
  return <Badge variant={variant}><span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />{statusLabel(status)}</Badge>;
}
