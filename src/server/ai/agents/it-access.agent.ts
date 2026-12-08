import {
  parseJsonObjectFromModel,
  validateItAccessModelOutput,
  type AgentContext,
  type AgentResult,
  type ItAccessAgentOutput,
} from "@/server/ai/schemas/agent.schema";
import { generateAgentText } from "@/server/ai/tools/gemini";
import { searchKnowledgeBase } from "@/server/ai/tools/knowledge-search";

const IT_ACCESS_SYSTEM_PROMPT = [
  "You are the OnboardIQ IT_ACCESS Agent.",
  "Analyze the employee's access request using ONLY the supplied IT & Access knowledge records.",
  "Identify what resource/application is requested and list the concrete prerequisites from the records.",
  "Never claim that access, accounts, or permissions have been granted—human approval is always required.",
  "Return JSON only in this exact shape:",
  '{"requestedResource":"string","prerequisites":["string"],"guidance":"string"}',
].join(" ");

/**
 * IT_ACCESS Agent: consumes IT & Access records from SEARCH or retrieves them directly.
 */
export async function runItAccessAgent(
  context: AgentContext,
): Promise<AgentResult<"IT_ACCESS">> {
  const upstreamItRecords = (context.upstreamOutputs.SEARCH?.records ?? []).filter(
    (record) => record.category === "IT & Access",
  );
  const records =
    upstreamItRecords.length > 0
      ? upstreamItRecords
      : await searchKnowledgeBase({
          query: `${context.userMessage} application access`,
          strictCategory: "IT & Access",
          limit: 3,
        });

  const raw = await generateAgentText({
    systemInstruction: IT_ACCESS_SYSTEM_PROMPT,
    input: JSON.stringify({
      userMessage: context.userMessage,
      requester: context.user.name,
      knowledgeRecords: records,
    }),
    temperature: 0.1,
    maxOutputTokens: 500,
  });

  const validated = validateItAccessModelOutput(parseJsonObjectFromModel(raw));
  if (!validated) {
    throw new Error("IT_ACCESS agent received malformed model output.");
  }

  const data: ItAccessAgentOutput = {
    requestedResource: validated.requestedResource,
    prerequisites: validated.prerequisites,
    approvalRequired: true,
    recommendedCategory: "IT & Access",
    guidance: validated.guidance,
    sourcesUsed: records.map((record) => record.title),
  };

  return {
    agent: "IT_ACCESS",
    status: "COMPLETED",
    output: `${validated.guidance} (Approval required; no access granted.)`,
    data,
  };
}
