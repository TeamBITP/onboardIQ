import { BookOpen, ClipboardList, ListChecks, FileCheck2, LayoutDashboard, MessagesSquare, Sparkles, Users } from "lucide-react";
import type { ChatMessage, Section } from "@/types";

export const NAV_ITEMS: { label: Section; icon: typeof LayoutDashboard }[] = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Onboarding", icon: ListChecks },
  { label: "AI assistant", icon: Sparkles },
  { label: "My requests", icon: ClipboardList },
  { label: "Notice board", icon: BookOpen },
  { label: "Approvals", icon: FileCheck2 },
  { label: "Employee tracking", icon: Users },
  { label: "Chat", icon: MessagesSquare },
];

export const EXAMPLE_PROMPTS = [
  "How do I raise a laptop request?",
  "Can you please raise a request for a new ID card?",
  "Raise another onboarding request",
];

export const INITIAL_ASSISTANT_MESSAGE: ChatMessage = {
  role: "assistant",
  text: "I can help you find **onboarding guidance** for the Bengaluru office or **create a support request**. Ask a question or start with one of the suggestions below.",
};

export const REQUEST_CATEGORIES = ["Facilities", "IT & Access", "Learning", "Other"] as const;

export const DEMO_LOCATION = "Bengaluru · Kodathi (demo)";
