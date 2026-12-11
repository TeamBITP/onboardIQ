"use client";

import { useEffect, useState } from "react";
import { Check, ClipboardCheck, CreditCard, Laptop, MessageCircle, Search } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { updateTaskStatus } from "@/features/dashboard/api";
import { REQUIRED_STEPS } from "@/features/onboarding/checklist";
import { requestDisplayText, shortDate } from "@/lib/utils";
import type { Task, TrackedEmployee } from "@/types";

const styles = {
  layout: "grid items-start gap-[18px] lg:grid-cols-[minmax(200px,26%)_minmax(0,1fr)]",
  panel: "rounded-xl border border-slate-200 bg-white p-[clamp(14px,2vw,24px)] shadow-sm",
  directory: "min-w-0",
  details: "grid min-w-0 gap-4",
  heading: "flex flex-wrap items-center justify-between gap-x-4 gap-y-2",
  search: "mt-3.5 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-slate-500 focus-within:outline-2 focus-within:outline-blue-600",
  profile: "mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,154px),1fr))] gap-2.5 [&>div]:min-w-0 [&>div]:rounded-lg [&>div]:border [&>div]:border-slate-200 [&>div]:bg-slate-50 [&>div]:p-2.5 [&_dt]:text-xs [&_dt]:text-slate-500 [&_dd]:mt-1 [&_dd]:break-words [&_dd]:font-semibold [&_dd]:text-[#14243D]",
  equipment: "mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,154px),1fr))] gap-2.5 [&>div]:grid [&>div]:grid-cols-[auto_1fr] [&>div]:items-center [&>div]:gap-x-2 [&>div]:gap-y-1 [&>div]:rounded-lg [&>div]:border [&>div]:border-slate-200 [&>div]:bg-slate-50 [&>div]:p-2.5 [&>div]:text-xs [&>div]:text-[#14243D] [&>div>span]:col-start-2 [&>div>span]:text-slate-500 [&_svg]:text-blue-700",
  checklist: "mt-3 [&_li]:flex [&_li]:items-center [&_li]:justify-between [&_li]:gap-2.5 [&_li]:py-2 [&_li]:text-sm [&_li]:text-slate-700 [&_li+li]:border-t [&_li+li]:border-slate-200",
  requests: "mt-3 [&_li]:py-3 [&_li+li]:border-t [&_li+li]:border-slate-200 [&_p]:my-1.5 [&_p]:break-words",
  requestActions: "mt-2.5 flex flex-wrap items-center gap-2",
  feedback: "mb-2.5 text-red-700",
  done: "inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700",
  pending: "inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800",
} as const;

const joiningDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });

export function EmployeeTracking({ onMessage, onDecision }: {
  onMessage: (employee: TrackedEmployee, draft: string) => void;
  onDecision: () => void;
}) {
  const [employees, setEmployees] = useState<TrackedEmployee[]>();
  const [selected, setSelected] = useState("");
  const [search, setSearch] = useState("");
  const [loadError, setLoadError] = useState("");
  const [decisionError, setDecisionError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/employee-tracking", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data: TrackedEmployee[] = await response.json();
        if (!controller.signal.aborted) setEmployees(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError("Could not load employee tracking.");
      });
    return () => controller.abort();
  }, [revision]);

  const term = search.trim().toLocaleLowerCase();
  const visible = employees?.filter(({ name, profile }) =>
    [name, profile?.jobTitle, profile?.department].some((value) => value?.toLocaleLowerCase().includes(term)),
  ) ?? [];
  const employee = visible.find(({ username }) => username === selected) ?? visible[0];
  const steps = new Set(employee?.completedSteps);
  const completeCount = REQUIRED_STEPS.filter(({ id }) => steps.has(id)).length;
  const pendingCount = employee?.requests.filter(({ status }) => status === "PENDING_APPROVAL").length ?? 0;

  async function decide(task: Task, status: "APPROVED" | "REJECTED") {
    if (!employee || busyId) return;
    const username = employee.username;
    setBusyId(task.id);
    setDecisionError("");
    try {
      await updateTaskStatus(task.id, status);
      setEmployees((current) => current?.map((item) => item.username === username ? {
        ...item,
        requests: item.requests.map((request) => request.id === task.id ? { ...request, status } : request),
      } : item));
      onDecision();
    } catch (error) {
      setDecisionError(error instanceof Error ? error.message : "Could not update the request.");
      setRevision((current) => current + 1);
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-5">
      <div className="workspace-heading flex flex-wrap items-start justify-between gap-4">
        <div><h1 className="font-heading text-3xl font-bold tracking-tight text-[#14243D]">Employee tracking</h1><p className="mt-1 text-sm text-slate-500">Review first-week progress and requests for each employee.</p></div>
      </div>
      {loadError && (
        <div className={styles.feedback} role="alert">
          {loadError} <button type="button" className="font-semibold text-blue-700 hover:underline" onClick={() => {
            setLoadError("");
            setRevision((current) => current + 1);
          }}>Retry</button>
        </div>
      )}
      <div className={styles.layout}>
        <aside className={`${styles.panel} ${styles.directory}`} aria-label="Employee list">
          <h2 className="font-heading text-lg font-bold text-[#14243D]">Employees</h2>
          <label className={styles.search}>
            <Search size={17} aria-hidden="true" />
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search employees" aria-label="Search employees" />
          </label>
          <ul className="mt-3 max-h-[55vh] space-y-1 overflow-y-auto p-0">
            {visible.map((item) => (
              <li key={item.username}>
                <button className="grid w-full gap-1 rounded-lg border border-transparent p-2.5 text-left hover:border-blue-100 hover:bg-blue-50 aria-current:border-blue-100 aria-current:bg-blue-50" type="button" aria-current={employee?.username === item.username ? "true" : undefined} onClick={() => {
                  setSelected(item.username);
                  setDecisionError("");
                }}>
                  <strong className="text-sm text-[#14243D]">{requestDisplayText(item.name)}</strong><span className="text-xs text-slate-500">{item.profile?.jobTitle ?? "Employee"}</span>
                </button>
              </li>
            ))}
          </ul>
          {!visible.length && <p>{!employees && !loadError ? "Loading employees…" : "No matching employees."}</p>}
        </aside>

        {employee && (
          <div className={styles.details}>
            <section className={`${styles.panel} bg-gradient-to-br from-white via-white to-blue-50`} aria-label="Employee profile">
              <div className={styles.heading}>
                <div><h2 className="font-heading text-lg font-bold text-[#14243D]">{requestDisplayText(employee.name)}</h2><p className="mt-1 text-sm text-slate-500">{employee.profile?.jobTitle ?? "Job title not recorded"}</p></div>
                <button type="button" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white shadow-md shadow-blue-900/15 transition-colors hover:bg-blue-800" onClick={() => {
                  const firstName = employee.name.split(/\s+/)[0];
                  const message = completeCount === REQUIRED_STEPS.length
                    ? `Hi ${firstName}, thanks for completing your first-week checklist. Is there anything else you need help with?`
                    : `Hi ${firstName}, please update your first-week checklist when you have a chance. Let me know if you need help with any outstanding steps.`;
                  onMessage(employee, message);
                }}><MessageCircle size={16} aria-hidden="true" /> Send Reminder</button>
              </div>
              <dl className={styles.profile}>
                <div><dt>Joining date</dt><dd>{employee.profile ? joiningDate.format(new Date(employee.profile.joinedOn)) : "Not recorded"}</dd></div>
                <div><dt>Department</dt><dd>{employee.profile?.department ?? "Not recorded"}</dd></div>
                <div><dt>Location</dt><dd>{employee.profile ? requestDisplayText(employee.profile.location) : "Not recorded"}</dd></div>
              </dl>
            </section>

            <section className={styles.panel} aria-labelledby="tracking-checklist">
              <div className={styles.heading}>
                <h2 id="tracking-checklist" className="flex items-center gap-2 font-heading text-lg font-bold text-[#14243D]"><ClipboardCheck size={19} aria-hidden="true" /> Mandatory Week 1</h2>
                <span className="text-sm text-slate-500">{completeCount} of {REQUIRED_STEPS.length} complete</span>
              </div>
              <progress className="mt-3 h-2 w-full accent-blue-600" value={completeCount} max={REQUIRED_STEPS.length} aria-label="Mandatory checklist progress" />
              <div className={styles.equipment}>
                <div><Laptop size={18} aria-hidden="true" /><strong>Laptop collection and setup</strong><span>{steps.has("laptop") ? "Confirmed" : "Not confirmed"}</span></div>
                <div><CreditCard size={18} aria-hidden="true" /><strong>ID card receipt</strong><span>{steps.has("id-card") ? "Confirmed" : "Not confirmed"}</span></div>
              </div>
              <ul className={styles.checklist}>
                {REQUIRED_STEPS.map(({ id, label }) => (
                  <li key={id}>
                    <span>{label}</span>
                    <span className={steps.has(id) ? styles.done : styles.pending}>
                      {steps.has(id) && <Check size={14} aria-hidden="true" />}
                      {steps.has(id) ? "Complete" : "Pending"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className={styles.panel} aria-labelledby="tracking-requests">
              <div className={styles.heading}><h2 id="tracking-requests" className="font-heading text-lg font-bold text-[#14243D]">Requests and approvals</h2><span className="text-sm text-slate-500">{pendingCount} awaiting review</span></div>
              {decisionError && <p className={styles.feedback} role="alert">{decisionError}</p>}
              {!employee.requests.length && <p>No requests submitted.</p>}
              <ul className={styles.requests}>
                {employee.requests.map((task) => (
                  <li key={task.id}>
                    <div className={styles.heading}><h3 className="text-[15px] font-bold text-[#14243D]">{requestDisplayText(task.title)}</h3><StatusBadge status={task.status} /></div>
                    <p>{requestDisplayText(task.description)}</p>
                    <small>{task.category} · Submitted {shortDate(task.createdAt)}</small>
                    <div className={styles.requestActions}>
                      <button type="button" className="text-sm font-semibold text-blue-700 hover:underline" onClick={() => {
                        const firstName = employee.name.split(/\s+/)[0];
                        onMessage(employee, `Hi ${firstName}, I’m following up on your request: ${requestDisplayText(task.title)}. Please let me know if there are any updates or if you need help.`);
                      }}>Message about request</button>
                      {task.status === "PENDING_APPROVAL" && (
                        <>
                          <button type="button" className="rounded-md border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50" disabled={!!busyId} onClick={() => void decide(task, "REJECTED")}>Decline</button>
                          <button type="button" className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50" disabled={!!busyId} onClick={() => void decide(task, "APPROVED")}>Approve</button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
