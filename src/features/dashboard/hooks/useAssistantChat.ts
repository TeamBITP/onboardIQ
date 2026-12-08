"use client";

import { useCallback, useState } from "react";
import { sendOrchestratePrompt } from "@/features/dashboard/api";
import { INITIAL_ASSISTANT_MESSAGE } from "@/lib/constants";
import type { ChatMessage } from "@/types";

export interface UseAssistantChatOptions {
  onTaskCreated?: () => Promise<void> | void;
}

/**
 * Manages AI assistant chat messages, draft query, and orchestrator requests.
 */
export function useAssistantChat({ onTaskCreated }: UseAssistantChatOptions = {}) {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_ASSISTANT_MESSAGE]);
  const [query, setQuery] = useState("");
  const [sending, setSending] = useState(false);

  const sendMessage = useCallback(
    async (text = query) => {
      const clean = text.trim();
      if (!clean || sending) return;

      setMessages((current) => [...current, { role: "user", text: clean }]);
      setQuery("");
      setSending(true);
      try {
        const data = await sendOrchestratePrompt(clean);
        const waiting =
          data.status === "WAITING_FOR_APPROVAL"
            ? " Human approval is required before sensitive action can proceed."
            : "";

        setMessages((current) => [
          ...current,
          {
            role: "assistant",
            text: `${data.summary}${waiting}`,
            sources: data.sources,
            workflow: data,
          },
        ]);

        const createdTask = data.executions.some(
          (execution) =>
            execution.agent === "TASK" &&
            (execution.status === "WAITING_FOR_APPROVAL" || execution.status === "COMPLETED"),
        );
        if (createdTask && onTaskCreated) {
          await onTaskCreated();
        }
      } catch (error) {
        setMessages((current) => [
          ...current,
          {
            role: "assistant",
            text: error instanceof Error ? error.message : "Search failed.",
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [onTaskCreated, query, sending],
  );

  return {
    messages,
    query,
    sending,
    setQuery,
    sendMessage,
  };
}
