import { useEffect, useState } from "react";
import type { ChatPeer, TeamMessage } from "@/types";

type Inbox = { peers: ChatPeer[]; messages: TeamMessage[]; notifications: TeamMessage[] };

export function useChatInbox(username: string | undefined, enabled: boolean) {
  const [result, setResult] = useState<{ username: string; inbox?: Inbox; error?: string }>();
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!username || !enabled) return;
    const account = username;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      try {
        const response = await fetch("/api/chat", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const inbox: Inbox = await response.json();
        if (!controller.signal.aborted) setResult({ username: account, inbox });
      } catch {
        if (!controller.signal.aborted) {
          setResult((previous) => ({
            username: account,
            inbox: previous?.username === account ? previous?.inbox : undefined,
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
  }, [enabled, username, version]);

  return {
    ...(result?.username === username ? result : undefined),
    reload: () => setVersion((current) => current + 1),
  };
}
