import { prisma } from "@/server/db";

export type ContactKey = "buddy" | "manager" | "it" | "hr";

export interface OnboardingContact {
  key: ContactKey;
  role: string;
  name?: string;
  email: string;
  phone?: string;
  isDemo: boolean;
}

export const DEMO_CONTACTS: readonly OnboardingContact[] = [
  {
    key: "buddy",
    role: "Onboarding buddy",
    name: "Aarav Shah",
    email: "aarav.shah@onboardiq.example",
    phone: "+1 202-555-0101",
    isDemo: true,
  },
  {
    key: "it",
    role: "IT Service Desk",
    email: "it.help@onboardiq.example",
    phone: "+1 202-555-0103",
    isDemo: true,
  },
  {
    key: "hr",
    role: "HR onboarding",
    name: "Neha Patel",
    email: "hr.onboarding@onboardiq.example",
    phone: "+1 202-555-0104",
    isDemo: true,
  },
] as const;

export function getContactByKey(key: Exclude<ContactKey, "manager">): OnboardingContact {
  const contact = DEMO_CONTACTS.find((item) => item.key === key);
  if (!contact) {
    return DEMO_CONTACTS[0];
  }
  return contact;
}

export type ManagerLookupResult =
  | { ok: true; managers: OnboardingContact[] }
  | { ok: false; error: string };

/**
 * Read-only helper that loads active manager accounts (name and email, no phone)
 * from the Prisma User table, distinguishing lookup failure from empty results.
 */
export async function loadManagerContactsWithStatus(): Promise<ManagerLookupResult> {
  try {
    const managers = await prisma.user.findMany({
      where: { role: "manager", isActive: true },
      select: { name: true, email: true },
      orderBy: { createdAt: "asc" },
    });

    return {
      ok: true,
      managers: managers.map((manager) => ({
        key: "manager",
        role: "Reporting manager",
        name: manager.name,
        email: manager.email ?? "",
        isDemo: false,
      })),
    };
  } catch {
    return {
      ok: false,
      error: "Unable to load manager contacts from the database.",
    };
  }
}

/**
 * Read-only helper that loads active manager accounts (name and email, no phone)
 * from the Prisma User table. Returns [] if none exist or on lookup error.
 */
export async function loadManagerContacts(): Promise<OnboardingContact[]> {
  const result = await loadManagerContactsWithStatus();
  return result.ok ? result.managers : [];
}

export function formatContactLine(contact: OnboardingContact): string {
  const identity = contact.name ? `${contact.role}: ${contact.name}` : contact.role;
  const parts = [identity, contact.email, contact.phone].filter(
    (part): part is string => Boolean(part && part.trim()),
  );
  return `- ${parts.join(", ")}`;
}

export function identifyRelevantContact(text: string): ContactKey | null {
  const lower = text.toLowerCase();
  if (/\b(onboarding\s+buddy|buddy)\b/.test(lower)) {
    return "buddy";
  }
  if (/\b(reporting\s+manager|manager|approval|approves?|escalation)\b/.test(lower)) {
    return "manager";
  }
  if (
    /\b(it\s+service\s+desk|it\s+help\s*desk|it\s+desk|it\s+support|it\s+contact|help\s*desk|laptop|notebook|work\s+device|company\s+device|wifi|vpn|work\s+network|github|jira|udemy|access|software)\b/.test(
      lower,
    )
  ) {
    return "it";
  }
  if (
    /\b(hr|payroll|salary|benefits|annual\s+leave|sick\s+leave|company\s+policy|offer|id\s+card|badge|bank\s+account|uan|insurance|timesheet|reimbursement)\b/.test(
      lower,
    )
  ) {
    return "hr";
  }
  return null;
}

export function pickPrimaryContact(text: string): ContactKey {
  return identifyRelevantContact(text) ?? "buddy";
}

/**
 * Formats only the contact(s) relevant to `text`, or returns null when no
 * specific onboarding contact is identified.
 */
export async function formatRelevantContactText(text: string): Promise<string | null> {
  const key = identifyRelevantContact(text);
  if (!key) {
    return null;
  }

  if (key === "manager") {
    const managers = await loadManagerContacts();
    if (managers.length === 0) {
      return null;
    }
    return ["Relevant contact:", ...managers.map(formatContactLine)].join("\n");
  }

  const contact = getContactByKey(key);
  return ["Relevant contact (demo placeholder):", formatContactLine(contact)].join("\n");
}

/**
 * Formats onboarding contacts as plain text, loading active managers from Prisma.
 * When `primary` is provided, matching contact(s) are placed first.
 */
export async function formatContactsText(primary?: ContactKey): Promise<string> {
  const managers = await loadManagerContacts();
  const allContacts: OnboardingContact[] = [...DEMO_CONTACTS, ...managers];

  const ordered = primary
    ? [
        ...allContacts.filter((contact) => contact.key === primary),
        ...allContacts.filter((contact) => contact.key !== primary),
      ]
    : allContacts;

  return [
    "Onboarding contacts (demo placeholders for buddy/IT/HR):",
    ...ordered.map(formatContactLine),
  ].join("\n");
}
