import { Suspense } from "react";
import { Home } from "@/features/dashboard/Home";

export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="auth-shell">
          <p className="auth-loading">Loading workspace…</p>
        </main>
      }
    >
      <Home />
    </Suspense>
  );
}
