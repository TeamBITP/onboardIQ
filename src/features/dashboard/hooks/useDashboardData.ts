"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchDashboardData,
  submitTaskRequest,
  UnauthorizedError,
  updateTaskStatus,
  type CreateRequestPayload,
} from "@/features/dashboard/api";
import type { Activity, KnowledgeItem, SessionUser, Task } from "@/types";

export interface UseDashboardDataOptions {
  user: SessionUser | null;
  linkedRequestId?: string;
  onUnauthorized: (message: string) => void;
  onNotice: (message: string) => void;
}

/**
 * Loads and mutates onboarding tasks, knowledge records, and activity logs.
 */
export function useDashboardData({
  user,
  linkedRequestId,
  onUnauthorized,
  onNotice,
}: UseDashboardDataOptions) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [knowledge, setKnowledge] = useState<KnowledgeItem[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (requestId?: string) => {
    setLoading(true);
    try {
      const data = await fetchDashboardData(requestId);
      setTasks(data.tasks);
      setKnowledge(data.knowledge);
      setActivity(data.activity);
      onNotice("");
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        onUnauthorized(error.message);
        return;
      }
      onNotice(error instanceof Error ? error.message : "Could not load local onboarding data.");
    } finally {
      setLoading(false);
    }
  }, [onNotice, onUnauthorized]);

  useEffect(() => {
    if (user) {
      void refresh(linkedRequestId);
    }
  }, [linkedRequestId, refresh, user]);

  const createRequest = useCallback(
    async (payload: CreateRequestPayload) => {
      const data = await submitTaskRequest(payload);
      await refresh();
      onNotice(
        data.emailNotification?.sent
          ? "Request saved and emailed to the manager for approval."
          : (data.emailNotification?.error ??
              "Request saved locally, but the manager email was not sent."),
      );
    },
    [onNotice, refresh],
  );

  const updateTask = useCallback(
    async (task: Task, status: string) => {
      await updateTaskStatus(task.id, status);
      setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status } : item));
      onNotice(status === "APPROVED" ? "Request approved." : status === "REJECTED" ? "Request declined." : "Request marked complete.");
    },
    [onNotice],
  );

  const pendingTasks = useMemo(
    () => tasks.filter((task) => task.status === "PENDING_APPROVAL"),
    [tasks],
  );
  const openTasks = useMemo(
    () => tasks.filter((task) => !["COMPLETED", "REJECTED"].includes(task.status)),
    [tasks],
  );

  return {
    tasks,
    knowledge,
    activity,
    loading,
    pendingTasks,
    openTasks,
    refresh,
    createRequest,
    updateTask,
  };
}
