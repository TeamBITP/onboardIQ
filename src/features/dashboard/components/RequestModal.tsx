"use client";

import { ArrowRight, MapPin, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { DEMO_LOCATION, REQUEST_CATEGORIES } from "@/lib/constants";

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
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (!submitting && event.target === event.currentTarget) onClose();
      }}
    >
      <form
        className="request-modal"
        aria-labelledby="request-modal-title"
        onKeyDown={(event) => {
          if (event.key === "Escape" && !submitting) onClose();
        }}
        onSubmit={(event) => void handleSubmit(event)}
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">LOCAL WORKFLOW</span>
            <h2 id="request-modal-title">Submit a request</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} disabled={submitting} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <p className="modal-intro">
          Your request is saved locally. The app attempts to email the configured manager Gmail;
          delivery issues won’t block the request. No Wipro systems are contacted.
        </p>
        <label>
          Request title
          <input
            required
            maxLength={120}
            autoFocus={!preset}
            readOnly={Boolean(preset)}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Register for cab service"
          />
        </label>
        <label>
          Category
          <select disabled={Boolean(preset)} value={category} onChange={(event) => setCategory(event.target.value)}>
            {REQUEST_CATEGORIES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label>
          What do you need?
          <textarea
            required
            maxLength={1000}
            rows={4}
            autoFocus={Boolean(preset)}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Add the details the support team needs..."
          />
        </label>
        <div className="modal-location">
          <MapPin size={15} /> Wipro · Bengaluru / Kodathi (demo)
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="primary-button full-button" type="submit" disabled={submitting}>
          {submitting ? "Submitting?" : "Submit for review"} <ArrowRight size={16} />
        </button>
      </form>
    </div>
  );
}
