import { formatContactLine, getContactByKey } from "@/server/ai/contacts";
import {
  parseJsonObjectFromModel,
  validateItAccessModelOutput,
  type AgentContext,
  type AgentResult,
  type ItAccessAgentOutput,
} from "@/server/ai/schemas/agent.schema";
import { generateAgentText } from "@/server/ai/tools/gemini";
import { searchKnowledgeBase } from "@/server/ai/tools/knowledge-search";

const IT_SERVICE_DESK_CONTACT = formatContactLine(getContactByKey("it")).replace(/^- /, "");

const IT_ACCESS_SYSTEM_PROMPT = [
  "You are the OnboardIQ IT_ACCESS Agent.",
  "Answer the employee's IT, laptop, or access question using ONLY the supplied IT & Access knowledge records.",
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
          query: `${context.userMessage} application access laptop`,
          strictCategory: "IT & Access",
          limit: 3,
        });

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
    };
  }

  const raw = await generateAgentText({
    systemInstruction: IT_ACCESS_SYSTEM_PROMPT,
    input: JSON.stringify({
      userMessage: context.userMessage,
      requester: context.user.name,
      itServiceDeskContact: `${IT_SERVICE_DESK_CONTACT} (demo)`,
      knowledgeRecords: records,
    }),
    temperature: 0.1,
    maxOutputTokens: 500,
  });

  const validated = validateItAccessModelOutput(parseJsonObjectFromModel(raw));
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
  };
}
