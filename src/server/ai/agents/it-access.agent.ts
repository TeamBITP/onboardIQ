import { getContactByKey } from "@/server/ai/contacts";
import {
  collectVerificationStatuses,
  computeVerificationStatus,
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

const IT_SERVICE_DESK_CONTACT = getContactByKey("it");

const IT_ACCESS_SYSTEM_PROMPT = [
  "You are the OnboardIQ IT_ACCESS Agent.",
  "Answer the employee's IT, laptop, or access question using ONLY IT & Access knowledge records and contacts.",
  "If upstreamKnowledgeRecords already contains relevant IT & Access records, reuse them without repeating search_knowledge. Otherwise call search_knowledge(query, 'IT & Access').",
  "You may call get_contact('it') if IT Service Desk contact details are needed.",
  "Do not invent locations, steps, prerequisites, or contacts not present in retrieved records or get_contact('it').",
  "If no documented self-service procedure exists in the records for a laptop issue, direct the user to the IT Service Desk contact from get_contact('it') without saying 'There is no documented procedure'.",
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

  const validated = validateItAccessModelOutput(
    parseJsonObjectFromModel(toolResult.text),
    records,
    [IT_SERVICE_DESK_CONTACT.email],
    IT_SERVICE_DESK_CONTACT.phone ? [IT_SERVICE_DESK_CONTACT.phone] : [],
  );
  const guidance = validated
    ? validated.guidance
    : records.map((record) => record.body).join(" ");
  const prerequisites = validated ? validated.prerequisites : [];

  const isRealAccessRequest =
    context.intent === "REQUEST_ACCESS" || context.intent === "SUBMIT_REQUEST";
  const requestedResource = isLaptopOnlyQuery(context.userMessage)
    ? "Laptop"
    : validated?.requestedResource ?? "Access";
  const verificationStatus = computeVerificationStatus(records);
  const verificationStatuses = collectVerificationStatuses(records);

  const data: ItAccessAgentOutput = {
    requestedResource,
    prerequisites,
    approvalRequired: isRealAccessRequest,
    recommendedCategory: "IT & Access",
    guidance,
    sourcesUsed: records.map((record) => record.title),
    verificationStatus,
    verificationStatuses,
  };

  return {
    agent: "IT_ACCESS",
    status: "COMPLETED",
    output: isRealAccessRequest
      ? `${guidance} (Approval required; no access granted.)`
      : guidance,
    data,
    toolCalls: toolResult.toolCalls,
  };
}
