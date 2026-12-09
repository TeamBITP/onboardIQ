import {
  parseJsonObjectFromModel,
  validateRouterModelOutput,
  type AgentName,
  type AgentStep,
  type Intent,
} from "@/server/ai/schemas/agent.schema";
import { generateAgentText } from "@/server/ai/tools/gemini";

export interface RoutingPlan {
  intent: Intent;
  agents: AgentName[];
  requiresApproval: boolean;
  steps: AgentStep[];
}

const ROUTER_SYSTEM_PROMPT = [
  "You are the OnboardIQ Orchestrator Router.",
  "Analyze the employee's message and choose ONLY the specialized agents actually needed.",
  "Available agents:",
  "- SEARCH: search local SQLite onboarding knowledge base.",
  "- IT_ACCESS: provide access guidance or check software/account/GitHub/application access prerequisites.",
  "- LEARNING: recommend onboarding training, courses, and learning checklists.",
  "- FACILITIES: answer Bengaluru office, cab, or transport questions.",
  "- TASK: create a local PENDING_APPROVAL request ONLY when the user explicitly asks to submit, create, or request an action.",
  "- MAIL: draft a manager approval notification ONLY when TASK creates a request.",
  "Rules:",
  "1. Distinguish informational questions ('What is the GitHub access process?', 'I need cab registration information') from action requests ('Please submit a GitHub access request').",
  "2. For informational queries (even about access or cab registration), do NOT include TASK or MAIL.",
  "3. Use IT_ACCESS without TASK/MAIL when the user only asks about access process/requirements.",
  "4. If TASK is included, MAIL must also be included.",
  "Return JSON only in this exact shape:",
  '{"intent":"REQUEST_ACCESS|SEARCH_GUIDANCE|SUBMIT_REQUEST|LEARNING_GUIDANCE|FACILITIES_GUIDANCE|GENERAL_ONBOARDING","agents":["SEARCH"]}',
].join(" ");

const AGENT_PURPOSES: Record<AgentName, string> = {
  SEARCH: "Search the local SQLite knowledge base and ground relevant records.",
  IT_ACCESS: "Identify access prerequisites and enforce human-approval requirements.",
  LEARNING: "Recommend onboarding learning steps and checklists from local records.",
  FACILITIES: "Provide Bengaluru office and transport guidance, distinguishing demo from verified info.",
  TASK: "Create a local PENDING_APPROVAL onboarding request in SQLite.",
  MAIL: "Prepare a manager approval email draft without sending prematurely.",
};

/**
 * Determines whether the user is asking to submit/perform an action
 * rather than asking an informational question.
 */
export function hasActionRequestIntent(prompt: string): boolean {
  const text = prompt.trim().toLowerCase();
  const startsWithQuestionWord = /^(what|how|where|when|who|why|which|show\s+me|tell\s+me|explain|list)\b/.test(
    text,
  );
  const asksForInformationOnly =
    /\b(information|info|process|guide|guidance|steps|requirements|details|policy)\b/.test(
      text,
    );

  if (startsWithQuestionWord) {
    return false;
  }

  if (/\b(submit|create|open|file|raise|book|grant|provision|apply\s+for)\b/.test(text)) {
    return true;
  }

  if (
    !asksForInformationOnly &&
    /\b(please\s+)?request\b/.test(text)
  ) {
    return true;
  }

  if (
    !asksForInformationOnly &&
    /\b(i\s+need|i\s+want)\s+(?:[a-z0-9._-]+\s+){0,2}(?:access|to\s+get\s+access)\b/.test(
      text,
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Builds a directed acyclic graph (DAG) of steps:
 * - SEARCH runs first when selected.
 * - Domain agents (IT_ACCESS, LEARNING, FACILITIES) run in parallel after SEARCH.
 * - TASK depends on all selected domain agents (or SEARCH).
 * - MAIL depends on TASK and all selected domain agents so it receives full context.
 */
export function buildDagSteps(agents: AgentName[]): AgentStep[] {
  const set = new Set(agents);
  const hasSearch = set.has("SEARCH");
  const steps: AgentStep[] = [];

  if (hasSearch) {
    steps.push({
      agent: "SEARCH",
      purpose: AGENT_PURPOSES.SEARCH,
      dependsOn: [],
      input: ["userMessage"],
      output: ["records", "groundedSummary"],
    });
  }

  const domainAgents: AgentName[] = ["IT_ACCESS", "LEARNING", "FACILITIES"];
  const selectedDomainAgents = domainAgents.filter((agent) => set.has(agent));

  for (const agent of selectedDomainAgents) {
    steps.push({
      agent,
      purpose: AGENT_PURPOSES[agent],
      dependsOn: hasSearch ? ["SEARCH"] : [],
      input: hasSearch ? ["userMessage", "SEARCH.records"] : ["userMessage"],
      output:
        agent === "IT_ACCESS"
          ? ["requestedResource", "prerequisites", "approvalRequired"]
          : agent === "LEARNING"
            ? ["recommendedCourses", "checklist"]
            : ["topic", "guidance", "verifiedVsDemoNote"],
    });
  }

  if (set.has("TASK")) {
    const taskDeps: AgentName[] =
      selectedDomainAgents.length > 0
        ? selectedDomainAgents
        : hasSearch
          ? ["SEARCH"]
          : [];

    steps.push({
      agent: "TASK",
      purpose: AGENT_PURPOSES.TASK,
      dependsOn: taskDeps,
      input: taskDeps.length ? taskDeps.map((dep) => `${dep} output`) : ["userMessage"],
      output: ["taskId", "status", "category"],
    });
  }

  if (set.has("MAIL")) {
    const mailDeps: AgentName[] = [
      ...(set.has("TASK") ? (["TASK"] as AgentName[]) : []),
      ...selectedDomainAgents,
      ...(selectedDomainAgents.length === 0 && hasSearch
        ? (["SEARCH"] as AgentName[])
        : []),
    ];

    steps.push({
      agent: "MAIL",
      purpose: AGENT_PURPOSES.MAIL,
      dependsOn: mailDeps,
      input: mailDeps.length
        ? mailDeps.map((dep) => `${dep} output`)
        : ["userMessage"],
      output: ["subject", "draftBody", "isDraft", "sent"],
    });
  }

  return steps;
}

function normalizeRoutingDecision(
  rawAgents: AgentName[],
  rawIntent: Intent,
  prompt: string,
): { intent: Intent; agents: AgentName[] } {
  const unique = new Set<AgentName>(rawAgents);
  const actionIntended = hasActionRequestIntent(prompt);

  if (
    unique.has("IT_ACCESS") ||
    unique.has("LEARNING") ||
    unique.has("FACILITIES") ||
    unique.size === 0
  ) {
    unique.add("SEARCH");
  }

  let intent: Intent = rawIntent;

  if (actionIntended) {
    unique.add("TASK");
    unique.add("MAIL");
    if (unique.has("IT_ACCESS")) {
      intent = "REQUEST_ACCESS";
    } else if (intent !== "REQUEST_ACCESS") {
      intent = "SUBMIT_REQUEST";
    }
  } else {
    unique.delete("TASK");
    unique.delete("MAIL");
    if (intent === "REQUEST_ACCESS" || intent === "SUBMIT_REQUEST") {
      intent = unique.has("FACILITIES")
        ? "FACILITIES_GUIDANCE"
        : unique.has("LEARNING")
          ? "LEARNING_GUIDANCE"
          : "SEARCH_GUIDANCE";
    }
  }

  const order: AgentName[] = [
    "SEARCH",
    "IT_ACCESS",
    "LEARNING",
    "FACILITIES",
    "TASK",
    "MAIL",
  ];
  return {
    intent,
    agents: order.filter((agent) => unique.has(agent)),
  };
}

export function fallbackRoute(prompt: string): RoutingPlan {
  const text = prompt.toLowerCase();
  const mentionsAccess = /\b(access|github|udemy|permission|account|application|vpn|tool)\b/.test(
    text,
  );
  const mentionsLearning = /\b(learning|training|course|checklist|backend)\b/.test(text);
  const mentionsFacilities = /\b(cab|transport|transportation|shuttle|meal|facility|facilities|office|kodathi|navigation)\b/.test(
    text,
  );
  const actionIntended = hasActionRequestIntent(prompt);

  const agents: AgentName[] = ["SEARCH"];
  let intent: Intent = "SEARCH_GUIDANCE";

  if (mentionsAccess) {
    agents.push("IT_ACCESS");
    intent = actionIntended ? "REQUEST_ACCESS" : "SEARCH_GUIDANCE";
  }
  if (mentionsLearning) {
    agents.push("LEARNING");
    if (!mentionsAccess) intent = "LEARNING_GUIDANCE";
  }
  if (mentionsFacilities) {
    agents.push("FACILITIES");
    if (!mentionsAccess && !mentionsLearning) intent = "FACILITIES_GUIDANCE";
  }
  if (actionIntended) {
    agents.push("TASK", "MAIL");
    if (!mentionsAccess) intent = "SUBMIT_REQUEST";
  }

  const normalized = normalizeRoutingDecision(agents, intent, prompt);
  return {
    intent: normalized.intent,
    agents: normalized.agents,
    requiresApproval: normalized.agents.includes("TASK"),
    steps: buildDagSteps(normalized.agents),
  };
}

/**
 * Classifies intent and builds a minimal DAG execution plan.
 * Validates router output and falls back to deterministic routing if malformed.
 */
export async function routeRequest(prompt: string): Promise<RoutingPlan> {
  try {
    const raw = await generateAgentText({
      systemInstruction: ROUTER_SYSTEM_PROMPT,
      input: prompt,
      temperature: 0.1,
      maxOutputTokens: 300,
      retries: 1,
    });

    const parsed = parseJsonObjectFromModel(raw);
    const validated = validateRouterModelOutput(parsed);
    if (!validated) return fallbackRoute(prompt);

    const normalized = normalizeRoutingDecision(
      validated.agents,
      validated.intent,
      prompt,
    );
    return {
      intent: normalized.intent,
      agents: normalized.agents,
      requiresApproval: normalized.agents.includes("TASK"),
      steps: buildDagSteps(normalized.agents),
    };
  } catch {
    return fallbackRoute(prompt);
  }
}
