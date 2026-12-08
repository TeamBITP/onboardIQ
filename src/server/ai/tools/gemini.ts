import { GoogleGenAI } from "@google/genai";

export interface GeminiTextOptions {
  systemInstruction: string;
  input: string;
  temperature?: number;
  maxOutputTokens?: number;
  retries?: number;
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
      const interaction = await ai.interactions.create({
        model,
        input,
        system_instruction: systemInstruction,
        generation_config: {
          temperature,
          max_output_tokens: maxOutputTokens,
        },
        store: false,
      });

      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error("Gemini returned an empty response.");
      }
      return text;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini request failed.");
}
