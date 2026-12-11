"use client";

import { CircleHelp, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface NoticeBannerProps {
  message: string;
  onDismiss: () => void;
}

/** Dismissible top-of-content status banner. */
export function NoticeBanner({ message, onDismiss }: NoticeBannerProps) {
  if (!message) return null;

  return (
    <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800" role="status">
      <CircleHelp size={17} aria-hidden="true" />
      {message}
      <Button variant="ghost" size="icon" className="ml-auto h-7 w-7 text-amber-800 hover:bg-amber-100" type="button" onClick={onDismiss} aria-label="Dismiss">
        <X size={15} />
      </Button>
    </div>
  );
}
