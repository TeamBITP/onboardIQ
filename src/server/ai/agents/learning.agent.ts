import { getContactByKey } from "@/server/ai/contacts";
import {
  collectVerificationStatuses,
  computeVerificationStatus,
  parseJsonObjectFromModel,
  validateLearningModelOutput,
  type AgentContext,
  type AgentResult,
  type KnowledgeRecord,
  type LearningAgentOutput,
  type ToolCallRecord,
} from "@/server/ai/schemas/agent.schema";
import { createAgentTools } from "@/server/ai/tools/agent-tools";
import { runAgentWithTools, type GenerateContentFn } from "@/server/ai/tools/gemini";

const LEARNING_SYSTEM_PROMPT = [
  "You are the OnboardIQ LEARNING Agent.",
  "Use ONLY Learning knowledge records to recommend onboarding learning steps and an actionable checklist.",
  "If upstreamKnowledgeRecords already contains relevant Learning records, reuse them without repeating search_knowledge. Otherwise call search_knowledge(query, 'Learning').",
  "You may call get_contact('hr') or get_contact('buddy') if contact details are needed.",
  "Do not invent mandatory course names or company policies not present in the records; note that demo placeholders must be confirmed with the manager or Learning coordinator.",
  "Return JSON only in this exact shape:",
  '{"recommendedCourses":["string"],"checklist":["string"],"guidance":"string"}',
].join(" ");

function collectLearningRecords(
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
        (item as KnowledgeRecord).category === "Learning" &&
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
 * LEARNING Agent: uses Gemini function calling (`search_knowledge`, `get_contact`)
 * while reusing upstream SEARCH records when available.
 */
export async function runLearningAgent(
  context: AgentContext,
  generateContentFn?: GenerateContentFn,
): Promise<AgentResult<"LEARNING">> {
  const upstreamLearningRecords = (context.upstreamOutputs.SEARCH?.records ?? []).filter(
    (record) => record.category === "Learning",
  );

  // Reuse valid upstream SEARCH Learning records deterministically without an extra Gemini call
  if (upstreamLearningRecords.length > 0) {
    const primary = upstreamLearningRecords[0];
    const verificationStatus = computeVerificationStatus(upstreamLearningRecords);
    const verificationStatuses = collectVerificationStatuses(upstreamLearningRecords);
    const data: LearningAgentOutput = {
      recommendedCourses: [],
      checklist: [
        "Confirm mandatory courses, due dates, and project-specific learning with your manager or Learning coordinator.",
      ],
      guidance: primary.body,
      sourcesUsed: upstreamLearningRecords.map((record) => record.title),
      isDemoOnly: verificationStatuses.includes("demo"),
      verificationStatus,
      verificationStatuses,
    };

    return {
      agent: "LEARNING",
      status: "COMPLETED",
      output: primary.body,
      data,
      toolCalls: [],
    };
  }

  const { search_knowledge, get_contact } = createAgentTools();

  const toolResult = await runAgentWithTools({
    systemInstruction: LEARNING_SYSTEM_PROMPT,
    input: JSON.stringify({
      userMessage: context.userMessage,
      upstreamKnowledgeRecords: upstreamLearningRecords,
    }),
    context,
    tools: { search_knowledge, get_contact },
    temperature: 0.1,
    maxOutputTokens: 500,
    generateContentFn,
  });

  const learningRecords = collectLearningRecords(
    upstreamLearningRecords,
    toolResult.toolCalls,
  );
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
      toolCalls: toolResult.toolCalls,
    };
  }

  const hrContact = getContactByKey("hr");
  const buddyContact = getContactByKey("buddy");
  const validated = validateLearningModelOutput(
    parseJsonObjectFromModel(toolResult.text),
    learningRecords,
    [hrContact.email, buddyContact.email],
    [hrContact.phone, buddyContact.phone].filter((p): p is string => Boolean(p)),
  );
  const verificationStatus = computeVerificationStatus(learningRecords);
  const verificationStatuses = collectVerificationStatuses(learningRecords);
  const guidance = validated
    ? validated.guidance
    : learningRecords.map((record) => record.body).join(" ");
  const checklist = validated
    ? validated.checklist
    : [
        "Confirm mandatory courses, due dates, and project-specific learning with your manager or Learning coordinator.",
      ];

  const data: LearningAgentOutput = {
    recommendedCourses: validated ? validated.recommendedCourses : [],
    checklist,
    guidance,
    sourcesUsed: learningRecords.map((record) => record.title),
    isDemoOnly: verificationStatuses.includes("demo"),
    verificationStatus,
    verificationStatuses,
  };

  return {
    agent: "LEARNING",
    status: "COMPLETED",
    output: guidance,
    data,
    toolCalls: toolResult.toolCalls,
  };
}
