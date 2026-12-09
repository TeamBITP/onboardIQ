import {
  parseJsonObjectFromModel,
  validateLearningModelOutput,
  type AgentContext,
  type AgentResult,
  type LearningAgentOutput,
} from "@/server/ai/schemas/agent.schema";
import { generateAgentText } from "@/server/ai/tools/gemini";
import { searchKnowledgeBase } from "@/server/ai/tools/knowledge-search";

const LEARNING_SYSTEM_PROMPT = [
  "You are the OnboardIQ LEARNING Agent.",
  "Use ONLY the supplied Learning knowledge records to recommend onboarding learning steps and an actionable checklist.",
  "Do not invent mandatory course names or company policies not present in the records; note that demo placeholders must be confirmed with the manager or Learning coordinator.",
  "Return JSON only in this exact shape:",
  '{"recommendedCourses":["string"],"checklist":["string"],"guidance":"string"}',
].join(" ");

/**
 * LEARNING Agent: consumes Learning records from SEARCH or retrieves them directly.
 */
export async function runLearningAgent(
  context: AgentContext,
): Promise<AgentResult<"LEARNING">> {
  const upstreamLearningRecords = (context.upstreamOutputs.SEARCH?.records ?? []).filter(
    (record) => record.category === "Learning",
  );
  const learningRecords =
    upstreamLearningRecords.length > 0
      ? upstreamLearningRecords
      : await searchKnowledgeBase({
          query: `${context.userMessage} learning checklist training`,
          strictCategory: "Learning",
          limit: 3,
        });

  if (learningRecords.length === 0) {
    return {
      agent: "LEARNING",
      status: "SKIPPED",
      output: "No matching Learning records found; skipped.",
      data: {
        recommendedCourses: [],
        checklist: [],
        guidance: "",
        sourcesUsed: [],
        isDemoOnly: true,
      },
    };
  }

  const raw = await generateAgentText({
    systemInstruction: LEARNING_SYSTEM_PROMPT,
    input: JSON.stringify({
      userMessage: context.userMessage,
      knowledgeRecords: learningRecords,
    }),
    temperature: 0.1,
    maxOutputTokens: 500,
  });

  const validated = validateLearningModelOutput(parseJsonObjectFromModel(raw));
  if (!validated) {
    throw new Error("LEARNING agent received malformed model output.");
  }

  const data: LearningAgentOutput = {
    recommendedCourses: validated.recommendedCourses,
    checklist: validated.checklist,
    guidance: validated.guidance,
    sourcesUsed: learningRecords.map((record) => record.title),
    isDemoOnly: learningRecords.every((record) => record.isDemo),
  };

  return {
    agent: "LEARNING",
    status: "COMPLETED",
    output: validated.guidance,
    data,
  };
}
