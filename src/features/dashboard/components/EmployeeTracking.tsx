"use client";

import { useEffect, useState } from "react";
import { Check, ClipboardCheck, CreditCard, Laptop, MessageCircle, Search } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { updateTaskStatus } from "@/features/dashboard/api";
import { REQUIRED_STEPS } from "@/features/onboarding/checklist";
import { requestDisplayText, shortDate } from "@/lib/utils";
import type { Task, TrackedEmployee } from "@/types";
import styles from "./EmployeeTracking.module.css";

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
    <div className="page-section">
      <div className="page-heading">
        <div><h1>Employee tracking</h1><p>Review first-week progress and requests for each employee.</p></div>
      </div>
      {loadError && (
        <div className={styles.feedback} role="alert">
          {loadError} <button type="button" className="text-button" onClick={() => {
            setLoadError("");
            setRevision((current) => current + 1);
          }}>Retry</button>
        </div>
      )}
      <div className={styles.layout}>
        <aside className={`panel ${styles.directory}`} aria-label="Employee list">
          <h2>Employees</h2>
          <label className={styles.search}>
            <Search size={17} aria-hidden="true" />
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search employees" aria-label="Search employees" />
          </label>
          <ul>
            {visible.map((item) => (
              <li key={item.username}>
                <button type="button" aria-current={employee?.username === item.username ? "true" : undefined} onClick={() => {
                  setSelected(item.username);
                  setDecisionError("");
                }}>
                  <strong>{requestDisplayText(item.name)}</strong><span>{item.profile?.jobTitle ?? "Employee"}</span>
                </button>
              </li>
            ))}
          </ul>
          {!visible.length && <p>{!employees && !loadError ? "Loading employees…" : "No matching employees."}</p>}
        </aside>

        {employee && (
          <div className={styles.details}>
            <section className={`panel ${styles.summary}`} aria-label="Employee profile">
              <div className={styles.heading}>
                <div><h2>{requestDisplayText(employee.name)}</h2><p>{employee.profile?.jobTitle ?? "Job title not recorded"}</p></div>
                <button type="button" className="outline-button" onClick={() => {
                  const firstName = employee.name.split(/\s+/)[0];
                  const message = completeCount === REQUIRED_STEPS.length
                    ? `Hi ${firstName}, thanks for completing your first-week checklist. Is there anything else you need help with?`
                    : `Hi ${firstName}, please update your first-week checklist when you have a chance. Let me know if you need help with any outstanding steps.`;
                  onMessage(employee, message);
                }}><MessageCircle size={16} aria-hidden="true" /> Message in Chat</button>
              </div>
              <dl className={styles.profile}>
                <div><dt>Joining date</dt><dd>{employee.profile ? joiningDate.format(new Date(employee.profile.joinedOn)) : "Not recorded"}</dd></div>
                <div><dt>Department</dt><dd>{employee.profile?.department ?? "Not recorded"}</dd></div>
                <div><dt>Location</dt><dd>{employee.profile ? requestDisplayText(employee.profile.location) : "Not recorded"}</dd></div>
              </dl>
            </section>

            <section className="panel" aria-labelledby="tracking-checklist">
              <div className={styles.heading}>
                <h2 id="tracking-checklist"><ClipboardCheck size={19} aria-hidden="true" /> Mandatory Week 1</h2>
                <span>{completeCount} of {REQUIRED_STEPS.length} complete</span>
              </div>
              <progress className={styles.progress} value={completeCount} max={REQUIRED_STEPS.length} aria-label="Mandatory checklist progress" />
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

            <section className="panel" aria-labelledby="tracking-requests">
              <div className={styles.heading}><h2 id="tracking-requests">Requests and approvals</h2><span>{pendingCount} awaiting review</span></div>
              {decisionError && <p className={styles.feedback} role="alert">{decisionError}</p>}
              {!employee.requests.length && <p>No requests submitted.</p>}
              <ul className={styles.requests}>
                {employee.requests.map((task) => (
                  <li key={task.id}>
                    <div className={styles.heading}><h3>{requestDisplayText(task.title)}</h3><StatusBadge status={task.status} /></div>
                    <p>{requestDisplayText(task.description)}</p>
                    <small>{task.category} · Submitted {shortDate(task.createdAt)}</small>
                    <div className={styles.requestActions}>
                      <button type="button" className="text-button" onClick={() => {
                        const firstName = employee.name.split(/\s+/)[0];
                        onMessage(employee, `Hi ${firstName}, I’m following up on your request: ${requestDisplayText(task.title)}. Please let me know if there are any updates or if you need help.`);
                      }}>Message about request</button>
                      {task.status === "PENDING_APPROVAL" && (
                        <>
                          <button type="button" className="reject-button" disabled={!!busyId} onClick={() => void decide(task, "REJECTED")}>Decline</button>
                          <button type="button" className="approve-button" disabled={!!busyId} onClick={() => void decide(task, "APPROVED")}>Approve</button>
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
