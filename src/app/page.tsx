import { Suspense } from "react";
import { Home } from "@/features/dashboard/Home";

export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-background px-4 text-sm text-muted-foreground">
          <p className="auth-loading">Loading workspace…</p>
        </main>
      }
    >
      <Home />
    </Suspense>
  );
}
