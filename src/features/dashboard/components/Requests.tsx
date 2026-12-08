"use client";

import { ArrowRight, Check, ClipboardList } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { shortDate } from "@/lib/utils";
import type { Task } from "@/types";

export interface RequestsProps {
  tasks: Task[];
  loading: boolean;
  canCreateRequest: boolean;
  canCompleteRequests: boolean;
  onCreate: () => void;
  onUpdate: (task: Task, status: string) => void;
}

/** Employee request tracker listing submitted onboarding requests. */
export function Requests({
  tasks,
  loading,
  canCreateRequest,
  canCompleteRequests,
  onCreate,
  onUpdate,
}: RequestsProps) {
  const pendingCount = tasks.filter((task) => task.status === "PENDING_APPROVAL").length;

  return (
    <div className="page-section">
      <div className="page-heading">
        <div>
          <div className="eyebrow">LOCAL REQUEST TRACKER</div>
          <h1>My requests</h1>
          <p>Track onboarding support requests from submission to completion.</p>
        </div>
        {canCreateRequest && (
          <button type="button" className="primary-button" onClick={onCreate}>
            New request <ArrowRight size={16} />
          </button>
        )}
      </div>

      <div className="filter-row">
        <span className="filter-active">
          All requests <small>{tasks.length}</small>
        </span>
        <span>
          Pending review <small>{pendingCount}</small>
        </span>
      </div>

      <div className="request-list panel">
        {loading ? (
          <div className="empty-state">Loading local requests…</div>
        ) : tasks.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <ClipboardList size={21} />
            </div>
            <strong>No requests yet</strong>
            <span>Submit a request when you need support during onboarding.</span>
            {canCreateRequest && (
              <button type="button" className="outline-button" onClick={onCreate}>
                Create your first request
              </button>
            )}
          </div>
        ) : (
          tasks.map((task) => (
            <article className="request-row" key={task.id}>
              <div className="request-icon">
                <ClipboardList size={18} />
              </div>
              <div className="request-info">
                <div className="request-title-row">
                  <h3>{task.title}</h3>
                  <StatusBadge status={task.status} />
                </div>
                <p>{task.description}</p>
                <div className="request-meta">
                  <span>{task.category}</span>
                  <span>·</span>
                  <span>{task.location}</span>
                  <span>·</span>
                  <span>Submitted {shortDate(task.createdAt)}</span>
                </div>
              </div>
              {canCompleteRequests && task.status === "APPROVED" && (
                <button
                  type="button"
                  className="small-action"
                  onClick={() => onUpdate(task, "COMPLETED")}
                >
                  Mark complete <Check size={14} />
                </button>
              )}
            </article>
          ))
        )}
      </div>
    </div>
  );
}
