import { getContactByKey } from "@/server/ai/contacts";
import {
  collectVerificationStatuses,
  computeVerificationStatus,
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
import { selectRelevantRecordsForQuery } from "@/server/ai/tools/knowledge-search";

const FACILITIES_SYSTEM_PROMPT = [
  "You are the OnboardIQ FACILITIES Agent.",
  "Handle facilities-related onboarding questions (cab registration, office orientation, Kodathi Bengaluru campus) using ONLY Facilities records.",
  "If upstreamKnowledgeRecords already contains relevant Facilities records, reuse them without repeating search_knowledge. Otherwise call search_knowledge(query, 'Facilities').",
  "You may call get_contact('buddy') if contact details are needed.",
  "Clearly distinguish demo placeholder information from verified official instructions.",
  "If the user asks about visitor registration or an owner/procedure not covered in the records, explicitly state that the available local records do not identify who manages visitor registration or specify its procedure, without inventing any contact or portal.",
  "Indicate whether the user is asking to submit a facilities action request (requiresActionRequest: true/false).",
  "Return JSON only in this exact shape:",
  '{"topic":"string","guidance":"string","requiresActionRequest":false,"verifiedVsDemoNote":"string"}',
].join(" ");

function isTransportFocusedRecord(record: KnowledgeRecord): boolean {
  const text = `${record.title} ${record.body}`;
  return (
    /\b(cab|transport|transportation|shuttle|commute)\b/i.test(text) &&
    !/\b(office\s+orientation|entry\s+process|campus)\b/i.test(text)
  );
}

function filterFacilitiesRecordsByTopic(
  prompt: string,
  records: readonly KnowledgeRecord[],
): KnowledgeRecord[] {
  const asksTransport = /\b(cab|transport|transportation|shuttle|commute|shift)\b/i.test(
    prompt,
  );
  const topicFiltered = asksTransport
    ? [...records]
    : records.filter((record) => !isTransportFocusedRecord(record));
  return selectRelevantRecordsForQuery(prompt, topicFiltered);
}

function addMissingVisitorDisclosure(
  prompt: string,
  records: readonly KnowledgeRecord[],
  guidance: string,
): string {
  const asksVisitor = /\bvisitor(?:\s+(?:registration|access|management))?\b/i.test(prompt);
  if (!asksVisitor) return guidance;
  const hasVisitorEvidence = records.some((r) => /\bvisitor\b/i.test(`${r.title} ${r.body}`));
  if (hasVisitorEvidence) return guidance;

  const disclosure =
    "The available local records do not identify who manages visitor registration or specify its procedure.";
  if (/do not identify who manages visitor|visitor registration.*not/i.test(guidance)) {
    return guidance;
  }
  return `${disclosure} ${guidance}`;
}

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
  const upstreamFacilitiesRecords = filterFacilitiesRecordsByTopic(
    context.userMessage,
    (context.upstreamOutputs.SEARCH?.records ?? []).filter(
      (record) => record.category === "Facilities",
    ),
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

  const rawFacilitiesRecords = collectFacilitiesRecords(
    upstreamFacilitiesRecords,
    toolResult.toolCalls,
  );
  const facilitiesRecords = filterFacilitiesRecordsByTopic(
    context.userMessage,
    rawFacilitiesRecords,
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
        sourceRecordIds: [],
      },
      toolCalls: toolResult.toolCalls,
    };
  }

  const buddyContact = getContactByKey("buddy");
  const validated = validateFacilitiesModelOutput(
    parseJsonObjectFromModel(toolResult.text),
    facilitiesRecords,
    [buddyContact.email],
    buddyContact.phone ? [buddyContact.phone] : [],
  );
  const verificationStatus = computeVerificationStatus(facilitiesRecords);
  const verificationStatuses = collectVerificationStatuses(facilitiesRecords);
  const rawGuidance = validated
    ? validated.guidance
    : facilitiesRecords.map((record) => record.body).join(" ");
  const guidance = addMissingVisitorDisclosure(
    context.userMessage,
    facilitiesRecords,
    rawGuidance,
  );
  const verifiedVsDemoNote = validated
    ? validated.verifiedVsDemoNote
    : verificationStatuses.includes("demo")
      ? "Demo placeholder information, not official company policy."
      : "Source verification status is unknown.";

  const data: FacilitiesAgentOutput = {
    topic: validated?.topic ?? facilitiesRecords[0].title,
    guidance,
    requiresActionRequest: validated?.requiresActionRequest ?? false,
    verifiedVsDemoNote,
    sourcesUsed: facilitiesRecords.map((record) => record.title),
    sourceRecordIds: facilitiesRecords.map((record) => record.id),
    verificationStatus,
    verificationStatuses,
  };

  return {
    agent: "FACILITIES",
    status: "COMPLETED",
    output: `${guidance} (${verifiedVsDemoNote})`,
    data,
    toolCalls: toolResult.toolCalls,
  };
}
