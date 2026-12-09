"use client";

import { useState, type ReactNode } from "react";
import { ArrowRight, BadgeCheck, BookOpen, Building2, Bus, Clock3, GraduationCap, HeartHandshake, Landmark, Laptop, LifeBuoy, MapPin, Phone, Receipt, ShieldCheck, ShieldPlus, Users, type LucideIcon } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { Task } from "@/types";
import { ONBOARDING_REQUESTS, REQUIRED_STEPS, type OnboardingRequest, type StepId, type TrackedOnboardingRequest } from "./checklist";
import { onboardingDetails as details, type Contact } from "./details";
import type { OnboardingProgress } from "./useOnboardingProgress";
import styles from "./Onboarding.module.css";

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
          <div key={id} className={styles.tile} data-tone={tone}>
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
          className={styles.cardBody}
          data-tone={selected.tone}
        >
          <h3>{selected.title}</h3>
          {selected.body}
        </section>
      )}
    </section>
  );
}

interface OnboardingProps {
  username: string;
  progress: OnboardingProgress;
  tasks: Task[];
  requestsLoading: boolean;
  canCreateRequest: boolean;
  onRequest: (kind: OnboardingRequest) => void;
  onViewRequest: (id: string) => void;
}

export function Onboarding({
  username, progress, tasks, requestsLoading, canCreateRequest, onRequest, onViewRequest,
}: OnboardingProps) {
  const buddy = details.buddyByUser?.[username];
  const training = details.trainingByUser?.[username];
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
            <button className="text-button" type="button" onClick={() => onViewRequest(task.id)}>
              View request <ArrowRight size={15} />
            </button>
          </>
        )}
        {canCreateRequest && (!task || task.status === "REJECTED") && (
          <button className="outline-button" type="button" onClick={() => onRequest(kind)}>{action}</button>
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
        {canCreateRequest && <button className="outline-button" type="button" onClick={() => onRequest("it-help")}>Get IT help</button>}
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
    <div className={`page-section ${styles.page}`}>
      <div className="page-heading">
        <div>
          <h1>Onboarding</h1>
          <p>Contacts, locations, and procedures shown are examples.</p>
        </div>
        <details className={styles.buddy}>
          <summary className="outline-button"><LifeBuoy size={16} /> Contact onboarding buddy</summary>
          <div className={`panel ${styles.buddyPanel}`}>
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
