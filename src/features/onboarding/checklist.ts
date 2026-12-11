export const REQUIRED_STEPS = [
  { id: "bank-account", label: "Set up your bank account" },
  { id: "uan", label: "Set up your UAN" },
  { id: "laptop", label: "Collect and set up your laptop" },
  { id: "id-card", label: "Receive your ID card" },
  { id: "work-access", label: "Set up your work account and access" },
  { id: "training", label: "Complete mandatory training" },
  { id: "timesheet", label: "Submit your first timesheet" },
  { id: "report-to-manager", label: "Report to your manager" },
] as const;

/** Visible Week 1 checklist items; some items contain multiple persisted steps. */
export const WEEK_ONE_CHECKLIST = [
  { id: "bank", stepIds: ["bank-account", "uan"] },
  { id: "laptop", stepIds: ["laptop"] },
  { id: "id-card", stepIds: ["id-card"] },
  { id: "work-access", stepIds: ["work-access"] },
  { id: "training", stepIds: ["training"] },
  { id: "timesheet", stepIds: ["timesheet"] },
  { id: "report-to-manager", stepIds: ["report-to-manager"] },
] as const;

export type StepId = (typeof REQUIRED_STEPS)[number]["id"];

export const TRACKED_ONBOARDING_REQUESTS = {
  "id-card": { title: "ID card request", category: "Facilities" },
  udemy: { title: "Udemy access request", category: "Learning" },
  transport: { title: "Transport request", category: "Facilities" },
  "insurance-enrollment": { title: "Insurance enrollment request", category: "Other" },
  reimbursement: { title: "Reimbursement request", category: "Other" },
} as const;

export const ONBOARDING_REQUESTS = {
  ...TRACKED_ONBOARDING_REQUESTS,
  "it-help": { title: "Work account and access help", category: "IT & Access" },
} as const;

export type TrackedOnboardingRequest = keyof typeof TRACKED_ONBOARDING_REQUESTS;
export type OnboardingRequest = keyof typeof ONBOARDING_REQUESTS;
