export type Task = {
  id: string;
  title: string;
  description: string;
  category: string;
  location: string;
  status: string;
  createdAt: string;
};

export type KnowledgeItem = {
  id: string;
  title: string;
  category: string;
  location: string;
  body: string;
  isDemo: boolean;
};

export type Activity = {
  id: string;
  action: string;
  details: string;
  createdAt: string;
  task: { title: string; category: string } | null;
};

export type ChatMessage = {
  role: "assistant" | "user";
  text: string;
  sources?: KnowledgeItem[];
  workflow?: OrchestrationResult;
};

export type TeamMessage = {
  id: string;
  senderUsername: string;
  senderName: string;
  senderRole: "user" | "manager";
  text: string;
  createdAt: string;
};

export type SessionUser = {
  username: string;
  name: string;
  initials: string;
  role: "user" | "manager";
};

export type AgentStep = {
  agent: string;
  purpose: string;
  dependsOn: string[];
  input: string[];
  output: string[];
};

export type AgentExecution = {
  agent: string;
  status: "COMPLETED" | "WAITING_FOR_APPROVAL" | "SKIPPED";
  output: string;
  data?: Record<string, unknown>;
};

export type OrchestrationResult = {
  workflowId: string;
  userMessage: string;
  intent: string;
  agents: string[];
  requiresApproval: boolean;
  summary: string;
  steps: AgentStep[];
  status: string;
  executions: AgentExecution[];
};

export type Section =
  | "Overview"
  | "Onboarding"
  | "AI assistant"
  | "My requests"
  | "Approvals"
  | "Knowledge base"
  | "Chat";