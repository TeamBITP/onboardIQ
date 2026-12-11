import { useEffect, useState } from "react";
import type { ChatPeer, TeamMessage } from "@/types";

type Inbox = { peers: ChatPeer[]; messages: TeamMessage[]; notifications: TeamMessage[] };

export function useChatInbox(userId: string | undefined, enabled: boolean) {
  const [result, setResult] = useState<{ userId: string; inbox?: Inbox; error?: string }>();
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!userId || !enabled) return;
    const account = userId;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      try {
        const response = await fetch("/api/chat", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const inbox: Inbox = await response.json();
        if (!controller.signal.aborted) setResult({ userId: account, inbox });
      } catch {
        if (!controller.signal.aborted) {
          setResult((previous) => ({
            userId: account,
            inbox: previous?.userId === account ? previous?.inbox : undefined,
            error: "Could not load chat. Retrying shortly.",
          }));
        }
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(poll, 5000);
      }
    }

    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [enabled, userId, version]);

  return {
    ...(result?.userId === userId ? result : undefined),
    reload: () => setVersion((current) => current + 1),
  };
}
