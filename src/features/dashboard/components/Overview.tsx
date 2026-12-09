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
import { REQUIRED_STEPS } from "@/features/onboarding/checklist";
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
  const percentage = Math.round(100 * progress.completed / REQUIRED_STEPS.length);
  const pendingCount = tasks.filter((task) => task.status === "PENDING_APPROVAL").length;
  const completedCount = tasks.filter((task) => task.status === "COMPLETED").length;

  return (
    <div className="overview-page">
      <div className="welcome-row">
        <div>
          <h1>Welcome, {displayName}</h1>
          <p>{canCreateRequest ? "Track your onboarding progress and support requests." : "Review onboarding requests and recent team activity."}</p>
        </div>
        {canCreateRequest && (
          <button className="primary-button" type="button" onClick={onRequest}>
            New request <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="section-title-row">
        <h2>Request summary</h2>
        <button type="button" className="text-button" onClick={onViewTasks}>
          View requests <ArrowRight size={15} />
        </button>
      </div>

      <div className="stats-grid">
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
          meta="Available in the knowledge base"
          onClick={onViewKnowledge}
        />
      </div>

      <div className={`dashboard-grid${onViewOnboarding ? "" : " overview-manager-grid"}`}>
        <section className="panel assistant-card">
          <div className="panel-heading">
            <div className="agent-icon">
              <Sparkles size={18} />
            </div>
            <div>
              <h3>Onboarding assistant</h3>
            </div>
          </div>
          <p className="assistant-prompt">
            Find guidance on workplace access, facilities, and training.
          </p>
          <button type="button" className="assistant-cta" onClick={onChat}>
            Ask the assistant <ArrowRight size={16} />
          </button>
        </section>

        {onViewOnboarding && (
          <section className="panel progress-card">
            <div className="panel-heading">
              <div className="panel-icon lavender">
                <CheckCheck size={18} />
              </div>
              <div>
                <h3>Week 1 checklist</h3>
              </div>
            </div>
            {progress.steps ? (
              <>
                <div className="progress-summary">
                  <strong>{progress.completed} <span>/ {REQUIRED_STEPS.length} complete</span></strong>
                  <span>{percentage}%</span>
                </div>
                <div className="progress-track" aria-hidden="true">
                  <span style={{ width: `${percentage}%` }} />
                </div>
                <p>{progress.next ? `Next step · ${progress.next.label}` : "All first-week tasks are complete."}</p>
              </>
            ) : (
              <p>{progress.error || "Loading checklist…"}</p>
            )}
            <button type="button" className="text-button" onClick={onViewOnboarding}>
              Open onboarding <ArrowRight size={15} />
            </button>
          </section>
        )}

        <section className="panel tasks-card">
          <div className="panel-heading">
            <div className="panel-icon peach">
              <ClipboardList size={18} />
            </div>
            <div>
              <h3>Recent requests</h3>
            </div>
            <button type="button" className="small-link" onClick={onViewTasks}>
              See all <ArrowRight size={14} />
            </button>
          </div>
          {loading ? (
            <div className="empty-state compact">Loading requests…</div>
          ) : tasks.length === 0 ? (
            <div className="empty-state compact">
              <div className="empty-icon">
                <ClipboardList size={19} />
              </div>
              <strong>No requests yet</strong>
            </div>
          ) : (
            <div className="mini-task-list">
              {tasks.slice(0, 3).map((task) => (
                <div className="mini-task" key={task.id}>
                  <div className="task-dot" />
                  <div className="mini-task-copy">
                    <strong>{requestDisplayText(task.title)}</strong>
                    <span>
                      {task.category} · {shortDate(task.createdAt)}
                    </span>
                  </div>
                  <StatusBadge status={task.status} />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel activity-card">
          <div className="panel-heading">
            <div className="panel-icon blue">
              <Clock3 size={18} />
            </div>
            <div>
              <h3>Recent activity</h3>
            </div>
          </div>
          {loading ? (
            <div className="empty-state compact">Loading activity…</div>
          ) : activity.length === 0 ? (
            <div className="empty-state compact activity-empty">
              Your request and approval history will show here.
            </div>
          ) : (
            <div className="activity-list">
              {activity.slice(0, 3).map((item) => (
                <div className="activity-item" key={item.id}>
                  <span className="activity-marker">
                    <ArrowDownLeft size={13} />
                  </span>
                  <div>
                    <strong>{requestDisplayText(item.action)}</strong>
                    <span>{requestDisplayText(item.task?.title ?? item.details)}</span>
                  </div>
                  <time>{shortDate(item.createdAt)}</time>
                </div>
              ))}
            </div>
          )}
          <button type="button" className="knowledge-shortcut" onClick={onViewKnowledge}>
            <BookOpen size={15} /> Browse the knowledge base <ArrowRight size={14} />
          </button>
        </section>
      </div>
    </div>
  );
}
