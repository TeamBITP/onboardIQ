"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchDashboardData,
  fetchRequestPage,
  submitTaskRequest,
  UnauthorizedError,
  updateTaskStatus,
  type CreateRequestPayload,
} from "@/features/dashboard/api";
import type { Activity, KnowledgeItem, RequestPage, SessionUser, Task } from "@/types";

export interface UseDashboardDataOptions {
  user: SessionUser | null;
  requestPageUrl?: string;
  onUnauthorized: (message: string) => void;
  onNotice: (message: string) => void;
}

/**
 * Loads and mutates onboarding tasks, knowledge records, and activity logs.
 */
export function useDashboardData({
  user,
  requestPageUrl,
  onUnauthorized,
  onNotice,
}: UseDashboardDataOptions) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [knowledge, setKnowledge] = useState<KnowledgeItem[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageResult, setPageResult] = useState<{ url: string; username: string; data?: RequestPage }>();
  const activeLoad = useRef<AbortController>(null);
  const activeView = useRef<{ username: string; refresh: () => Promise<void> }>(null);

  const username = user?.username;

  const refresh = useCallback(async () => {
    if (!username) return;
    activeLoad.current?.abort();
    const controller = new AbortController();
    activeLoad.current = controller;
    const { signal } = controller;
    setLoading(true);
    try {
      if (requestPageUrl) {
        const data = await fetchRequestPage(requestPageUrl, signal);
        if (signal.aborted) return;
        setPageResult({ url: requestPageUrl, username, data });
      } else {
        const data = await fetchDashboardData(signal);
        if (signal.aborted) return;
        setTasks(data.tasks);
        setKnowledge(data.knowledge);
        setActivity(data.activity);
      }
      onNotice("");
    } catch (error) {
      if (signal.aborted) return;
      if (requestPageUrl) setPageResult({ url: requestPageUrl, username });
      if (error instanceof UnauthorizedError) {
        onUnauthorized(error.message);
        return;
      }
      onNotice(error instanceof Error ? error.message : "Could not load local onboarding data.");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [onNotice, onUnauthorized, requestPageUrl, username]);

  useEffect(() => {
    if (!username) return;
    activeView.current = { username, refresh };
    void refresh();
    return () => {
      activeView.current = null;
      activeLoad.current?.abort();
    };
  }, [refresh, username]);

  const createRequest = useCallback(
    async (payload: CreateRequestPayload) => {
      const data = await submitTaskRequest(payload);
      const view = activeView.current;
      if (!view || view.username !== username) return;
      await view.refresh();
      if (activeView.current !== view) return;
      onNotice(
        data.emailNotification?.sent
          ? "Request saved and emailed to the manager for approval."
          : (data.emailNotification?.error ??
              "Request saved locally, but the manager email was not sent."),
      );
    },
    [onNotice, username],
  );

  const updateTask = useCallback(
    async (task: Task, status: string) => {
      await updateTaskStatus(task.id, status);
      const view = activeView.current;
      if (!view || view.username !== username) return;
      await view.refresh();
      if (activeView.current !== view) return;
      onNotice(status === "APPROVED" ? "Request approved." : status === "REJECTED" ? "Request declined." : "Request marked complete.");
    },
    [onNotice, username],
  );

  const pendingCount = pageResult?.username === username && requestPageUrl
    ? pageResult?.data?.pendingCount
    : undefined;
  const openTasks = useMemo(
    () => tasks.filter((task) => !["COMPLETED", "REJECTED"].includes(task.status)),
    [tasks],
  );

  const matchesPage = pageResult?.url === requestPageUrl && pageResult?.username === username;
  const requestPage = matchesPage ? pageResult?.data : undefined;

  return {
    requestPage,
    tasks,
    knowledge,
    activity,
    loading: loading || Boolean(requestPageUrl && !matchesPage),
    pendingCount: pendingCount ?? tasks.filter((task) => task.status === "PENDING_APPROVAL").length,
    openTasks,
    refresh,
    createRequest,
    updateTask,
  };
}
