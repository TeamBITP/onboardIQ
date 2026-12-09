"use client";

import { ArrowRight, MapPin, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { DEMO_LOCATION, REQUEST_CATEGORIES } from "@/lib/constants";

export interface RequestModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    description: string;
    category: string;
    location: string;
  }) => Promise<void>;
}

/** Modal dialog for submitting a new local onboarding request. */
export function RequestModal({ open, onClose, onSubmit }: RequestModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(REQUEST_CATEGORIES[0]);

  if (!open) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSubmit({
      title,
      description,
      category,
      location: DEMO_LOCATION,
    });
    setTitle("");
    setDescription("");
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form className="request-modal" onSubmit={(event) => void handleSubmit(event)}>
        <div className="modal-heading">
          <div>
            <span className="eyebrow">LOCAL WORKFLOW</span>
            <h2>Submit a request</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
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
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Register for cab service"
          />
        </label>
        <label>
          Category
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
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
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Add the details the support team needs..."
          />
        </label>
        <div className="modal-location">
          <MapPin size={15} /> Wipro · Bengaluru / Kodathi (demo)
        </div>
        <button className="primary-button full-button" type="submit">
          Submit for review <ArrowRight size={16} />
        </button>
      </form>
    </div>
  );
}
