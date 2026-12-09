import {
  parseJsonObjectFromModel,
  validateFacilitiesModelOutput,
  type AgentContext,
  type AgentResult,
  type FacilitiesAgentOutput,
  type KnowledgeRecord,
  type ToolCallRecord,
} from "@/server/ai/schemas/agent.schema";
import { createAgentTools } from "@/server/ai/tools/agent-tools";
import { runAgentWithTools, type GenerateContentFn } from "@/server/ai/tools/gemini";

const FACILITIES_SYSTEM_PROMPT = [
  "You are the OnboardIQ FACILITIES Agent.",
  "Handle facilities-related onboarding questions (cab registration, office orientation, Kodathi Bengaluru campus) using ONLY Facilities records.",
  "If upstreamKnowledgeRecords already contains relevant Facilities records, reuse them without repeating search_knowledge. Otherwise call search_knowledge(query, 'Facilities').",
  "You may call get_contact('buddy') if contact details are needed.",
  "Clearly distinguish demo placeholder information from verified official instructions.",
  "Indicate whether the user is asking to submit a facilities action request (requiresActionRequest: true/false).",
  "Return JSON only in this exact shape:",
  '{"topic":"string","guidance":"string","requiresActionRequest":false,"verifiedVsDemoNote":"string"}',
].join(" ");

function collectFacilitiesRecords(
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
        (item as KnowledgeRecord).category === "Facilities" &&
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
 * FACILITIES Agent: uses Gemini function calling (`search_knowledge`, `get_contact`)
 * while reusing upstream SEARCH records when available.
 */
export async function runFacilitiesAgent(
  context: AgentContext,
  generateContentFn?: GenerateContentFn,
): Promise<AgentResult<"FACILITIES">> {
  const upstreamFacilitiesRecords = (context.upstreamOutputs.SEARCH?.records ?? []).filter(
    (record) => record.category === "Facilities",
  );
  const { search_knowledge, get_contact } = createAgentTools();

  const toolResult = await runAgentWithTools({
    systemInstruction: FACILITIES_SYSTEM_PROMPT,
    input: JSON.stringify({
      userMessage: context.userMessage,
      upstreamKnowledgeRecords: upstreamFacilitiesRecords,
    }),
    context,
    tools: { search_knowledge, get_contact },
    temperature: 0.1,
    maxOutputTokens: 500,
    generateContentFn,
  });

  const facilitiesRecords = collectFacilitiesRecords(
    upstreamFacilitiesRecords,
    toolResult.toolCalls,
  );
  if (facilitiesRecords.length === 0) {
    return {
      agent: "FACILITIES",
      status: "SKIPPED",
      output: "No matching Facilities records found; skipped.",
      data: {
        topic: "Facilities inquiry",
        guidance: "",
        requiresActionRequest: false,
        verifiedVsDemoNote: "No matching local records found.",
        sourcesUsed: [],
      },
      toolCalls: toolResult.toolCalls,
    };
  }

  const validated = validateFacilitiesModelOutput(
    parseJsonObjectFromModel(toolResult.text),
  );
  if (!validated) {
    throw new Error("FACILITIES agent received malformed model output.");
  }

  const data: FacilitiesAgentOutput = {
    topic: validated.topic,
    guidance: validated.guidance,
    requiresActionRequest: validated.requiresActionRequest,
    verifiedVsDemoNote: validated.verifiedVsDemoNote,
    sourcesUsed: facilitiesRecords.map((record) => record.title),
  };

  return {
    agent: "FACILITIES",
    status: "COMPLETED",
    output: `${validated.guidance} (${validated.verifiedVsDemoNote})`,
    data,
    toolCalls: toolResult.toolCalls,
  };
}
