"use client";

import { ArrowRight, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { RequestPage, Task } from "@/types";
import { RequestPagination } from "./RequestPagination";
import { RequestRow } from "./RequestRow";

export function Approvals({ page, onPageChange, loading, selectedRequestId, onUpdate, onRequests }: {
  page?: RequestPage;
  onPageChange: (page: number) => void;
  loading: boolean;
  selectedRequestId?: string;
  onUpdate: (task: Task, status: string) => Promise<void>;
  onRequests: () => void;
}) {
  const tasks = page?.tasks ?? [];

  return (
    <div className="space-y-6">
      <div className="workspace-heading flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-[#14243D]">Approval queue</h1>
          <p className="mt-1 text-sm text-slate-500">Open a request to review its description and requester before making a decision.</p>
        </div>
        <div className="text-right"><strong className="font-heading text-3xl text-[#14243D]">{page?.pendingCount ?? 0}</strong><span className="ml-1 text-sm text-slate-500">awaiting review</span></div>
      </div>
      <Card className="overflow-hidden shadow-sm">
        {loading ? <div className="flex min-h-48 items-center justify-center text-sm text-slate-500">Loading approvals…</div> : tasks.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center text-slate-500">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-emerald-50 text-emerald-600"><CheckCheck size={21} /></div>
            <strong className="text-base text-[#14243D]">No pending approvals</strong>
            <Button type="button" variant="link" onClick={onRequests}>View all requests <ArrowRight size={15} /></Button>
          </div>
        ) : tasks.map((task) => <RequestRow task={task} key={task.id} selected={task.id === selectedRequestId} canDecide onUpdate={onUpdate} />)}
      </Card>
      {page && !loading && <RequestPagination page={page} onPageChange={onPageChange} />}
    </div>
  );
}
