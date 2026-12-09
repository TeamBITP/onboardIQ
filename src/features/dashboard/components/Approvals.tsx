"use client";

import { ArrowRight, Check, CheckCheck, FileCheck2, ShieldCheck } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { shortDate } from "@/lib/utils";
import type { Task } from "@/types";

export function Approvals({ tasks, loading, onUpdate, onRequests }: {
  tasks: Task[];
  loading: boolean;
  onUpdate: (task: Task, status: string) => void;
  onRequests: () => void;
}) {
  return (
    <div className="page-section">
      <div className="page-heading"><div><div className="eyebrow">HUMAN-IN-THE-LOOP</div><h1>Approval queue</h1><p>Sensitive actions wait for a human decision. Nothing is approved automatically.</p></div><div className="approval-total">{tasks.length}<span> awaiting review</span></div></div>
      <div className="approval-notice"><ShieldCheck size={17} /><span><strong>Demo approvals only.</strong> Decisions update the local database and do not contact Wipro systems or grant access.</span></div>
      <div className="request-list panel">
        {loading ? <div className="empty-state">Loading approvals…</div> : tasks.length === 0 ? (
          <div className="empty-state"><div className="empty-icon"><CheckCheck size={21} /></div><strong>All caught up</strong><span>There are no requests waiting for approval.</span><button className="text-button" onClick={onRequests}>View all requests <ArrowRight size={15} /></button></div>
        ) : tasks.map((task) => (
          <article className="request-row approval-row" key={task.id}>
            <div className="request-icon peach"><FileCheck2 size={18} /></div>
            <div className="request-info">
              <div className="request-title-row"><h3>{task.title}</h3><StatusBadge status={task.status} /></div>
              <p>{task.description}</p>
              <div className="request-meta"><span>{task.category}</span><span>·</span><span>{task.location}</span><span>·</span><span>Submitted {shortDate(task.createdAt)}</span></div>
            </div>
            <div className="approval-actions">
              <button className="reject-button" onClick={() => onUpdate(task, "REJECTED")}>Decline</button>
              <button className="approve-button" onClick={() => onUpdate(task, "APPROVED")}><Check size={14} /> Approve</button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}