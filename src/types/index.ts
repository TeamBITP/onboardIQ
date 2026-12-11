export type Task = {
  requestNumber: number;
  id: string;
  title: string;
  description: string;
  category: string;
  location: string;
  status: string;
  createdAt: string;
  requester?: {
    name: string;
    department: string | null;
    jobTitle: string | null;
    location: string | null;
  };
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
  id?: string;
  createdAt?: string;
  role: "assistant" | "user";
  text: string;
  sources?: KnowledgeItem[];
  workflow?: OrchestrationResult;
};

export type AssistantMessagesResponse = {
  messages: ChatMessage[];
  hasMore: boolean;
  nextCursor?: string;
  pendingPrompt?: string;
};

export type TeamMessage = {
  id: string;
  senderUsername: string;
  senderName: string;
  senderRole: "user" | "manager" | "agent";
  recipientUsername: string | null;
  requestId: string | null;
  decisionRequestId?: string | null;
  text: string;
  createdAt: string;
};

export type ChatPeer = { username: string; name: string };

export type TrackedEmployee = ChatPeer & {
  profile: { joinedOn: string; jobTitle: string; department: string; location: string } | null;
  completedSteps: string[];
  requests: Task[];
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

export type ToolCallSummary = {
  name: string;
  arguments: Record<string, unknown>;
  status: "COMPLETED" | "FAILED" | "REJECTED";
  result?: Record<string, unknown>;
  error?: string;
};

export type AgentExecution = {
  agent: string;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "WAITING_FOR_APPROVAL" | "FAILED" | "SKIPPED";
  output: string;
  error?: string;
  data?: Record<string, unknown>;
  toolCalls?: ToolCallSummary[];
};

export type OrchestrationResult = {
  needsRequestDescription?: boolean;
  requestConfirmation?: string;
  workflowId: string;
  userMessage: string;
  intent: string;
  agents: string[];
  requiresApproval: boolean;
  summary: string;
  steps: AgentStep[];
  status: string;
  executions: AgentExecution[];
  sources?: KnowledgeItem[];
  errors?: { agent: string; message: string }[];
};

export type RequestFilter = "all" | "pending";

export type RequestPage = {
  tasks: Task[];
  page: number;
  pageCount: number;
  totalCount: number;
  pendingCount: number;
};

export type WorkflowProgress =
  | { type: "routing" }
  | { type: "plan"; steps: AgentStep[] }
  | { type: "agent"; agent: string; status: AgentExecution["status"] }
  | { type: "summarizing" };

export type WorkflowStreamEvent =
  | WorkflowProgress
  | { type: "result"; result: OrchestrationResult }
  | { type: "error"; error: string };

export type Section =
  | "Overview"
  | "Onboarding"
  | "AI assistant"
  | "My requests"
  | "Approvals"
  | "Employee tracking"
  | "Notice board"
  | "Chat";
