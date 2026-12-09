import { formatContactLine, getContactByKey } from "@/server/ai/contacts";
import {
  parseJsonObjectFromModel,
  validateItAccessModelOutput,
  type AgentContext,
  type AgentResult,
  type ItAccessAgentOutput,
  type KnowledgeRecord,
  type ToolCallRecord,
} from "@/server/ai/schemas/agent.schema";
import { createAgentTools } from "@/server/ai/tools/agent-tools";
import { runAgentWithTools, type GenerateContentFn } from "@/server/ai/tools/gemini";

const IT_SERVICE_DESK_CONTACT = formatContactLine(getContactByKey("it")).replace(/^- /, "");

const IT_ACCESS_SYSTEM_PROMPT = [
  "You are the OnboardIQ IT_ACCESS Agent.",
  "Answer the employee's IT, laptop, or access question using ONLY IT & Access knowledge records and contacts.",
  "If upstreamKnowledgeRecords already contains relevant IT & Access records, reuse them without repeating search_knowledge. Otherwise call search_knowledge(query, 'IT & Access').",
  "You may call get_contact('it') if IT Service Desk contact details are needed.",
  "For laptop pickup/setup, provide ONLY the documented steps from the records (Tower S1, ground floor, Laptop Walk-in Center, confirm assignment/time with IT Service Desk, collect, sign in, check network).",
  `For laptop problems (delayed/unassigned, network/Wi-Fi/VPN failure, damaged, or lost), do NOT invent troubleshooting steps and do NOT say "There is no documented procedure"; just tell the user to contact the IT Service Desk: ${IT_SERVICE_DESK_CONTACT} (demo).`,
  "Never claim that access, accounts, permissions, or laptops have been granted or issued.",
  "Return JSON only in this exact shape:",
  '{"requestedResource":"string","prerequisites":["string"],"guidance":"string"}',
].join(" ");

function isLaptopOnlyQuery(prompt: string): boolean {
  const hasLaptop = /\b(laptop|notebook|work\s+device|company\s+device)\b/i.test(prompt);
  const hasSoftwareApp = /\b(github|jira|udemy|vpn)\b/i.test(prompt);
  return hasLaptop && !hasSoftwareApp;
}

function collectItRecords(
  upstream: KnowledgeRecord[],
  toolCalls: ToolCallRecord[],
): KnowledgeRecord[] {
  const seen = new Set(upstream.map((r) => r.id));
  const merged = [...upstream];
  for (const call of toolCalls) {
    if (call.name !== "search_knowledge" || call.status !== "COMPLETED") continue;
    const raw = call.result?.records;
    if (!Array.isArray(raw)) continue;
    for (const item of raw) {
      if (
        typeof item === "object" &&
        item !== null &&
        "id" in item &&
        (item as KnowledgeRecord).category === "IT & Access" &&
        !seen.has((item as KnowledgeRecord).id)
      ) {
        seen.add((item as KnowledgeRecord).id);
        merged.push(item as KnowledgeRecord);
      }
    }
  }
  return merged;
}

/**
 * IT_ACCESS Agent: uses Gemini function calling (`search_knowledge`, `get_contact`)
 * while reusing upstream SEARCH records when available.
 */
export async function runItAccessAgent(
  context: AgentContext,
  generateContentFn?: GenerateContentFn,
): Promise<AgentResult<"IT_ACCESS">> {
  const upstreamItRecords = (context.upstreamOutputs.SEARCH?.records ?? []).filter(
    (record) => record.category === "IT & Access",
  );
  const { search_knowledge, get_contact } = createAgentTools();

  const toolResult = await runAgentWithTools({
    systemInstruction: IT_ACCESS_SYSTEM_PROMPT,
    input: JSON.stringify({
      userMessage: context.userMessage,
      requester: context.user.name,
      upstreamKnowledgeRecords: upstreamItRecords,
    }),
    context,
    tools: { search_knowledge, get_contact },
    temperature: 0.1,
    maxOutputTokens: 500,
    generateContentFn,
  });

  const records = collectItRecords(upstreamItRecords, toolResult.toolCalls);
  if (records.length === 0) {
    return {
      agent: "IT_ACCESS",
      status: "SKIPPED",
      output: "No matching IT & Access records found; skipped.",
      data: {
        requestedResource: isLaptopOnlyQuery(context.userMessage) ? "Laptop" : "Access",
        prerequisites: [],
        approvalRequired: false,
        recommendedCategory: "IT & Access",
        guidance: "",
        sourcesUsed: [],
      },
      toolCalls: toolResult.toolCalls,
    };
  }

  const validated = validateItAccessModelOutput(parseJsonObjectFromModel(toolResult.text));
  if (!validated) {
    throw new Error("IT_ACCESS agent received malformed model output.");
  }

  const isRealAccessRequest =
    context.intent === "REQUEST_ACCESS" || context.intent === "SUBMIT_REQUEST";
  const requestedResource = isLaptopOnlyQuery(context.userMessage)
    ? "Laptop"
    : validated.requestedResource;

  const data: ItAccessAgentOutput = {
    requestedResource,
    prerequisites: validated.prerequisites,
    approvalRequired: isRealAccessRequest,
    recommendedCategory: "IT & Access",
    guidance: validated.guidance,
    sourcesUsed: records.map((record) => record.title),
  };

  return {
    agent: "IT_ACCESS",
    status: "COMPLETED",
    output: isRealAccessRequest
      ? `${validated.guidance} (Approval required; no access granted.)`
      : validated.guidance,
    data,
    toolCalls: toolResult.toolCalls,
  };
}
