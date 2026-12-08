"use client";

import {
  ArrowDownLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCheck,
  ClipboardList,
  Clock3,
  MapPin,
  Sparkles,
} from "lucide-react";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { shortDate } from "@/lib/utils";
import type { Activity, Task } from "@/types";

export interface OverviewProps {
  tasks: Task[];
  openTasks: Task[];
  activity: Activity[];
  loading: boolean;
  displayName: string;
  canCreateRequest: boolean;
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
  displayName,
  canCreateRequest,
  onChat,
  onRequest,
  onViewTasks,
  onViewApprovals,
  onViewKnowledge,
}: OverviewProps) {
  const pendingCount = tasks.filter((task) => task.status === "PENDING_APPROVAL").length;

  return (
    <>
      <div className="welcome-row">
        <div>
          <div className="eyebrow">THURSDAY, 4 DECEMBER</div>
          <h1>
            Good morning, {displayName} <span className="wave">✦</span>
          </h1>
          <p>Your first steps, all in one place.</p>
        </div>
        {canCreateRequest && (
          <button className="outline-button" type="button" onClick={onRequest}>
            <span>+</span> New request
          </button>
        )}
      </div>

      <div className="location-banner">
        <div className="banner-icon">
          <MapPin size={18} />
        </div>
        <div>
          <strong>Wipro · Bengaluru</strong>
          <span>Kodathi office · single-location prototype</span>
        </div>
        <span className="demo-label">DEMO LOCATION</span>
      </div>

      <div className="section-title-row">
        <div>
          <h2>Your onboarding</h2>
          <p>A quick view of your progress and next steps.</p>
        </div>
        <button type="button" className="text-button" onClick={onViewTasks}>
          View requests <ArrowRight size={15} />
        </button>
      </div>

      <div className="stats-grid">
        <StatCard
          label="Open requests"
          value={loading ? "—" : String(openTasks.length).padStart(2, "0")}
          icon={ClipboardList}
          tone="lavender"
          meta="Requests in progress"
          onClick={onViewTasks}
        />
        <StatCard
          label="Awaiting review"
          value={loading ? "—" : String(pendingCount).padStart(2, "0")}
          icon={Clock3}
          tone="peach"
          meta="Human approval required"
          onClick={onViewApprovals}
        />
        <StatCard
          label="Knowledge guides"
          value="05"
          icon={BookOpen}
          tone="mint"
          meta="Local demo records"
          onClick={onViewKnowledge}
        />
        <StatCard
          label="Ready to explore"
          value="07"
          icon={Sparkles}
          tone="blue"
          meta="Onboarding agents"
          onClick={onChat}
        />
      </div>

      <div className="dashboard-grid">
        <section className="panel assistant-card">
          <div className="panel-heading">
            <div className="agent-icon">
              <Sparkles size={18} />
            </div>
            <div>
              <h3>Your onboarding assistant</h3>
              <span>Search approved demo guidance</span>
            </div>
            <span className="online-tag">
              <span /> READY
            </span>
          </div>
          <p className="assistant-prompt">
            Need a hand getting started? Ask about facilities, access, learning or your next steps.
          </p>
          <button type="button" className="assistant-cta" onClick={onChat}>
            Ask the assistant <ArrowRight size={16} />
          </button>
          <div className="suggestion-row">
            <button type="button" onClick={onChat}>Cab registration</button>
            <button type="button" onClick={onChat}>IT access</button>
            <button type="button" onClick={onChat}>Learning checklist</button>
          </div>
        </section>

        <section className="panel progress-card">
          <div className="panel-heading">
            <div className="panel-icon lavender">
              <CheckCheck size={18} />
            </div>
            <div>
              <h3>Getting started</h3>
              <span>Your onboarding checklist</span>
            </div>
          </div>
          <div className="progress-summary">
            <strong>
              1 <span>/ 4 steps</span>
            </strong>
            <span>25%</span>
          </div>
          <div className="progress-track">
            <span />
          </div>
          <div className="checklist">
            <div className="checklist-item completed">
              <span className="check-circle">
                <Check size={12} />
              </span>
              <span>Explore your workspace</span>
              <small>DONE</small>
            </div>
            <div className="checklist-item">
              <span className="empty-circle" />
              <span>Confirm your office details</span>
              <small>UP NEXT</small>
            </div>
            <div className="checklist-item subdued">
              <span className="empty-circle" />
              <span>Check your access needs</span>
            </div>
            <div className="checklist-item subdued">
              <span className="empty-circle" />
              <span>Review learning checklist</span>
            </div>
          </div>
        </section>

        <section className="panel tasks-card">
          <div className="panel-heading">
            <div className="panel-icon peach">
              <ClipboardList size={18} />
            </div>
            <div>
              <h3>Recent requests</h3>
              <span>Your support requests</span>
            </div>
            <button type="button" className="small-link" onClick={onViewTasks}>
              See all <ArrowRight size={14} />
            </button>
          </div>
          {loading ? (
            <div className="empty-state compact">Loading local requests…</div>
          ) : tasks.length === 0 ? (
            <div className="empty-state compact">
              <div className="empty-icon">
                <ClipboardList size={19} />
              </div>
              <strong>No requests just yet</strong>
              <span>When you need help, create a request and track it here.</span>
            </div>
          ) : (
            <div className="mini-task-list">
              {tasks.slice(0, 3).map((task) => (
                <div className="mini-task" key={task.id}>
                  <div className="task-dot" />
                  <div className="mini-task-copy">
                    <strong>{task.title}</strong>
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
              <span>A transparent record of actions</span>
            </div>
          </div>
          {activity.length === 0 ? (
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
                    <strong>{item.action}</strong>
                    <span>{item.task?.title ?? item.details}</span>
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
    </>
  );
}
