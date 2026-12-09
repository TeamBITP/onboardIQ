import {
  GoogleGenAI,
  type Content,
  type FunctionDeclaration,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from "@google/genai";
import type { AgentContext, ToolCallRecord } from "@/server/ai/schemas/agent.schema";
import type { RegisteredTool } from "@/server/ai/tools/agent-tools";

export interface GeminiTextOptions {
  systemInstruction: string;
  input: string;
  temperature?: number;
  maxOutputTokens?: number;
  retries?: number;
  timeoutMs?: number;
}

/**
 * Invokes Google Gemini via `@google/genai` with a single transient retry.
 * Throws a descriptive error if GEMINI_API_KEY is missing or the model returns no text.
 */
export async function generateAgentText({
  systemInstruction,
  input,
  temperature = 0.2,
  maxOutputTokens = 600,
  retries = 1,
  timeoutMs,
}: GeminiTextOptions): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const ai = new GoogleGenAI({ apiKey });

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const requestOptions =
        typeof timeoutMs === "number" && timeoutMs > 0
          ? {
              timeout_ms: timeoutMs,
              signal: AbortSignal.timeout(timeoutMs),
            }
          : undefined;

      const interaction = await ai.interactions.create(
        {
          model,
          input,
          system_instruction: systemInstruction,
          generation_config: {
            temperature,
            max_output_tokens: maxOutputTokens,
          },
          store: false,
        },
        requestOptions,
      );

      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error("Gemini returned an empty response.");
      }
      return text;
    } catch (error) {
      const isTimeout =
        error instanceof Error &&
        (error.name === "TimeoutError" ||
          error.name === "AbortError" ||
          error.name === "RequestTimeoutError" ||
          error.name === "RequestAbortedError" ||
          /timed out|timeout/i.test(error.message));
      lastError = isTimeout ? new Error("Gemini request timed out.") : error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini request failed.");
}

export type GenerateContentFn = (
  params: GenerateContentParameters,
) => Promise<GenerateContentResponse>;

export interface RunAgentWithToolsOptions {
  systemInstruction: string;
  input: string;
  context: AgentContext;
  tools: Record<string, RegisteredTool<any, any>>;
  maxToolExecutions?: number;
  maxModelRequests?: number;
  timeoutMs?: number;
  temperature?: number;
  maxOutputTokens?: number;
  generateContentFn?: GenerateContentFn;
}

export interface RunAgentWithToolsResult {
  text: string;
  toolCalls: ToolCallRecord[];
  toolExecutions: number;
  modelRequests: number;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Runs a bounded Gemini function-calling loop using `ai.models.generateContent`.
 * Enforces `maxToolExecutions` (default 3) on actual tool executions separately
 * from `maxModelRequests`, validates tool names/arguments, and isolates tool errors.
 */
export async function runAgentWithTools({
  systemInstruction,
  input,
  context,
  tools,
  maxToolExecutions = 3,
  maxModelRequests = 6,
  timeoutMs = 15_000,
  temperature = 0.2,
  maxOutputTokens = 700,
  generateContentFn,
}: RunAgentWithToolsOptions): Promise<RunAgentWithToolsResult> {
  let callModel = generateContentFn;
  if (!callModel) {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured.");
    }
    const ai = new GoogleGenAI({ apiKey });
    callModel = (params) => ai.models.generateContent(params);
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const declarations: FunctionDeclaration[] = Object.values(tools).map(
    (entry) => entry.declaration,
  );

  const contents: Content[] = [{ role: "user", parts: [{ text: input }] }];
  const toolCalls: ToolCallRecord[] = [];
  let toolExecutions = 0;
  let modelRequests = 0;

  while (modelRequests < maxModelRequests) {
    modelRequests += 1;
    const isFinalAllowedTurn = modelRequests === maxModelRequests;
    const offerTools = declarations.length > 0 && !isFinalAllowedTurn;

    let response: GenerateContentResponse | undefined;
    const maxAttempts = toolExecutions === 0 ? 2 : 1;
    let lastModelError: unknown;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        response = await callModel({
          model,
          contents,
          config: {
            systemInstruction,
            ...(offerTools ? { tools: [{ functionDeclarations: declarations }] } : {}),
            temperature,
            maxOutputTokens,
            abortSignal: AbortSignal.timeout(timeoutMs),
          },
        });
        break;
      } catch (error) {
        lastModelError = error;
      }
    }
    if (!response) {
      const isTimeout =
        lastModelError instanceof Error &&
        (lastModelError.name === "TimeoutError" || lastModelError.name === "AbortError");
      throw new Error(isTimeout ? "Model request timed out." : "Model request failed.");
    }

    const functionCalls = offerTools ? (response.functionCalls ?? []) : [];
    if (functionCalls.length === 0) {
      const text = response.text?.trim();
      if (!text) {
        throw new Error("Gemini returned an empty response.");
      }
      return {
        text,
        toolCalls,
        toolExecutions,
        modelRequests,
      };
    }

    const modelContent = response.candidates?.[0]?.content;
    if (modelContent) {
      contents.push(modelContent);
    } else {
      contents.push({
        role: "model",
        parts: functionCalls.map((fc) => ({ functionCall: fc })),
      });
    }

    const responseParts = [];
    for (const fc of functionCalls) {
      const toolName = fc.name?.trim() || "";
      const rawArgs = isPlainRecord(fc.args) ? fc.args : {};
      const registered = Object.prototype.hasOwnProperty.call(tools, toolName)
        ? tools[toolName]
        : undefined;

      if (!registered) {
        toolCalls.push({
          name: toolName || "unknown",
          arguments: rawArgs,
          status: "REJECTED",
          error: "Unknown tool.",
        });
        responseParts.push({
          functionResponse: {
            ...(fc.id ? { id: fc.id } : {}),
            name: toolName || "unknown",
            response: { error: "Unknown tool." },
          },
        });
        continue;
      }

      if (toolExecutions >= maxToolExecutions) {
        toolCalls.push({
          name: toolName,
          arguments: rawArgs,
          status: "REJECTED",
          error: `Tool execution limit (${maxToolExecutions}) reached.`,
        });
        responseParts.push({
          functionResponse: {
            ...(fc.id ? { id: fc.id } : {}),
            name: toolName,
            response: { error: `Tool execution limit (${maxToolExecutions}) reached.` },
          },
        });
        continue;
      }

      const validatedArgs = registered.validateArgs(rawArgs);
      if (!validatedArgs) {
        toolCalls.push({
          name: toolName,
          arguments: rawArgs,
          status: "REJECTED",
          error: "Invalid tool arguments.",
        });
        responseParts.push({
          functionResponse: {
            ...(fc.id ? { id: fc.id } : {}),
            name: toolName,
            response: { error: "Invalid tool arguments." },
          },
        });
        continue;
      }

      toolExecutions += 1;
      try {
        const result = await registered.execute(validatedArgs, context);
        toolCalls.push({
          name: toolName,
          arguments: rawArgs,
          status: "COMPLETED",
          result,
        });
        responseParts.push({
          functionResponse: {
            ...(fc.id ? { id: fc.id } : {}),
            name: toolName,
            response: { output: result },
          },
        });
      } catch (error) {
        const safeMessage =
          error instanceof Error &&
          !/(api[_-]?key|secret|password|prisma|sql|postgres|database_url)/i.test(
            error.message,
          )
            ? error.message
            : "Tool execution failed.";
        toolCalls.push({
          name: toolName,
          arguments: rawArgs,
          status: "FAILED",
          error: safeMessage,
        });
        responseParts.push({
          functionResponse: {
            ...(fc.id ? { id: fc.id } : {}),
            name: toolName,
            response: { error: safeMessage },
          },
        });
      }
    }

    contents.push({ role: "user", parts: responseParts });
  }

  throw new Error(`Exceeded maximum model turns (${maxModelRequests}) without a final answer.`);
}
