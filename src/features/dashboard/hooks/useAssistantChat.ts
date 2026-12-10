"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sendOrchestratePrompt } from "@/features/dashboard/api";
import { INITIAL_ASSISTANT_MESSAGE } from "@/lib/constants";
import type { ChatMessage, WorkflowProgress } from "@/types";

export interface UseAssistantChatOptions {
  username?: string;
  onTaskCreated?: () => Promise<void> | void;
}

/**
 * Manages AI assistant chat messages, draft query, and orchestrator requests.
 */
export function useAssistantChat({ username, onTaskCreated }: UseAssistantChatOptions = {}) {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_ASSISTANT_MESSAGE]);
  const [query, setQuery] = useState("");
  const [progress, setProgress] = useState<WorkflowProgress[]>([]);
  const [sending, setSending] = useState(false);

  const [pendingPrompt, setPendingPrompt] = useState<string>();
  const activeConversation = useRef(0);
  const inFlight = useRef(false);

  useEffect(() => {
    activeConversation.current += 1;
    inFlight.current = false;
    setPendingPrompt(undefined);
    setMessages([INITIAL_ASSISTANT_MESSAGE]);
    setQuery("");
    setProgress([]);
    setSending(false);
  }, [username]);

  const sendMessage = useCallback(
    async (text = query) => {
      const clean = text.trim();
      if (!clean || inFlight.current) return;

      const conversation = activeConversation.current;

      setMessages((current) => [...current, { role: "user", text: clean }]);
      setQuery("");
      setProgress([]);
      if (pendingPrompt && /^(?:cancel|never mind|nevermind)[.!]?$/i.test(clean)) {
        setPendingPrompt(undefined);
        setMessages((current) => [...current, { role: "assistant", text: "Okay. I've canceled the request." }]);
        return;
      }

      inFlight.current = true;
      setSending(true);
      try {
        const data = await sendOrchestratePrompt(
          pendingPrompt ?? clean,
          (event) => {
            if (activeConversation.current === conversation) {
              setProgress((current) => [...current, event]);
            }
          },
          pendingPrompt ? clean : undefined,
        );
        if (activeConversation.current !== conversation) return;

        setPendingPrompt(data.needsRequestDescription ? pendingPrompt ?? clean : undefined);
        if (data.needsRequestDescription) setProgress([]);

        setMessages((current) => [
          ...current,
          {
            role: "assistant",
            text: data.summary,
            sources: data.sources,
            workflow: data.needsRequestDescription ? undefined : data,
          },
        ]);

        const createdTask = data.executions.some(
          (execution) =>
            execution.agent === "TASK" &&
            (execution.status === "WAITING_FOR_APPROVAL" || execution.status === "COMPLETED"),
        );
        if (createdTask && onTaskCreated) {
          void Promise.resolve().then(onTaskCreated).catch(() => {});
        }
      } catch (error) {
        if (activeConversation.current !== conversation) return;
        setMessages((current) => [
          ...current,
          {
            role: "assistant",
            text: error instanceof Error ? error.message : "Search failed.",
          },
        ]);
      } finally {
        if (activeConversation.current === conversation) {
          inFlight.current = false;
          setSending(false);
        }
      }
    },
    [onTaskCreated, pendingPrompt, query],
  );

  return {
    messages,
    awaitingDescription: Boolean(pendingPrompt),
    query,
    sending,
    progress,
    setQuery,
    sendMessage,
  };
}
