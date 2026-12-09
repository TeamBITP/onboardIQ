"use client";

import { CircleHelp, X } from "lucide-react";

export interface NoticeBannerProps {
  message: string;
  onDismiss: () => void;
}

/** Dismissible top-of-content status banner. */
export function NoticeBanner({ message, onDismiss }: NoticeBannerProps) {
  if (!message) return null;

  return (
    <div className="notice" role="status">
      <CircleHelp size={17} />
      {message}
      <button type="button" onClick={onDismiss} aria-label="Dismiss">
        <X size={15} />
      </button>
    </div>
  );
}
