"use client";

import { ArrowRight, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RequestPagination } from "./RequestPagination";
import { RequestRow } from "./RequestRow";
import type { RequestFilter, RequestPage, Task } from "@/types";

export interface RequestsProps {
  page?: RequestPage;
  onPageChange: (page: number) => void;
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

export function Requests({ page, onPageChange, filter, loading, canCreateRequest, canCompleteRequests, canDecideRequests, onFilterChange, selectedRequestId, onCreate, onUpdate }: RequestsProps) {
  const tasks = page?.tasks ?? [];

  return (
    <div className="space-y-6">
      <div className="workspace-heading flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-[#14243D]">My requests</h1>
          <p className="mt-1 text-sm text-slate-500">{canDecideRequests ? "Review onboarding requests and track their decisions." : "Track your onboarding requests from submission to completion."}</p>
        </div>
        {canCreateRequest && <Button type="button" onClick={onCreate}>New request <ArrowRight size={16} /></Button>}
      </div>

      <div className="flex items-center gap-5 border-b border-slate-200 text-sm" role="tablist" aria-label="Filter requests">
        <button type="button" role="tab" aria-selected={filter === "all"} className={`border-b-2 px-0 py-2.5 font-semibold ${filter === "all" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-blue-700"}`} onClick={() => onFilterChange("all")}>
          All requests <small className="ml-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-xs">{page?.totalCount ?? 0}</small>
        </button>
        <button type="button" role="tab" aria-selected={filter === "pending"} className={`border-b-2 px-0 py-2.5 font-semibold ${filter === "pending" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-blue-700"}`} onClick={() => onFilterChange("pending")}>
          Pending review <small className="ml-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-xs text-amber-700">{page?.pendingCount ?? 0}</small>
        </button>
      </div>

      <Card className="overflow-hidden shadow-sm">
        {loading ? <div className="flex min-h-48 items-center justify-center text-sm text-slate-500">Loading requests…</div> : tasks.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-2 px-5 text-center text-slate-500">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-blue-50 text-blue-700"><ClipboardList size={21} /></div>
            <strong className="text-base text-[#14243D]">{filter === "pending" ? "No pending requests" : "No requests yet"}</strong>
            <span className="text-sm">{filter === "pending" ? "There are no requests currently waiting for approval." : "Submit a request when you need support during onboarding."}</span>
            {filter === "pending" ? <Button type="button" variant="outline" className="mt-2" onClick={() => onFilterChange("all")}>View all requests</Button> : canCreateRequest && <Button type="button" variant="outline" className="mt-2" onClick={onCreate}>Create your first request</Button>}
          </div>
        ) : tasks.map((task) => <RequestRow key={task.id} task={task} selected={task.id === selectedRequestId} canDecide={canDecideRequests} canComplete={canCompleteRequests} onUpdate={onUpdate} />)}
      </Card>
      {page && !loading && <RequestPagination page={page} onPageChange={onPageChange} />}
    </div>
  );
}
