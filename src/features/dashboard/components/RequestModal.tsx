"use client";

import { ArrowRight, MapPin, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { DEMO_LOCATION, REQUEST_CATEGORIES } from "@/lib/constants";
import { Button } from "@/components/ui/button";

export interface RequestModalProps {
  preset?: { title: string; category: string };
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    description: string;
    category: string;
    location: string;
  }) => Promise<void>;
}

/** Modal dialog for submitting a new local onboarding request. */
export function RequestModal({ preset, onClose, onSubmit }: RequestModalProps) {
  const [title, setTitle] = useState(preset?.title ?? "");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(preset?.category ?? REQUEST_CATEGORIES[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await onSubmit({ title, description, category, location: DEMO_LOCATION });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not submit the request.");
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#14243D]/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (!submitting && event.target === event.currentTarget) onClose();
      }}
    >
      <form
        className="max-h-[min(760px,calc(100vh-2rem))] w-full max-w-lg space-y-4 overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-modal-title"
        onKeyDown={(event) => {
          if (event.key === "Escape" && !submitting) onClose();
        }}
        onSubmit={(event) => void handleSubmit(event)}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-[10px] font-bold tracking-[1.15px] text-slate-500">LOCAL WORKFLOW</span>
            <h2 id="request-modal-title" className="mt-1 font-heading text-xl font-bold text-[#14243D]">Submit a request</h2>
          </div>
          <button type="button" className="grid h-8 w-8 place-items-center rounded-md text-slate-500 hover:bg-slate-100" onClick={onClose} disabled={submitting} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <p className="text-sm leading-relaxed text-slate-600">
          Your request is saved locally. The app attempts to email the configured manager Gmail;
          delivery issues won’t block the request. No Wipro systems are contacted.
        </p>
        <label className="grid gap-1.5 text-sm font-semibold text-[#14243D]">
          Request title
          <input
            required
            maxLength={120}
            autoFocus={!preset}
            readOnly={Boolean(preset)}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Register for cab service"
            className="h-10 rounded-md border border-slate-200 px-3 text-sm font-normal outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold text-[#14243D]">
          Category
          <select className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" disabled={Boolean(preset)} value={category} onChange={(event) => setCategory(event.target.value)}>
            {REQUEST_CATEGORIES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-semibold text-[#14243D]">
          What do you need?
          <textarea
            required
            maxLength={1000}
            rows={4}
            autoFocus={Boolean(preset)}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Add the details the support team needs..."
            className="resize-y rounded-md border border-slate-200 p-3 text-sm font-normal outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <MapPin size={15} /> Wipro · Bengaluru / Kodathi (demo)
        </div>
        {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
        <Button className="w-full" type="submit" disabled={submitting}>
          {submitting ? "Submitting?" : "Submit for review"} <ArrowRight size={16} />
        </Button>
      </form>
    </div>
  );
}
