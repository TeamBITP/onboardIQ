import { ShieldCheck } from "lucide-react";

/** Shared footer disclaimer for the local prototype. */
export function Footer() {
  return (
    <footer className="footer-note">
      <ShieldCheck size={14} /> Prototype workspace for onboarding and request tracking.
    </footer>
  );
}
