"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cancelAssistantPrompt, fetchAssistantMessages, sendOrchestratePrompt } from "@/features/dashboard/api";
import { INITIAL_ASSISTANT_MESSAGE } from "@/lib/constants";
import type { ChatMessage, WorkflowProgress } from "@/types";

export interface UseAssistantChatOptions {
  username?: string;
  onTaskCreated?: () => Promise<void> | void;
}

function messageKey(message: ChatMessage) {
  return message.id ?? `${message.role}:${message.createdAt ?? ""}:${message.text}`;
}

function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]) {
  const merged = new Map<string, ChatMessage>();
  [...current, ...incoming].forEach((message) => merged.set(messageKey(message), message));
  return [...merged.values()].sort((left, right) => {
    if (!left.createdAt || !right.createdAt) return 0;
    return left.createdAt.localeCompare(right.createdAt);
  });
}

export function useAssistantChat({ username, onTaskCreated }: UseAssistantChatOptions = {}) {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_ASSISTANT_MESSAGE]);
  const [query, setQuery] = useState("");
  const [progress, setProgress] = useState<WorkflowProgress[]>([]);
  const [sending, setSending] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string>();
  const [pendingPrompt, setPendingPrompt] = useState<string>();
  const activeConversation = useRef(0);
  const inFlight = useRef(false);
  const olderInFlight = useRef(false);

  useEffect(() => {
    const conversation = ++activeConversation.current;
    inFlight.current = false;
    olderInFlight.current = false;
    setMessages([INITIAL_ASSISTANT_MESSAGE]);
    setQuery("");
    setProgress([]);
    setSending(false);
    setLoadingInitial(true);
    setLoadingOlder(false);
    setHasMore(false);
    setNextCursor(undefined);
    setPendingPrompt(undefined);
    if (!username) {
      setLoadingInitial(false);
      return;
    }
    const controller = new AbortController();
    void fetchAssistantMessages(undefined, controller.signal)
      .then((data) => {
        if (activeConversation.current !== conversation) return;
        setMessages(data.messages.length ? data.messages : [INITIAL_ASSISTANT_MESSAGE]);
        setHasMore(data.hasMore);
        setNextCursor(data.nextCursor);
        setPendingPrompt(data.pendingPrompt);
      })
      .catch(() => {
        if (activeConversation.current === conversation && !controller.signal.aborted) setMessages([INITIAL_ASSISTANT_MESSAGE]);
      })
      .finally(() => {
        if (activeConversation.current === conversation) setLoadingInitial(false);
      });
    return () => controller.abort();
  }, [username]);

  const loadOlderMessages = useCallback(async () => {
    if (!username || !nextCursor || !hasMore || olderInFlight.current) return;
    olderInFlight.current = true;
    setLoadingOlder(true);
    const conversation = activeConversation.current;
    try {
      const data = await fetchAssistantMessages(nextCursor);
      if (activeConversation.current !== conversation) return;
      setMessages((current) => mergeMessages(current, data.messages));
      setHasMore(data.hasMore);
      setNextCursor(data.nextCursor);
      if (data.pendingPrompt !== undefined) setPendingPrompt(data.pendingPrompt);
    } finally {
      olderInFlight.current = false;
      if (activeConversation.current === conversation) setLoadingOlder(false);
    }
  }, [hasMore, nextCursor, username]);

  const sendMessage = useCallback(async (text = query) => {
    const clean = text.trim();
    if (!clean || inFlight.current) return;
    const conversation = activeConversation.current;
    const clientMessageId = crypto.randomUUID();
    setMessages((current) => [...current, { id: clientMessageId, role: "user", text: clean, createdAt: new Date().toISOString() }]);
    setQuery("");
    setProgress([]);
    if (pendingPrompt && /^(?:cancel|never mind|nevermind)[.!]?$/i.test(clean)) {
      setPendingPrompt(undefined);
      void cancelAssistantPrompt(clientMessageId).then((data) => {
        if (activeConversation.current === conversation) setMessages((current) => [...current, { role: "assistant", text: data.summary }]);
      }).catch((error) => {
        if (activeConversation.current === conversation) setMessages((current) => [...current, { role: "assistant", text: error instanceof Error ? error.message : "Could not cancel the request." }]);
      });
      return;
    }
    inFlight.current = true;
    setSending(true);
    try {
      const data = await sendOrchestratePrompt(pendingPrompt ?? clean, (event) => {
        if (activeConversation.current === conversation) setProgress((current) => [...current, event]);
      }, pendingPrompt ? clean : undefined, clientMessageId);
      if (activeConversation.current !== conversation) return;
      setPendingPrompt(data.needsRequestDescription ? pendingPrompt ?? clean : undefined);
      if (data.needsRequestDescription) setProgress([]);
      setMessages((current) => [...current, { role: "assistant", text: data.summary, sources: data.sources, workflow: data.needsRequestDescription ? undefined : data }]);
      const createdTask = data.executions.some((execution) => execution.agent === "TASK" && (execution.status === "WAITING_FOR_APPROVAL" || execution.status === "COMPLETED"));
      if (createdTask && onTaskCreated) void Promise.resolve().then(onTaskCreated).catch(() => {});
    } catch (error) {
      if (activeConversation.current === conversation) setMessages((current) => [...current, { role: "assistant", text: error instanceof Error ? error.message : "Search failed." }]);
    } finally {
      if (activeConversation.current === conversation) {
        inFlight.current = false;
        setSending(false);
      }
    }
  }, [onTaskCreated, pendingPrompt, query]);

  return { messages, awaitingDescription: Boolean(pendingPrompt), query, sending, progress, loadingInitial, loadingOlder, hasMore, setQuery, loadOlderMessages, sendMessage };
}
