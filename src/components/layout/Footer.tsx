import { ShieldCheck } from "lucide-react";

/** Shared footer disclaimer for the local prototype. */
export function Footer() {
  return (
    <footer className="flex items-center justify-center gap-1.5 px-4 py-3 text-xs text-muted-foreground">
      <ShieldCheck size={14} aria-hidden="true" />
      <span>Prototype workspace for onboarding and request tracking.</span>
    </footer>
  );
}
