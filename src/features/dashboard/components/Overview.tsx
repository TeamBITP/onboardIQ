"use client";

import {
  ArrowDownLeft,
  ArrowRight,
  BookOpen,
  CheckCheck,
  ClipboardList,
  Clock3,
  Sparkles,
} from "lucide-react";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { WEEK_ONE_CHECKLIST } from "@/features/onboarding/checklist";
import type { OnboardingProgress } from "@/features/onboarding/useOnboardingProgress";
import { requestDisplayText, shortDate } from "@/lib/utils";
import type { Activity, Task } from "@/types";

export interface OverviewProps {
  tasks: Task[];
  openTasks: Task[];
  activity: Activity[];
  loading: boolean;
  knowledgeCount: number;
  displayName: string;
  canCreateRequest: boolean;
  progress: OnboardingProgress;
  onViewOnboarding?: () => void;
  onChat: () => void;
  onRequest: () => void;
  onViewTasks: () => void;
  onViewApprovals: () => void;
  onViewKnowledge: () => void;
}

/** Main onboarding dashboard overview with stats, checklist, recent requests, and activity. */
export function Overview({
  tasks,
  openTasks,
  activity,
  loading,
  knowledgeCount,
  displayName,
  canCreateRequest,
  progress,
  onViewOnboarding,
  onChat,
  onRequest,
  onViewTasks,
  onViewApprovals,
  onViewKnowledge,
}: OverviewProps) {
  const completedChecklistItems = progress.steps
    ? WEEK_ONE_CHECKLIST.filter(({ stepIds }) => stepIds.every((id) => progress.steps?.includes(id))).length
    : 0;
  const percentage = Math.round(100 * completedChecklistItems / WEEK_ONE_CHECKLIST.length);
  const pendingCount = tasks.filter((task) => task.status === "PENDING_APPROVAL").length;
  const completedCount = tasks.filter((task) => task.status === "COMPLETED").length;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-[#14243D]">Welcome, {displayName}</h1>
          <p className="mt-1 text-sm text-slate-500">{canCreateRequest ? "Track your onboarding progress and support requests." : "Review onboarding requests and recent team activity."}</p>
        </div>
        {canCreateRequest && (
          <Button type="button" onClick={onRequest}>
            New request <ArrowRight size={16} aria-hidden="true" />
          </Button>
        )}
      </div>

      <div className="flex items-center justify-between gap-4">
        <h2 className="font-heading text-lg font-bold tracking-tight text-[#14243D]">Request summary</h2>
        <Button type="button" variant="link" size="sm" onClick={onViewTasks}>
          View requests <ArrowRight size={15} />
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Open requests"
          value={loading ? "—" : String(openTasks.length)}
          icon={ClipboardList}
          tone="lavender"
          meta="Pending or approved"
          onClick={onViewTasks}
        />
        <StatCard
          label="Awaiting review"
          value={loading ? "—" : String(pendingCount)}
          icon={Clock3}
          tone="peach"
          meta="Pending a decision"
          onClick={onViewApprovals}
        />
        <StatCard
          label="Completed requests"
          value={loading ? "—" : String(completedCount)}
          icon={CheckCheck}
          tone="mint"
          meta="Marked complete"
          onClick={onViewTasks}
        />
        <StatCard
          label="Knowledge guides"
          value={loading ? "—" : String(knowledgeCount)}
          icon={BookOpen}
          tone="blue"
          meta="Local onboarding records"
          onClick={onViewKnowledge}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card className="flex flex-col border-teal-100 bg-gradient-to-br from-white via-white to-teal-50/60 p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-teal-600 text-white">
              <Sparkles size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="font-heading text-base font-bold text-[#14243D]">Onboarding assistant</h3>
            </div>
          </div>
          <p className="my-5 text-sm leading-relaxed text-slate-600">
            Find guidance on workplace access, facilities, and training.
          </p>
          <Button type="button" className="self-start bg-teal-600 hover:bg-teal-700" onClick={onChat}>
            Ask the assistant <ArrowRight size={16} />
          </Button>
        </Card>

        {onViewOnboarding && (
          <Card className="border-slate-200 p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-blue-50 text-blue-700">
                <CheckCheck size={18} />
              </div>
              <div className="min-w-0">
                <h3 className="font-heading text-base font-bold text-[#14243D]">Week 1 checklist</h3>
              </div>
            </div>
            {progress.steps ? (
              <>
                <div className="mt-5 flex items-baseline justify-between text-sm text-blue-700">
                  <strong>{completedChecklistItems} <span>/ {WEEK_ONE_CHECKLIST.length} complete</span></strong>
                  <span>{percentage}%</span>
                </div>
                <div className="my-3 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                  <span className="block h-full rounded-full bg-blue-600 transition-all" style={{ width: `${percentage}%` }} />
                </div>
                <p>{progress.next ? `Next step · ${progress.next.label}` : "All first-week tasks are complete."}</p>
              </>
            ) : (
              <p>{progress.error || "Loading checklist…"}</p>
            )}
            <Button type="button" variant="link" size="sm" className="mt-4 px-0" onClick={onViewOnboarding}>
              Open onboarding <ArrowRight size={15} />
            </Button>
          </Card>
        )}

        <Card className="p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-amber-50 text-amber-600">
              <ClipboardList size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-heading text-base font-bold text-[#14243D]">Recent requests</h3>
            </div>
            <Button type="button" variant="link" size="sm" onClick={onViewTasks}>
              See all <ArrowRight size={14} />
            </Button>
          </div>
          {loading ? (
            <div className="flex min-h-16 items-center justify-center rounded-lg bg-slate-50 text-sm text-slate-500">Loading requests…</div>
          ) : tasks.length === 0 ? (
            <div className="flex min-h-24 flex-col items-center justify-center gap-2 text-center text-slate-500">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-blue-50 text-blue-700">
                <ClipboardList size={19} />
              </div>
              <strong className="text-sm text-slate-700">No requests yet</strong>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {tasks.slice(0, 3).map((task) => (
                <div className="flex items-center gap-3 py-3" key={task.id}>
                  <div className="h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                  <div className="min-w-0 flex-1">
                    <strong className="block truncate text-sm text-slate-700">{requestDisplayText(task.title)}</strong>
                    <span className="text-xs text-slate-500">
                      {task.category} · {shortDate(task.createdAt)}
                    </span>
                  </div>
                  <StatusBadge status={task.status} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-blue-50 text-blue-700">
              <Clock3 size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-heading text-base font-bold text-[#14243D]">Recent activity</h3>
            </div>
          </div>
          {loading ? (
            <div className="flex min-h-16 items-center justify-center rounded-lg bg-slate-50 text-sm text-slate-500">Loading activity…</div>
          ) : activity.length === 0 ? (
            <div className="flex min-h-16 items-center justify-center rounded-lg bg-slate-50 text-sm text-slate-500">
              Your request and approval history will show here.
            </div>
          ) : (
            <div className="mt-4 grid gap-4">
              {activity.slice(0, 3).map((item) => (
                <div className="flex items-start gap-3" key={item.id}>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-teal-50 text-teal-700">
                    <ArrowDownLeft size={13} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <strong className="block text-sm text-slate-700">{requestDisplayText(item.action)}</strong>
                    <span className="block truncate text-xs text-slate-500">{requestDisplayText(item.task?.title ?? item.details)}</span>
                  </div>
                  <time>{shortDate(item.createdAt)}</time>
                </div>
              ))}
            </div>
          )}
          <Button type="button" variant="ghost" className="mt-4 w-full justify-start border-t border-slate-100 px-0 pt-3 text-sm text-teal-700 hover:bg-transparent hover:text-teal-800" onClick={onViewKnowledge}>
            <BookOpen size={15} /> Browse the notice board <ArrowRight size={14} />
          </Button>
        </Card>
      </div>
    </div>
  );
}
