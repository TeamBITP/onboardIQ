import type { SessionUser } from "@/server/auth";

export const AGENT_NAMES = [
  "SEARCH",
  "IT_ACCESS",
  "LEARNING",
  "FACILITIES",
  "TASK",
  "MAIL",
] as const;

export type AgentName = (typeof AGENT_NAMES)[number];

export const INTENTS = [
  "REQUEST_ACCESS",
  "SEARCH_GUIDANCE",
  "SUBMIT_REQUEST",
  "LEARNING_GUIDANCE",
  "FACILITIES_GUIDANCE",
  "GENERAL_ONBOARDING",
  "CONTACT_LOOKUP",
  "CLARIFICATION_NEEDED",
  "OUT_OF_SCOPE",
  "GREETING",
] as const;

export type Intent = (typeof INTENTS)[number];

export type AgentExecutionStatus =
  | "PENDING"
  | "RUNNING"
  | "COMPLETED"
  | "WAITING_FOR_APPROVAL"
  | "FAILED"
  | "SKIPPED";

export type WorkflowStatus =
  | "COMPLETED"
  | "WAITING_FOR_APPROVAL"
  | "PARTIAL_FAILURE"
  | "FAILED";

export type SourceVerificationStatus = "demo" | "unverified" | "unknown";

export interface KnowledgeRecord {
  id: string;
  title: string;
  category: string;
  location: string;
  body: string;
  isDemo: boolean;
  verificationStatus?: SourceVerificationStatus;
}

export function getRecordVerificationStatus(
  record: Partial<KnowledgeRecord>,
): SourceVerificationStatus {
  if (record.verificationStatus === "demo" || record.verificationStatus === "unverified" || record.verificationStatus === "unknown") {
    return record.verificationStatus;
  }
  if (record.isDemo === true) return "demo";
  if (record.isDemo === false) return "unverified";
  return "unknown";
}

export function collectVerificationStatuses(
  records: readonly Partial<KnowledgeRecord>[],
): SourceVerificationStatus[] {
  if (records.length === 0) return ["unknown"];
  const order: SourceVerificationStatus[] = ["demo", "unverified", "unknown"];
  const found = new Set(records.map(getRecordVerificationStatus));
  return order.filter((status) => found.has(status));
}

export function computeVerificationStatus(
  records: readonly Partial<KnowledgeRecord>[],
): SourceVerificationStatus {
  const statuses = collectVerificationStatuses(records);
  if (statuses.length === 1) return statuses[0];
  if (statuses.includes("demo")) return "demo";
  if (statuses.includes("unknown")) return "unknown";
  return "unverified";
}

export interface SearchAgentOutput {
  query: string;
  records: KnowledgeRecord[];
  groundedSummary: string;
  hasMatches: boolean;
  verificationStatus?: SourceVerificationStatus;
  verificationStatuses?: SourceVerificationStatus[];
}

export interface ItAccessAgentOutput {
  requestedResource: string;
  prerequisites: string[];
  approvalRequired: boolean;
  recommendedCategory: "IT & Access";
  guidance: string;
  sourcesUsed: string[];
  sourceRecordIds?: string[];
  verificationStatus?: SourceVerificationStatus;
  verificationStatuses?: SourceVerificationStatus[];
}

export interface LearningAgentOutput {
  recommendedCourses: string[];
  checklist: string[];
  guidance: string;
  sourcesUsed: string[];
  sourceRecordIds?: string[];
  isDemoOnly: boolean;
  verificationStatus?: SourceVerificationStatus;
  verificationStatuses?: SourceVerificationStatus[];
}

export interface FacilitiesAgentOutput {
  topic: string;
  guidance: string;
  requiresActionRequest: boolean;
  verifiedVsDemoNote: string;
  sourcesUsed: string[];
  sourceRecordIds?: string[];
  verificationStatus?: SourceVerificationStatus;
  verificationStatuses?: SourceVerificationStatus[];
}

export interface TaskAgentOutput {
  taskId: string;
  requestNumber: number;
  title: string;
  category: string;
  status: string;
  requiresApproval: boolean;
}

export interface MailAgentOutput {
  recipientRole: "manager";
  subject: string;
  draftBody: string;
  isDraft: true;
  sent: boolean;
  sendError?: string;
  blockedReason?: string;
}

export type AgentOutputDataMap = {
  SEARCH: SearchAgentOutput;
  IT_ACCESS: ItAccessAgentOutput;
  LEARNING: LearningAgentOutput;
  FACILITIES: FacilitiesAgentOutput;
  TASK: TaskAgentOutput;
  MAIL: MailAgentOutput;
};

export interface AgentResult<T extends AgentName = AgentName> {
  agent: T;
  status: "COMPLETED" | "WAITING_FOR_APPROVAL" | "SKIPPED";
  output: string;
  data: AgentOutputDataMap[T];
  toolCalls?: ToolCallRecord[];
}

export interface ToolCallRecord {
  name: string;
  arguments: Record<string, unknown>;
  status: "COMPLETED" | "FAILED" | "REJECTED";
  result?: Record<string, unknown>;
  error?: string;
}

export interface WorkflowCreatedTask {
  taskId: string;
  requestNumber: number;
  title: string;
  category: string;
  status: string;
  createdBy: string;
}

export interface AgentStep {
  agent: AgentName;
  purpose: string;
  dependsOn: AgentName[];
  input: string[];
  output: string[];
}

export interface AgentExecutionRecord {
  agent: AgentName;
  status: AgentExecutionStatus;
  output: string;
  error?: string;
  startedAt?: string;
  finishedAt?: string;
  data?: Record<string, unknown>;
  toolCalls?: ToolCallRecord[];
}

export interface AgentContext {
  requestDescription?: string;
  workflowId: string;
  userMessage: string;
  user: SessionUser;
  intent: Intent;
  upstreamOutputs: Partial<{ [K in AgentName]: AgentOutputDataMap[K] }>;
  createdTask?: WorkflowCreatedTask | null;
  onTaskCreated?: (task: WorkflowCreatedTask) => void;
  runOnceCreateTask?: (
    createFn: () => Promise<WorkflowCreatedTask>,
  ) => Promise<{ task: WorkflowCreatedTask; created: boolean }>;
}

export function isAgentName(value: unknown): value is AgentName {
  return typeof value === "string" && (AGENT_NAMES as readonly string[]).includes(value);
}

export function isIntent(value: unknown): value is Intent {
  return typeof value === "string" && (INTENTS as readonly string[]).includes(value);
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && item.trim().length > 0);
}

const GROUNDING_CONNECTIVE_WORDS = new Set([
  "about", "after", "also", "another", "available", "based", "before", "being",
  "between", "both", "check", "confirm", "contact", "could", "demo", "details",
  "does", "during", "each", "employee", "following", "from", "guidance", "have",
  "help", "here", "include", "including", "info", "information", "into", "local",
  "make", "more", "must", "need", "needs", "none", "note", "only", "other",
  "placeholder", "please", "provided", "provides", "regarding", "related",
  "relevant", "request", "requested", "requests", "should", "some", "steps",
  "such", "that", "their", "them", "then", "there", "these", "they", "this",
  "those", "through", "under", "until", "using", "verify", "when", "where",
  "which", "while", "will", "with", "within", "without", "would", "your",
]);

function normalizeDigits(value: string): string {
  return value.replace(/\D/g, "");
}

function hasUngroundedClaims(
  text: string,
  records?: readonly KnowledgeRecord[],
  allowedEmails: readonly string[] = [],
  allowedPhones: readonly string[] = [],
): boolean {
  if (!records || records.length === 0) return false;
  const corpus = records
    .map((r) => `${r.title} ${r.location} ${r.body}`)
    .join(" ")
    .toLowerCase();

  // 1. Reject URLs not present in retrieved records
  const urls = text.match(/https?:\/\/[^\s)]+/gi) ?? [];
  for (const url of urls) {
    if (!corpus.includes(url.toLowerCase())) {
      return true;
    }
  }

  // 2. Reject email addresses not present in records or explicit allowed contacts
  const emails = text.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) ?? [];
  const allowedEmailSet = new Set(allowedEmails.map((e) => e.toLowerCase()));
  for (const email of emails) {
    const lower = email.toLowerCase();
    if (!corpus.includes(lower) && !allowedEmailSet.has(lower)) {
      return true;
    }
  }

  // 3. Reject phone numbers not present in records or explicit allowed contacts
  const corpusDigits = normalizeDigits(corpus);
  const allowedPhoneDigits = allowedPhones.map(normalizeDigits).filter(Boolean);
  const phoneMatches = text.match(/(?:\+?\d[\d\s().-]{6,}\d)/g) ?? [];
  for (const phone of phoneMatches) {
    const digits = normalizeDigits(phone);
    if (digits.length < 7) continue;
    const inCorpus = corpusDigits.includes(digits);
    const inAllowed = allowedPhoneDigits.some((allowed) => allowed.includes(digits) || digits.includes(allowed));
    if (!inCorpus && !inAllowed) {
      return true;
    }
  }

  // 4. Reject invented building/tower/floor references not in retrieved records
  const locations = text.match(/\b(?:tower\s+[a-z0-9]+|\d+(?:st|nd|rd|th)\s+floor|ground\s+floor)\b/gi) ?? [];
  for (const loc of locations) {
    if (!corpus.includes(loc.toLowerCase())) {
      return true;
    }
  }

  // 5. Reject invented timings, fees/costs, and numeric deadlines not in retrieved records
  const timings = text.match(/\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b|\b\d{1,2}:\d{2}\b/gi) ?? [];
  for (const timing of timings) {
    if (!corpus.includes(timing.toLowerCase())) {
      return true;
    }
  }

  const fees = text.match(/(?:[$€£₹]|rs\.?|inr|usd)\s*\d+(?:[.,]\d+)?|\b\d+(?:[.,]\d+)?\s*(?:dollars|rupees|inr|usd|fee|cost)\b/gi) ?? [];
  for (const fee of fees) {
    if (!corpus.includes(fee.toLowerCase())) {
      return true;
    }
  }

  const deadlines = text.match(/\b(?:within|after|before|every|by)\s+\d+\s+(?:minutes?|hours?|days?|weeks?|months?)\b|\b\d+\s+(?:business|working)\s+days?\b/gi) ?? [];
  for (const deadline of deadlines) {
    if (!corpus.includes(deadline.toLowerCase())) {
      return true;
    }
  }

  // 6. Lexical grounding check (non-regex): reject if the model introduces unsupported
  // substantive factual terms (documents, eligibility, ungrounded procedures) absent from records
  const corpusTokens = new Set(
    corpus.split(/[^a-z0-9]+/).filter((t) => t.length >= 4),
  );
  const textTokens = text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4 && !GROUNDING_CONNECTIVE_WORDS.has(t));

  const novelTokens = textTokens.filter((token) => !corpusTokens.has(token));
  const uniqueNovel = new Set(novelTokens);
  if (uniqueNovel.size >= 4 && textTokens.length > 0 && novelTokens.length / textTokens.length > 0.35) {
    return true;
  }

  return false;
}

export function validateSearchModelOutput(
  parsed: Record<string, unknown> | null,
  records?: readonly KnowledgeRecord[],
  allowedEmails?: readonly string[],
  allowedPhones?: readonly string[],
): { groundedSummary: string } | null {
  if (!parsed || !isNonEmptyString(parsed.groundedSummary)) return null;
  const groundedSummary = parsed.groundedSummary.trim();
  if (hasUngroundedClaims(groundedSummary, records, allowedEmails, allowedPhones)) return null;
  return { groundedSummary };
}

export function validateItAccessModelOutput(
  parsed: Record<string, unknown> | null,
  records?: readonly KnowledgeRecord[],
  allowedEmails?: readonly string[],
  allowedPhones?: readonly string[],
): { requestedResource: string; prerequisites: string[]; guidance: string } | null {
  if (
    !parsed ||
    !isNonEmptyString(parsed.requestedResource) ||
    !isStringArray(parsed.prerequisites) ||
    !isNonEmptyString(parsed.guidance)
  ) {
    return null;
  }
  const guidance = parsed.guidance.trim();
  const prerequisites = parsed.prerequisites.map((item) => item.trim());
  if (
    hasUngroundedClaims(`${guidance} ${prerequisites.join(" ")}`, records, allowedEmails, allowedPhones)
  ) {
    return null;
  }
  return {
    requestedResource: parsed.requestedResource.trim(),
    prerequisites,
    guidance,
  };
}

export function validateLearningModelOutput(
  parsed: Record<string, unknown> | null,
  records?: readonly KnowledgeRecord[],
  allowedEmails?: readonly string[],
  allowedPhones?: readonly string[],
): { recommendedCourses: string[]; checklist: string[]; guidance: string } | null {
  if (
    !parsed ||
    !Array.isArray(parsed.recommendedCourses) ||
    !parsed.recommendedCourses.every((item) => typeof item === "string") ||
    !isStringArray(parsed.checklist) ||
    !isNonEmptyString(parsed.guidance)
  ) {
    return null;
  }
  const guidance = parsed.guidance.trim();
  const checklist = parsed.checklist.map((item) => item.trim());
  if (hasUngroundedClaims(`${guidance} ${checklist.join(" ")}`, records, allowedEmails, allowedPhones)) {
    return null;
  }

  // Filter recommendedCourses so checklist titles or ungrounded course names are never returned
  const corpus = records
    ? records.map((r) => `${r.body}`).join(" ").toLowerCase()
    : null;
  const recommendedCourses = parsed.recommendedCourses
    .map((item) => item.trim())
    .filter((course) => {
      if (!course || /checklist/i.test(course)) return false;
      if (corpus !== null) {
        return corpus.includes(course.toLowerCase());
      }
      return true;
    });

  return {
    recommendedCourses,
    checklist,
    guidance,
  };
}

export function validateFacilitiesModelOutput(
  parsed: Record<string, unknown> | null,
  records?: readonly KnowledgeRecord[],
  allowedEmails?: readonly string[],
  allowedPhones?: readonly string[],
): {
  topic: string;
  guidance: string;
  requiresActionRequest: boolean;
  verifiedVsDemoNote: string;
} | null {
  if (
    !parsed ||
    !isNonEmptyString(parsed.topic) ||
    !isNonEmptyString(parsed.guidance) ||
    typeof parsed.requiresActionRequest !== "boolean" ||
    !isNonEmptyString(parsed.verifiedVsDemoNote)
  ) {
    return null;
  }
  const guidance = parsed.guidance.trim();
  if (hasUngroundedClaims(guidance, records, allowedEmails, allowedPhones)) {
    return null;
  }
  return {
    topic: parsed.topic.trim(),
    guidance,
    requiresActionRequest: parsed.requiresActionRequest,
    verifiedVsDemoNote: parsed.verifiedVsDemoNote.trim(),
  };
}

export type RouterContactKey = "buddy" | "manager" | "it" | "hr" | "all";

const VALID_ROUTER_CONTACT_KEYS = new Set<RouterContactKey>([
  "buddy",
  "manager",
  "it",
  "hr",
  "all",
]);

export function validateRouterModelOutput(
  parsed: Record<string, unknown> | null,
): {
  intent: Intent;
  agents: AgentName[];
  hasMixedOutOfScope: boolean;
  contactKey?: RouterContactKey;
} | null {
  if (!parsed || typeof parsed.intent !== "string" || !Array.isArray(parsed.agents)) {
    return null;
  }
  const normalizedIntent = parsed.intent.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (!isIntent(normalizedIntent)) return null;

  const agents = parsed.agents.filter(isAgentName);
  const allowsEmpty =
    normalizedIntent === "OUT_OF_SCOPE" ||
    normalizedIntent === "GREETING" ||
    normalizedIntent === "CONTACT_LOOKUP" ||
    normalizedIntent === "CLARIFICATION_NEEDED";
  if (!allowsEmpty && agents.length === 0) return null;

  const rawContactKey =
    typeof parsed.contactKey === "string"
      ? (parsed.contactKey.trim().toLowerCase() as RouterContactKey)
      : undefined;
  const contactKey =
    rawContactKey && VALID_ROUTER_CONTACT_KEYS.has(rawContactKey)
      ? rawContactKey
      : undefined;

  return {
    intent: normalizedIntent,
    agents,
    hasMixedOutOfScope: parsed.hasMixedOutOfScope === true,
    ...(contactKey ? { contactKey } : {}),
  };
}

export function parseJsonObjectFromModel(raw: string): Record<string, unknown> | null {
  try {
    const cleaned = raw
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}
