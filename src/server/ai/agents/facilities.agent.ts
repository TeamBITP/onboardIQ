import {
  parseJsonObjectFromModel,
  validateFacilitiesModelOutput,
  type AgentContext,
  type AgentResult,
  type FacilitiesAgentOutput,
} from "@/server/ai/schemas/agent.schema";
import { generateAgentText } from "@/server/ai/tools/gemini";
import { searchKnowledgeBase } from "@/server/ai/tools/knowledge-search";

const FACILITIES_SYSTEM_PROMPT = [
  "You are the OnboardIQ FACILITIES Agent.",
  "Handle facilities-related onboarding questions (cab registration, office orientation, Kodathi Bengaluru campus) using ONLY the supplied Facilities records.",
  "Clearly distinguish demo placeholder information from verified official instructions.",
  "Indicate whether the user is asking to submit a facilities action request (requiresActionRequest: true/false).",
  "Return JSON only in this exact shape:",
  '{"topic":"string","guidance":"string","requiresActionRequest":false,"verifiedVsDemoNote":"string"}',
].join(" ");

/**
 * FACILITIES Agent: consumes Facilities records from SEARCH or retrieves them directly.
 */
export async function runFacilitiesAgent(
  context: AgentContext,
): Promise<AgentResult<"FACILITIES">> {
  const upstreamFacilitiesRecords = (context.upstreamOutputs.SEARCH?.records ?? []).filter(
    (record) => record.category === "Facilities",
  );
  const facilitiesRecords =
    upstreamFacilitiesRecords.length > 0
      ? upstreamFacilitiesRecords
      : await searchKnowledgeBase({
          query: `${context.userMessage} facilities cab office`,
          strictCategory: "Facilities",
          limit: 3,
        });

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
    };
  }

  const raw = await generateAgentText({
    systemInstruction: FACILITIES_SYSTEM_PROMPT,
    input: JSON.stringify({
      userMessage: context.userMessage,
      knowledgeRecords: facilitiesRecords,
    }),
    temperature: 0.1,
    maxOutputTokens: 500,
  });

  const validated = validateFacilitiesModelOutput(parseJsonObjectFromModel(raw));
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
  };
}
