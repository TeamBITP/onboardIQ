"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ClipboardList } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { requestDisplayText, shortDate } from "@/lib/utils";
import type { Task } from "@/types";

export function RequestRow({ task, canDecide, canComplete, selected, onUpdate }: {
  task: Task;
  canDecide?: boolean;
  canComplete?: boolean;
  selected?: boolean;
  onUpdate: (task: Task, status: string) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const details = useRef<HTMLDetailsElement>(null);
  const requester = task.requester;
  const name = requester ? requestDisplayText(requester.name) : "Requester unavailable";
  const department = requester?.department ? requestDisplayText(requester.department) : "Not recorded";
  const title = requestDisplayText(task.title);
  const reviewing = canDecide && task.status === "PENDING_APPROVAL";
  const completing = canComplete && task.status === "APPROVED";

  useEffect(() => {
    const entry = details.current;
    if (!selected || !entry) return;
    entry.open = true;
    entry.querySelector("summary")?.focus({ preventScroll: true });
    entry.scrollIntoView({ block: "nearest" });
  }, [selected]);

  async function changeStatus(status: string) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await onUpdate(task, status);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update the request.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="request-entry" id={`request-${task.id}`} ref={details}>
      <summary className="request-entry-summary">
        <span className="request-icon"><ClipboardList size={18} aria-hidden="true" /></span>
        <span className="request-entry-copy">
          <span className="request-title-row"><strong>{title}</strong><StatusBadge status={task.status} /></span>
          <span className="request-entry-meta">{name}{requester?.department ? ` · ${department}` : ""}<span aria-hidden="true"> · </span>Request {task.requestNumber} · {task.category} · {shortDate(task.createdAt)}</span>
        </span>
        <span className="request-entry-toggle">Details <ChevronDown size={16} aria-hidden="true" /></span>
      </summary>
      <div className="request-entry-detail">
        <div className="request-detail-content">
          <section aria-label="Request description">
            <h4>Request description</h4>
            <p>{requestDisplayText(task.description) || "No description provided."}</p>
            <dl>
              <div><dt>Category</dt><dd>{task.category}</dd></div>
              <div><dt>Request location</dt><dd>{requestDisplayText(task.location)}</dd></div>
              <div><dt>Submitted</dt><dd>{shortDate(task.createdAt)}</dd></div>
            </dl>
          </section>
          <section aria-label="Requester details">
            <h4>Requester details</h4>
            <dl>
              <div><dt>Name</dt><dd>{name}</dd></div>
              <div><dt>Department</dt><dd>{department}</dd></div>
              <div><dt>Job title</dt><dd>{requester?.jobTitle ? requestDisplayText(requester.jobTitle) : "Not recorded"}</dd></div>
              {requester?.location && <div><dt>Office</dt><dd>{requestDisplayText(requester.location)}</dd></div>}
            </dl>
          </section>
        </div>
        {error && <p className="request-decision-error" role="alert">{error}</p>}
        {(reviewing || completing) && (
          <div className="request-decision-actions" aria-busy={saving}>
            {reviewing && (
              <>
                <button type="button" className="reject-button" disabled={saving} onClick={() => void changeStatus("REJECTED")}>Decline</button>
                <button type="button" className="approve-button" disabled={saving} onClick={() => void changeStatus("APPROVED")}><Check size={16} aria-hidden="true" /> Approve</button>
              </>
            )}
            {completing && <button type="button" className="outline-button" disabled={saving} onClick={() => void changeStatus("COMPLETED")}>Mark complete</button>}
            {saving && <span role="status">Saving decision…</span>}
          </div>
        )}
      </div>
    </details>
  );
}
