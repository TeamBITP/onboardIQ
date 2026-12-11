"use client";

import { useState, type ReactNode } from "react";
import { ArrowRight, BadgeCheck, BookOpen, Building2, Bus, Clock3, GraduationCap, HeartHandshake, Landmark, Laptop, LifeBuoy, MapPin, Phone, Receipt, ShieldCheck, ShieldPlus, Users, type LucideIcon } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { Task } from "@/types";
import { ONBOARDING_REQUESTS, REQUIRED_STEPS, type OnboardingRequest, type StepId, type TrackedOnboardingRequest } from "./checklist";
import { onboardingDetails as details, type Contact } from "./details";
import type { OnboardingProgress } from "./useOnboardingProgress";

const styles = {
  page: "space-y-5 text-slate-600 [&_h2]:m-0 [&_h2]:font-heading [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-[#14243D] [&_h3]:m-0 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-[#14243D] [&_h4]:mt-3.5 [&_h4]:text-xs [&_h4]:font-bold [&_h4]:text-[#14243D] [&_p]:my-1.5 [&_p]:leading-relaxed [&_a]:break-words [&_a]:text-blue-700 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5",
  contact: "flex flex-wrap gap-x-3 gap-y-1",
  tileGroup: "w-full",
  tileGrid: "grid grid-cols-[repeat(auto-fit,minmax(min(100%,128px),1fr))] gap-3.5",
  tile: "flex min-h-[clamp(128px,11vw,176px)] min-w-0 flex-col rounded-xl border p-2 [--accent:#1855a0] [--fill:#eaf3ff] [--icon:#d5e8fe] [--line:#cbdff6] [border-color:var(--line)] [background:var(--fill)] [color:var(--accent)]",
  tileTrigger: "grid flex-1 content-center justify-items-center gap-2 rounded-md border-0 bg-transparent px-0.5 py-1 text-center text-inherit hover:[background:var(--icon)] aria-expanded:[background:var(--icon)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
  cardIcon: "grid h-[42px] w-[42px] place-items-center rounded-[10px] [background:var(--icon)]",
  tileTitle: "text-sm font-bold leading-tight",
  cardBody: "mt-2.5 rounded-xl border p-3.5 [--accent:#1855a0] [--fill:#eaf3ff] [--icon:#d5e8fe] [--line:#cbdff6] [border-color:var(--line)] [background:var(--fill)]",
  completionButton: "mt-1 min-h-7 rounded-md border border-slate-900 bg-white px-1 text-[11px] font-bold text-slate-900 hover:bg-slate-100 disabled:cursor-default disabled:opacity-60 aria-pressed:border-emerald-700 aria-pressed:bg-emerald-50 aria-pressed:text-emerald-700",
  checkbox: "flex min-h-9 cursor-pointer items-center gap-2.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue-600 [&_input]:h-[17px] [&_input]:w-[17px] [&_input]:accent-blue-600",
  actions: "flex flex-wrap items-center gap-2.5 empty:hidden [&+label]:mt-2",
  contactOptions: "mb-3 flex flex-wrap items-start gap-2",
  directory: "mt-2 [&>div]:py-2 [&>div+div]:border-t [&>div+div]:border-slate-200 [&_dt]:font-bold [&_dd]:mt-0.5 [&_dd]:mb-0",
  contactReveal: "[&>summary]:cursor-pointer [&>summary]:font-bold [&>summary]:text-blue-700",
  pageHeading: "workspace-heading flex flex-wrap items-start justify-between gap-4",
  buddy: "relative top-0",
  buddyPanel: "absolute right-0 z-20 mt-1.5 w-[min(300px,80vw)] rounded-xl border border-slate-200 bg-white p-4 shadow-lg",
  groupNote: "inline-block rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-sm font-semibold text-amber-900",
  anytime: "mt-6",
} as const;

const toneClasses: Record<string, string> = {
  blue: "[--accent:#1855a0] [--fill:#eaf3ff] [--icon:#d5e8fe] [--line:#cbdff6]",
  mint: "[--accent:#136450] [--fill:#e7f8f0] [--icon:#c9efe0] [--line:#c3e8dc]",
  peach: "[--accent:#8a441d] [--fill:#fff1e4] [--icon:#f9dfc8] [--line:#f2d6bc]",
  violet: "[--accent:#583e9c] [--fill:#f2ecff] [--icon:#e5d9fb] [--line:#e0d4f4]",
};

function ContactInfo({ contact, fallback }: { contact?: Contact; fallback: string }) {
  if (!contact?.email && !contact?.phone && !contact?.name) return <p>{fallback}</p>;

  return (
    <div className={styles.contact}>
      {contact.name && <span>{contact.name}</span>}
      {contact.email && (contact.demo ? <span>{contact.email}</span> : <a href={`mailto:${contact.email}`}>{contact.email}</a>)}
      {contact.phone && (contact.demo ? <span>{contact.phone}</span> : <a href={`tel:${contact.phone}`}>{contact.phone}</a>)}
      {!contact.email && !contact.phone && <span>{fallback}</span>}
    </div>
  );
}

type Tile = {
  id: string;
  title: string;
  icon: LucideIcon;
  tone: string;
  body: ReactNode;
  completion?: ReactNode;
};

function TileGroup({ tiles, label }: { tiles: Tile[]; label: string }) {
  const [selectedId, setSelectedId] = useState<string>();
  const selected = tiles.find(({ id }) => id === selectedId);

  return (
    <section className={styles.tileGroup} aria-label={label}>
      <div className={styles.tileGrid}>
        {tiles.map(({ id, title, icon: Icon, tone, completion }) => (
          <div key={id} className={`${styles.tile} ${toneClasses[tone]}`}>
            <button
              type="button"
              className={styles.tileTrigger}
              id={`tile-${id}`}
              aria-expanded={id === selectedId}
              aria-controls={id === selectedId ? `tile-panel-${id}` : undefined}
              onClick={() => setSelectedId(id === selectedId ? undefined : id)}
            >
              <span className={styles.cardIcon}><Icon size={20} aria-hidden="true" /></span>
              <span className={styles.tileTitle}>{title}</span>
            </button>
            {completion}
          </div>
        ))}
      </div>
      {selected && (
        <section
          id={`tile-panel-${selected.id}`}
          aria-labelledby={`tile-${selected.id}`}
          className={`${styles.cardBody} ${toneClasses[selected.tone]}`}
        >
          <h3>{selected.title}</h3>
          {selected.body}
        </section>
      )}
    </section>
  );
}

interface OnboardingProps {
  userId: string;
  progress: OnboardingProgress;
  tasks: Task[];
  requestsLoading: boolean;
  canCreateRequest: boolean;
  onRequest: (kind: OnboardingRequest) => void;
  onViewRequest: (id: string) => void;
}

export function Onboarding({
  userId, progress, tasks, requestsLoading, canCreateRequest, onRequest, onViewRequest,
}: OnboardingProps) {
  const buddy = details.buddyByUser?.[userId] ?? Object.values(details.buddyByUser ?? {})[0];
  const training = details.trainingByUser?.[userId] ?? Object.values(details.trainingByUser ?? {})[0];
  const buddyFallback = buddy?.name
    ? "Ask your reporting manager or HR for your buddy’s contact details."
    : "No onboarding buddy assigned. Ask your reporting manager or HR for help.";
  const contacts = [
    ["Fire / Emergency", details.emergency],
    ["Security", details.security],
    ["Reporting manager", details.manager],
    ["IT", details.it],
    ["HR", details.hr],
  ] as const;
  const locations = [
    ["Reporting building", details.reporting],
    ["Security desk", details.securityDesk],
    ["ID card pickup", details.badgePickup],
    ["Laptop collection", details.laptopPickup],
  ] as const;

  function completionButton(title: string, ids: StepId[]) {
    const done = ids.every((id) => progress.steps?.includes(id));
    return (
      <button
        type="button"
        className={styles.completionButton}
        aria-label={`${done ? "Mark as not done" : "Mark as Done"}: ${title}`}
        aria-pressed={done}
        disabled={progress.pending}
        onClick={() => void progress.toggle(ids, !done)}
      >
        <span aria-hidden="true">{done ? "✓" : "□"}</span> {done ? "Done" : "Mark as Done"}
      </button>
    );
  }

  function checkbox(id: StepId) {
    const label = REQUIRED_STEPS.find((step) => step.id === id)?.label;
    return (
      <label className={styles.checkbox} id={`step-${id}`}>
        <input
          type="checkbox"
          checked={progress.steps?.includes(id) ?? false}
          disabled={progress.pending}
          onChange={(event) => void progress.toggle([id], event.target.checked)}
        />
        {label}
      </label>
    );
  }

  function requestActions(kind: TrackedOnboardingRequest, action: string) {
    const preset = ONBOARDING_REQUESTS[kind];
    const task = tasks.find(({ title, category }) => title === preset.title && category === preset.category);
    if (requestsLoading && !task) return <p>Loading request status…</p>;

    return (
      <div className={styles.actions}>
        {task && (
          <>
            <StatusBadge status={task.status} />
            <button className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline" type="button" onClick={() => onViewRequest(task.id)}>
              View request <ArrowRight size={15} />
            </button>
          </>
        )}
        {canCreateRequest && (!task || task.status === "REJECTED") && (
          <button className="inline-flex items-center justify-center rounded-md border border-blue-200 bg-white px-3 py-2 text-sm font-semibold text-blue-700 shadow-sm transition hover:bg-blue-50" type="button" onClick={() => onRequest(kind)}>{action}</button>
        )}
      </div>
    );
  }

  const mandatoryTiles: Tile[] = [
    {
      id: "bank",
      title: "Bank account & UAN setup",
      icon: Landmark,
      tone: "blue",
      completion: completionButton("Bank account & UAN setup", ["bank-account", "uan"]),
      body: (
        <>
        <ol>
          <li>Ask HR for the approved payroll setup channel and the documents you need.</li>
          <li>Submit your bank details through the payroll channel and confirm they were accepted.</li>
          <li>Ask Payroll how to link your existing UAN or arrange a new one if needed.</li>
        </ol>
        <div className={styles.actions}>
          {details.bankGuide && <a href={details.bankGuide.url}>{details.bankGuide.label}</a>}
          {details.uanGuide && <a href={details.uanGuide.url}>{details.uanGuide.label}</a>}
        </div>
        {checkbox("bank-account")}
        {checkbox("uan")}
        </>
      ),
    },
    {
      id: "laptop",
      title: "Laptop setup",
      icon: Laptop,
      tone: "mint",
      completion: completionButton("Laptop setup", ["laptop"]),
      body: (
        <>
        <ol>
          <li>Confirm your laptop assignment and pickup time with the IT Service Desk.</li>
          <li>Collect it from {details.laptopPickup?.details ?? "your assigned IT desk"}.</li>
          <li>Sign in and check that the laptop connects to the work network.</li>
        </ol>
        </>
      ),
    },
    {
      id: "id-card",
      title: "ID card",
      icon: BadgeCheck,
      tone: "peach",
      completion: completionButton("ID card", ["id-card"]),
      body: (
        <>
        <ol>
          <li>Use the button below to submit your ID card request.</li>
          <li>Wait for pickup instructions from Security and bring the requested identification.</li>
          <li>Mark this complete once you collect your card.</li>
        </ol>
        {requestActions("id-card", "Request ID card")}
        </>
      ),
    },
    {
      id: "access",
      title: "Work account & access",
      icon: ShieldCheck,
      tone: "violet",
      completion: completionButton("Work account & access", ["work-access"]),
      body: (
        <>
        <ol>
          <li>Sign in to work email with the account issued by IT.</li>
          <li>Follow the sign-in prompt to set up multi-factor authentication.</li>
          <li>Open your team’s tools and use Get IT help if any access is missing.</li>
        </ol>
        {canCreateRequest && <button className="inline-flex items-center justify-center rounded-md border border-blue-200 bg-white px-3 py-2 text-sm font-semibold text-blue-700 shadow-sm transition hover:bg-blue-50" type="button" onClick={() => onRequest("it-help")}>Get IT help</button>}
        </>
      ),
    },
    {
      id: "training",
      title: "Mandatory training & skills",
      icon: GraduationCap,
      tone: "blue",
      completion: completionButton("Mandatory training & skills", ["training"]),
      body: (
        <>
        <ol>
          <li>Confirm your assigned courses and due dates with your manager.</li>
          <li>Complete the courses in your learning portal and review the required skills.</li>
        </ol>
        {training ? (
          <>
            {training.courses.length > 0 && <ul aria-label="Required courses">{training.courses.map((course) =>
              <li key={course.name}>{course.url ? <a href={course.url}>{course.name}</a> : course.name}</li>,
            )}</ul>}
            {training.skills.length > 0 && <p>Required skills · {training.skills.join(", ")}</p>}
          </>
        ) : <p>Confirm the required courses and skills for your role with your reporting manager.</p>}
        </>
      ),
    },
    {
      id: "timesheet",
      title: "First timesheet",
      icon: Clock3,
      tone: "mint",
      completion: completionButton("First timesheet", ["timesheet"]),
      body: (
        <>
        {details.timesheet?.portalUrl && (
          details.timesheet.demo
            ? <p>Example portal · {details.timesheet.portalUrl}</p>
            : <a href={details.timesheet.portalUrl}>Open timesheet portal</a>
        )}
        {details.timesheet?.deadline && <p>Submission deadline · {details.timesheet.deadline}</p>}
        <ol>
          <li>Open the timesheet portal and select the correct week.</li>
          <li>Confirm the project or onboarding code with your manager.</li>
          <li>Enter your hours, review them, and submit.</li>
        </ol>
        {!details.timesheet?.portalUrl && <p>Ask your manager for the portal link and submission deadline.</p>}
        </>
      ),
    },
    {
      id: "reporting",
      title: "Report to your manager",
      icon: Building2,
      tone: "violet",
      completion: completionButton("Report to your manager", ["report-to-manager"]),
      body: (
        <>
        <ol>
          <li>Contact your reporting manager to confirm your arrival time and meeting point.</li>
          <li>Check in with your manager when you arrive and confirm your first-week priorities.</li>
          <li>Contact HR if you need help confirming your assignment or location.</li>
        </ol>
        <div className={styles.contactOptions}>
          <details>
            <summary><Users size={15} aria-hidden="true" /> Contact reporting manager</summary>
            <ContactInfo contact={details.manager} fallback="Ask HR to confirm your reporting manager's details." />
          </details>
          <details>
            <summary><Users size={15} aria-hidden="true" /> Contact HR</summary>
            <ContactInfo contact={details.hr} fallback="Check the office directory for HR's contact details." />
          </details>
        </div>
        <h4>Where to report</h4>
        <p>{details.reporting?.details ?? "Confirm the building, floor, and meeting point with your manager or HR."}</p>
        <h4>Before you arrive</h4>
        <p>{details.arrival ?? "Confirm your arrival time, entrance, and what to bring with HR."}</p>
        <h4>Onboarding buddy</h4>
        <ContactInfo contact={buddy} fallback={buddyFallback} />
        </>
      ),
    },
  ];

  const anytimeTiles: Tile[] = [
    {
      id: "udemy",
      title: "Udemy access",
      icon: BookOpen,
      tone: "peach",
      body: (
        <>
        <ol>
          <li>Open the request form and add the learning topics you need.</li>
          <li>Track the request here. Follow the activation instructions once access is granted.</li>
        </ol>
        {requestActions("udemy", "Request Udemy access")}
        </>
      ),
    },
    {
      id: "transport",
      title: "Transport request",
      icon: Bus,
      tone: "mint",
      body: (
        <>
          <ol>
            <li>Choose whether you need a shuttle or cab and include your office, preferred pickup area, and travel schedule.</li>
            <li>Submit the request and track it here. Wait for Facilities to confirm availability and pickup details.</li>
          </ol>
          {requestActions("transport", "Raise transport request")}
        </>
      ),
    },
    {
      id: "insurance-enrollment",
      title: "Insurance enrollment",
      icon: ShieldPlus,
      tone: "violet",
      body: (
        <>
          <ol>
            <li>Request enrollment help from HR. Say whether you need to enroll yourself or ask about adding a dependent.</li>
            <li>Use the benefits portal or secure channel HR provides to submit enrollment details.</li>
          </ol>
          {requestActions("insurance-enrollment", "Request insurance enrollment")}
        </>
      ),
    },
    {
      id: "reimbursement",
      title: "Reimbursement request",
      icon: Receipt,
      tone: "peach",
      body: (
        <>
          <ol>
            <li>Confirm the expense is eligible. Include the expense type, date, amount, and currency in the request.</li>
            <li>Keep your receipts and submit them through the expense channel HR provides.</li>
          </ol>
          {requestActions("reimbursement", "Raise reimbursement request")}
        </>
      ),
    },
    {
      id: "benefits",
      title: "Benefits & insurance",
      icon: HeartHandshake,
      tone: "blue",
      body: (
        <>
          <p>Ask HR for the benefits guide that applies to your role and location.</p>
          <ul>
            <li>Check coverage, eligibility, and when your plan starts.</li>
            <li>Confirm which dependents you can add and when enrollment closes.</li>
            <li>Find the provider contact and the process for insurance claims.</li>
          </ul>
          <ContactInfo contact={details.hr} fallback="Check the office directory for HR contact details." />
        </>
      ),
    },
    {
      id: "contacts",
      title: "Important contacts",
      icon: Phone,
      tone: "blue",
      body: (
        <>
        <dl className={styles.directory}>
          {contacts.map(([label, contact]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <details className={styles.contactReveal}>
                  <summary>Show contact details</summary>
                  <ContactInfo contact={contact} fallback="Contact details unavailable. Check the office directory." />
                </details>
              </dd>
            </div>
          ))}
        </dl>
        </>
      ),
    },
    {
      id: "locations",
      title: "Important locations",
      icon: MapPin,
      tone: "mint",
      body: (
        <>
        <dl className={styles.directory}>
          {locations.map(([label, location]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <p>{location?.details ?? "Confirm the location with your manager or HR."}</p>
                {location?.mapUrl && <a href={location.mapUrl}>Open map for {label.toLowerCase()}</a>}
              </dd>
            </div>
          ))}
        </dl>
        </>
      ),
    },
  ];

  return (
    <div className={`space-y-5 ${styles.page}`}>
      <div className={styles.pageHeading}>
        <div>
          <h1>Onboarding</h1>
          <p>Contacts, locations, and procedures shown are examples.</p>
        </div>
        <details className={styles.buddy}>
          <summary className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-blue-200 bg-white px-3 py-2 text-sm font-semibold text-blue-700 shadow-sm transition hover:bg-blue-50"><LifeBuoy size={16} /> Contact onboarding buddy</summary>
          <div className={styles.buddyPanel}>
            <p>Your buddy can answer day-to-day questions and guide you if you get stuck.</p>
            <ContactInfo contact={buddy} fallback={buddyFallback} />
          </div>
        </details>
      </div>

      <h2>Mandatory Week 1</h2>
      <p className={styles.groupNote}>
        Complete within one week to earn <strong>1,000 WPC coins!</strong>
      </p>
      {progress.error && !progress.pending && <p role="alert">{progress.error}</p>}
      <TileGroup label="Mandatory Week 1" tiles={mandatoryTiles} />

      <section aria-labelledby="anytime-heading" className={styles.anytime}>
        <h2 id="anytime-heading">Available anytime</h2>
        <TileGroup label="Available anytime" tiles={anytimeTiles} />
      </section>
    </div>
  );
}
