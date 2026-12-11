"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ClipboardList } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/button";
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
    try { await onUpdate(task, status); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update the request."); }
    finally { setSaving(false); }
  }

  return (
    <details className="group border-b border-slate-100 last:border-0" id={`request-${task.id}`} ref={details}>
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-4 transition-colors hover:bg-blue-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 [&::-webkit-details-marker]:hidden">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700"><ClipboardList size={18} aria-hidden="true" /></span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2"><strong className="break-words text-sm text-[#14243D]">{title}</strong><StatusBadge status={task.status} /></span>
          <span className="mt-1 block text-xs text-slate-500">{name}{requester?.department ? ` · ${department}` : ""}<span aria-hidden="true"> · </span>Request {task.requestNumber} · {task.category} · {shortDate(task.createdAt)}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-700">Details <ChevronDown className="transition-transform group-open:rotate-180" size={16} aria-hidden="true" /></span>
      </summary>
      <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-5">
        <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr]">
          <section className="rounded-lg border border-slate-200 bg-white p-4" aria-label="Request description">
            <h4 className="mb-2 font-heading text-sm font-bold text-[#14243D]">Request description</h4>
            <p className="mb-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">{requestDisplayText(task.description) || "No description provided."}</p>
            <dl className="grid gap-3 sm:grid-cols-3">
              <div><dt className="text-xs text-slate-500">Category</dt><dd className="mt-1 text-sm font-semibold text-[#14243D]">{task.category}</dd></div>
              <div><dt className="text-xs text-slate-500">Request location</dt><dd className="mt-1 text-sm font-semibold text-[#14243D]">{requestDisplayText(task.location)}</dd></div>
              <div><dt className="text-xs text-slate-500">Submitted</dt><dd className="mt-1 text-sm font-semibold text-[#14243D]">{shortDate(task.createdAt)}</dd></div>
            </dl>
          </section>
          <section className="rounded-lg border border-slate-200 bg-white p-4" aria-label="Requester details">
            <h4 className="mb-3 font-heading text-sm font-bold text-[#14243D]">Requester details</h4>
            <dl className="grid gap-3">
              <div><dt className="text-xs text-slate-500">Name</dt><dd className="mt-1 text-sm font-semibold text-[#14243D]">{name}</dd></div>
              <div><dt className="text-xs text-slate-500">Department</dt><dd className="mt-1 text-sm font-semibold text-[#14243D]">{department}</dd></div>
              <div><dt className="text-xs text-slate-500">Job title</dt><dd className="mt-1 text-sm font-semibold text-[#14243D]">{requester?.jobTitle ? requestDisplayText(requester.jobTitle) : "Not recorded"}</dd></div>
              {requester?.location && <div><dt className="text-xs text-slate-500">Office</dt><dd className="mt-1 text-sm font-semibold text-[#14243D]">{requestDisplayText(requester.location)}</dd></div>}
            </dl>
          </section>
        </div>
        {error && <p className="mt-3 text-sm text-red-600" role="alert">{error}</p>}
        {(reviewing || completing) && <div className="mt-4 flex flex-wrap items-center justify-end gap-2" aria-busy={saving}>
          {reviewing && <>
            <Button type="button" variant="outline" disabled={saving} className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800" onClick={() => void changeStatus("REJECTED")}>Decline</Button>
            <Button type="button" disabled={saving} className="bg-green-600 hover:bg-green-700" onClick={() => void changeStatus("APPROVED")}><Check size={16} aria-hidden="true" /> Approve</Button>
          </>}
          {completing && <Button type="button" variant="outline" disabled={saving} onClick={() => void changeStatus("COMPLETED")}>Mark complete</Button>}
          {saving && <span className="text-sm text-slate-500" role="status">Saving decision…</span>}
        </div>}
      </div>
    </details>
  );
}
