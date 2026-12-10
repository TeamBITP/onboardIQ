import { BookOpen, ClipboardList, ListChecks, FileCheck2, LayoutDashboard, MessageCircle, MessagesSquare, Users } from "lucide-react";
import type { ChatMessage, Section } from "@/types";

export const NAV_ITEMS: { label: Section; icon: typeof LayoutDashboard }[] = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Onboarding", icon: ListChecks },
  { label: "AI assistant", icon: MessageCircle },
  { label: "My requests", icon: ClipboardList },
  { label: "Notice board", icon: BookOpen },
  { label: "Approvals", icon: FileCheck2 },
  { label: "Employee tracking", icon: Users },
  { label: "Chat", icon: MessagesSquare },
];

export const EXAMPLE_PROMPTS = [
  "How do I register for cab service?",
  "What do I need for application access?",
  "What should I finish before joining my project?",
];

export const INITIAL_ASSISTANT_MESSAGE: ChatMessage = {
  role: "assistant",
  text: "Hi! I can help you find onboarding guidance for the Bengaluru demo office or submit a request. I only use records in this local prototype; I won't guess when an answer isn't available.",
};

export const REQUEST_CATEGORIES = ["Facilities", "IT & Access", "Learning", "Other"] as const;

export const DEMO_LOCATION = "Bengaluru · Kodathi (demo)";
