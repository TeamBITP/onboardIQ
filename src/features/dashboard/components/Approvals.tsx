"use client";

import { ArrowRight, CheckCheck } from "lucide-react";
import type { Task } from "@/types";
import { RequestRow } from "./RequestRow";

export function Approvals({ tasks, loading, selectedRequestId, onUpdate, onRequests }: {
  tasks: Task[];
  loading: boolean;
  selectedRequestId?: string;
  onUpdate: (task: Task, status: string) => Promise<void>;
  onRequests: () => void;
}) {
  return (
    <div className="page-section">
      <div className="page-heading"><div><h1>Approval queue</h1><p>Open a request to review its description and requester before making a decision.</p></div><div className="approval-total">{tasks.length}<span> awaiting review</span></div></div>
      <div className="request-list panel">
        {loading ? <div className="empty-state">Loading approvals…</div> : tasks.length === 0 ? (
          <div className="empty-state"><div className="empty-icon"><CheckCheck size={21} /></div><strong>No pending approvals</strong><button type="button" className="text-button" onClick={onRequests}>View all requests <ArrowRight size={15} /></button></div>
        ) : tasks.map((task) => (
          <RequestRow task={task} key={task.id} selected={task.id === selectedRequestId} canDecide onUpdate={onUpdate} />
        ))}
      </div>
    </div>
  );
}
