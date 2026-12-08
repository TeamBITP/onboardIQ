import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getSession } from "@/server/auth";
import { prisma } from "@/server/db";

const agentNames = ["SEARCH", "TASK", "MAIL", "IT_ACCESS", "LEARNING", "FACILITIES"] as const;
type AgentName = typeof agentNames[number];
type Intent = "REQUEST_ACCESS" | "SEARCH_GUIDANCE" | "SUBMIT_REQUEST" | "LEARNING_GUIDANCE" | "FACILITIES_GUIDANCE" | "GENERAL_ONBOARDING";

type AgentStep = {
  agent: AgentName;
  purpose: string;
  dependsOn: AgentName[];
  input: string[];
  output: string[];
};

type OrchestrationDecision = {
  intent: Intent;
  agents: AgentName[];
  requiresApproval: boolean;
  summary: string;
  steps: AgentStep[];
};

type AgentExecution = {
  agent: AgentName;
  status: "COMPLETED" | "WAITING_FOR_APPROVAL" | "SKIPPED";
  output: string;
  data?: Record<string, unknown>;
};

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isAgentName(value: unknown): value is AgentName {
  return typeof value === "string" && agentNames.includes(value as AgentName);
}

function isIntent(value: unknown): value is Intent {
  return ["REQUEST_ACCESS", "SEARCH_GUIDANCE", "SUBMIT_REQUEST", "LEARNING_GUIDANCE", "FACILITIES_GUIDANCE", "GENERAL_ONBOARDING"].includes(value as Intent);
}

function parseDecision(output: string): OrchestrationDecision | null {
  try {
    const withoutCodeFence = output.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const objectStart = withoutCodeFence.indexOf("{");
    const objectEnd = withoutCodeFence.lastIndexOf("}");
    if (objectStart < 0 || objectEnd <= objectStart) return null;
    const parsed: unknown = JSON.parse(withoutCodeFence.slice(objectStart, objectEnd + 1));
    if (typeof parsed !== "object" || parsed === null) return null;
    const value = parsed as Partial<OrchestrationDecision>;
    const normalizedIntent = typeof value.intent === "string" ? value.intent.toUpperCase().replace(/[\s-]+/g, "_") : "";
    const intentAliases: Record<string, Intent> = {
      ACCESS_REQUEST: "REQUEST_ACCESS",
      SEARCH: "SEARCH_GUIDANCE",
      LEARNING: "LEARNING_GUIDANCE",
      FACILITIES: "FACILITIES_GUIDANCE",
    };
    const intent = isIntent(normalizedIntent) ? normalizedIntent : intentAliases[normalizedIntent];
    if (!intent) return null;

    const agents = requiredAgentsForIntent(intent);
    const summary = typeof value.summary === "string" && value.summary.trim()
      ? value.summary.trim()
      : "The request was routed to the appropriate onboarding agents.";
    const requiresApproval = typeof value.requiresApproval === "boolean"
      ? value.requiresApproval
      : intentRequiresApproval(intent);

    return { intent, agents, requiresApproval, summary, steps: buildSteps(intent, agents) };
  } catch {
    return null;
  }
}

function intentRequiresApproval(intent: Intent): boolean {
  return intent === "REQUEST_ACCESS" || intent === "SUBMIT_REQUEST";
}

function requiredAgentsForIntent(intent: Intent): AgentName[] {
  switch (intent) {
    case "REQUEST_ACCESS": return ["IT_ACCESS", "SEARCH", "TASK", "MAIL"];
    case "SUBMIT_REQUEST": return ["TASK", "MAIL"];
    case "SEARCH_GUIDANCE": return ["SEARCH"];
    case "LEARNING_GUIDANCE": return ["LEARNING", "SEARCH"];
    case "FACILITIES_GUIDANCE": return ["FACILITIES", "SEARCH"];
    default: return ["SEARCH"];
  }
}

function buildSteps(intent: Intent, agents: AgentName[]): AgentStep[] {
  const purposes: Record<AgentName, string> = {
    SEARCH: "Find verified local onboarding records relevant to the request.",
    TASK: "Create and track a local onboarding request.",
    MAIL: "Prepare a message for the approved human workflow; do not send without approval.",
    IT_ACCESS: "Check access prerequisites and identify what must be approved.",
    LEARNING: "Identify the relevant learning checklist and training guidance.",
    FACILITIES: "Identify the relevant facilities process, such as cab or navigation support.",
  };
  const order = requiredAgentsForIntent(intent).filter((agent) => agents.includes(agent));
  return order.map((agent, index) => ({
    agent,
    purpose: purposes[agent],
    dependsOn: index === 0 ? [] : [order[index - 1]],
    input: index === 0 ? ["user message", "authenticated user context"] : [`output from ${order[index - 1]} agent`],
    output: agent === "TASK" ? ["taskId", "request status"] : agent === "MAIL" ? ["message draft", "approval requirement"] : ["agent findings"],
  }));
}

function fallbackDecision(prompt: string): OrchestrationDecision {
  const normalized = prompt.toLowerCase();
  const intent: Intent = /access|udemy|permission|account|application/.test(normalized)
    ? "REQUEST_ACCESS"
    : /learning|training|course/.test(normalized)
      ? "LEARNING_GUIDANCE"
      : /cab|transport|meal|facility|office|navigation/.test(normalized)
        ? "FACILITIES_GUIDANCE"
        : "SEARCH_GUIDANCE";
  const agents = requiredAgentsForIntent(intent);
  return {
    intent,
    agents,
    requiresApproval: intentRequiresApproval(intent),
    summary: "The request was routed using the local onboarding workflow rules.",
    steps: buildSteps(intent, agents),
  };
}

async function executeAgents(workflowId: string, prompt: string, decision: OrchestrationDecision, username: string): Promise<AgentExecution[]> {
  const executions: AgentExecution[] = [];
  const terms = prompt.toLowerCase().split(/\W+/).filter((term) => term.length > 2);
  const items = await prisma.knowledgeItem.findMany();
  const results = items
    .map((item) => {
      const searchable = `${item.title} ${item.category} ${item.location} ${item.body}`.toLowerCase();
      const score = terms.reduce((total, term) => total + (searchable.includes(term) ? 1 : 0), 0);
      return { item, score };
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 3)
    .map(({ item }) => ({ id: item.id, title: item.title, category: item.category, body: item.body, isDemo: item.isDemo }));

  if (decision.agents.includes("IT_ACCESS")) {
    executions.push({
      agent: "IT_ACCESS",
      status: "COMPLETED",
      output: "Access prerequisites were prepared from the available local records. Human approval is required before access can be granted.",
      data: { prerequisites: results.map((item) => item.body), approvalRequired: true },
    });
  }

  if (decision.agents.includes("SEARCH")) {
    executions.push({
      agent: "SEARCH",
      status: "COMPLETED",
      output: results.length ? `Found ${results.length} relevant local knowledge record(s).` : "No matching local knowledge records were found.",
      data: { results },
    });
  }

  if (decision.intent === "REQUEST_ACCESS" || decision.intent === "SUBMIT_REQUEST") {
    if (decision.agents.includes("TASK")) {
      const task = await prisma.onboardingTask.create({
        data: {
          title: prompt.slice(0, 120),
          description: prompt.slice(0, 1000),
          category: "IT & Access",
          location: "Bengaluru · Kodathi (demo)",
          status: "PENDING_APPROVAL",
          activities: {
            create: {
              action: "Orchestrated access request created",
              details: `Workflow ${workflowId} created by ${username}. Awaiting human approval; no external system was contacted.`,
            },
          },
        },
      });
      executions.push({
        agent: "TASK",
        status: "WAITING_FOR_APPROVAL",
        output: "A local access request was created and is waiting for manager approval.",
        data: { taskId: task.id, status: task.status },
      });
    }
    if (decision.agents.includes("MAIL")) {
      executions.push({
        agent: "MAIL",
        status: "WAITING_FOR_APPROVAL",
        output: "A manager notification draft is ready. It will not be sent until the request is approved.",
        data: { draft: `Approval requested for workflow ${workflowId}: ${prompt}` },
      });
    }
  }

  return executions;
}

export async function POST(request: NextRequest) {
  const session = getSession(request);
  if (!session) return NextResponse.json({ error: "Sign in to use the orchestrator." }, { status: 401 });
  if (session.role !== "user") return NextResponse.json({ error: "Only an employee can start an onboarding workflow." }, { status: 403 });

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return NextResponse.json({ error: "Gemini is not configured. Add GEMINI_API_KEY to .env and restart the app." }, { status: 503 });

  let prompt: string;
  try {
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null || !("prompt" in body) || typeof body.prompt !== "string") {
      return NextResponse.json({ error: "A user message is required." }, { status: 400 });
    }
    prompt = body.prompt.trim().slice(0, 4000);
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!prompt) return NextResponse.json({ error: "Describe what you need help with." }, { status: 400 });

  try {
    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
      input: prompt,
      system_instruction: [
        "You are the OnboardIQ Orchestrator Agent.",
        "Classify the employee message, select the specialized agents needed, and create an execution sequence.",
        "The available agents are SEARCH, TASK, MAIL, IT_ACCESS, LEARNING, and FACILITIES.",
        "For access requests, use intent REQUEST_ACCESS and select IT_ACCESS, SEARCH, TASK, MAIL in that order.",
        "For any access grant, account change, or message send, requiresApproval must be true.",
        "Do not answer the employee's question yourself and do not claim that an agent executed.",
        "Return JSON only in this exact shape:",
        JSON.stringify({
          intent: "REQUEST_ACCESS",
          agents: ["IT_ACCESS", "SEARCH", "TASK", "MAIL"],
          requiresApproval: true,
          summary: "short explanation of the workflow",
          steps: [{ agent: "IT_ACCESS", purpose: "what this agent does", dependsOn: [], input: ["user message"], output: ["findings"] }],
        }),
      ].join(" "),
      generation_config: { temperature: 0.1, max_output_tokens: 1200 },
      store: false,
    });

    const modelDecision = interaction.output_text?.trim() ? parseDecision(interaction.output_text.trim()) : null;
    const routedDecision = modelDecision ?? fallbackDecision(prompt);

    const agents = requiredAgentsForIntent(routedDecision.intent);
    const decision: OrchestrationDecision = {
      ...routedDecision,
      agents,
      requiresApproval: routedDecision.requiresApproval || intentRequiresApproval(routedDecision.intent),
      steps: buildSteps(routedDecision.intent, agents),
    };
    const workflowId = `ONB-${randomUUID().slice(0, 8).toUpperCase()}`;
    const executions = await executeAgents(workflowId, prompt, decision, session.username);

    return NextResponse.json({
      workflowId,
      userMessage: prompt,
      ...decision,
      status: executions.some((execution) => execution.status === "WAITING_FOR_APPROVAL") ? "WAITING_FOR_APPROVAL" : "COMPLETED",
      executions,
    });
  } catch (error) {
    console.error("Orchestrator workflow failed:", error);
    return NextResponse.json({ error: "The orchestrator could not start this workflow." }, { status: 502 });
  }
}
