"use client";

import { useEffect, useRef, useState } from "react";
import { REQUIRED_STEPS, type StepId } from "./checklist";

export function useOnboardingProgress(userId: string | undefined) {
  const [progress, setProgress] = useState<{ userId: string; steps: StepId[] }>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const readVersion = useRef(0);

  useEffect(() => {
    if (!userId) {
      setProgress(undefined);
      return;
    }

    const controller = new AbortController();
    const version = ++readVersion.current;
    setError("");
    void fetch("/api/onboarding", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const steps: StepId[] = await response.json();
        if (!controller.signal.aborted && version === readVersion.current) setProgress({ userId, steps });
      })
      .catch(() => {
        if (!controller.signal.aborted && version === readVersion.current) setError("Could not load your onboarding progress.");
      });

    return () => controller.abort();
  }, [userId, attempt]);

  const steps = progress?.userId === userId ? progress?.steps : undefined;
  const completed = REQUIRED_STEPS.filter(({ id }) => steps?.includes(id)).length;
  const next = REQUIRED_STEPS.find(({ id }) => !steps?.includes(id));

  async function toggle(ids: StepId[], complete: boolean) {
    if (!userId || pending) return;
    readVersion.current += 1;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ steps: ids, complete }),
      });
      if (!response.ok) throw new Error();
      const result: { completedSteps: StepId[] } = await response.json();
      setProgress({ userId, steps: result.completedSteps });
    } catch {
      setError("Could not save the checklist change. Try again.");
    } finally {
      setPending(false);
    }
  }

  return { steps, completed, next, pending, error, toggle, retry: () => setAttempt(attempt + 1) };
}

export type OnboardingProgress = ReturnType<typeof useOnboardingProgress>;
