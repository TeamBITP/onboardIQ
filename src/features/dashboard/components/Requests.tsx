"use client";

import { ArrowRight, ClipboardList } from "lucide-react";
import { RequestRow } from "./RequestRow";
import type { RequestFilter, Task } from "@/types";

export interface RequestsProps {
  tasks: Task[];
  filter: RequestFilter;
  loading: boolean;
  canCreateRequest: boolean;
  canCompleteRequests: boolean;
  canDecideRequests: boolean;
  onFilterChange: (filter: RequestFilter) => void;
  selectedRequestId?: string;
  onCreate: () => void;
  onUpdate: (task: Task, status: string) => Promise<void>;
}

/** Employee request tracker listing submitted onboarding requests. */
export function Requests({
  tasks,
  filter,
  loading,
  canCreateRequest,
  canCompleteRequests,
  canDecideRequests,
  onFilterChange,
  selectedRequestId,
  onCreate,
  onUpdate,
}: RequestsProps) {
  const pendingTasks = tasks.filter((task) => task.status === "PENDING_APPROVAL");
  const visibleTasks = filter === "pending" ? pendingTasks : tasks;

  return (
    <div className="page-section">
      <div className="page-heading">
        <div>
          <h1>My requests</h1>
          <p>{canDecideRequests ? "Review onboarding requests and track their decisions." : "Track your onboarding requests from submission to completion."}</p>
        </div>
        {canCreateRequest && (
          <button type="button" className="primary-button" onClick={onCreate}>
            New request <ArrowRight size={16} />
          </button>
        )}
      </div>

      <div className="filter-row" role="tablist" aria-label="Filter requests">
        <button
          type="button"
          role="tab"
          aria-selected={filter === "all"}
          className={filter === "all" ? "filter-active" : undefined}
          onClick={() => onFilterChange("all")}
        >
          All requests <small>{tasks.length}</small>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === "pending"}
          className={filter === "pending" ? "filter-active" : undefined}
          onClick={() => onFilterChange("pending")}
        >
          Pending review <small>{pendingTasks.length}</small>
        </button>
      </div>

      <div className="request-list panel">
        {loading ? (
          <div className="empty-state">Loading requests…</div>
        ) : visibleTasks.length === 0 ? (
          filter === "pending" ? (
            <div className="empty-state">
              <div className="empty-icon">
                <ClipboardList size={21} />
              </div>
              <strong>No pending requests</strong>
              <span>There are no requests currently waiting for approval.</span>
              <button
                type="button"
                className="outline-button"
                onClick={() => onFilterChange("all")}
              >
                View all requests
              </button>
            </div>
          ) : (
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
          )
        ) : (
          visibleTasks.map((task) => (
            <RequestRow key={task.id} task={task} selected={task.id === selectedRequestId} canDecide={canDecideRequests} canComplete={canCompleteRequests} onUpdate={onUpdate} />
          ))
        )}
      </div>
    </div>
  );
}
