import { Type, type FunctionDeclaration } from "@google/genai";
import { normalizeResourceName } from "@/server/ai/agents/task.agent";
import {
  formatContactLine,
  getContactByKey,
  loadManagerContactsWithStatus,
  type ContactKey,
  type OnboardingContact,
} from "@/server/ai/contacts";
import { hasActionRequestIntent, isOnboardingTopic } from "@/server/ai/orchestrator/routing";
import type {
  AgentContext,
  KnowledgeRecord,
  WorkflowCreatedTask,
} from "@/server/ai/schemas/agent.schema";
import { searchKnowledgeBase } from "@/server/ai/tools/knowledge-search";
import { createOnboardingTask } from "@/server/ai/tools/task-manager";

export type ToolName = "search_knowledge" | "get_contact" | "create_request";

export interface SearchKnowledgeArgs {
  query: string;
  category?: "Facilities" | "IT & Access" | "Learning" | "Contacts";
}

export interface SearchKnowledgeToolResult {
  records: KnowledgeRecord[];
  count: number;
}

export interface GetContactArgs {
  role: ContactKey;
}

export interface GetContactToolResult {
  role: ContactKey;
  found: boolean;
  contacts: OnboardingContact[];
  message?: string;
}

export interface CreateRequestArgs {
  resource: string;
  category: "Facilities" | "IT & Access" | "Learning" | "Other";
  reason?: string;
}

export interface CreateRequestToolResult {
  created: boolean;
  duplicatePrevented: boolean;
  task: WorkflowCreatedTask;
}

export type ToolValidator<TArgs> = (raw: Record<string, unknown>) => TArgs | null;

export interface RegisteredTool<TArgs = unknown, TResult extends Record<string, unknown> = Record<string, unknown>> {
  declaration: FunctionDeclaration;
  validateArgs: ToolValidator<TArgs>;
  execute: (args: TArgs, context: AgentContext) => Promise<TResult>;
}

const VALID_KB_CATEGORIES = new Set(["Facilities", "IT & Access", "Learning", "Contacts"]);
const VALID_TASK_CATEGORIES = new Set(["Facilities", "IT & Access", "Learning", "Other"]);
const VALID_CONTACT_ROLES = new Set<ContactKey>(["buddy", "manager", "it", "hr"]);

export function validateSearchKnowledgeArgs(raw: Record<string, unknown>): SearchKnowledgeArgs | null {
  if (typeof raw.query !== "string" || !raw.query.trim()) return null;
  const query = raw.query.trim().slice(0, 300);

  if (raw.category !== undefined) {
    if (typeof raw.category !== "string" || !VALID_KB_CATEGORIES.has(raw.category.trim())) {
      return null;
    }
    return {
      query,
      category: raw.category.trim() as SearchKnowledgeArgs["category"],
    };
  }

  return { query };
}

export function validateGetContactArgs(raw: Record<string, unknown>): GetContactArgs | null {
  if (typeof raw.role !== "string") return null;
  const normalized = raw.role.trim().toLowerCase() as ContactKey;
  if (!VALID_CONTACT_ROLES.has(normalized)) return null;
  return { role: normalized };
}

export function validateCreateRequestArgs(raw: Record<string, unknown>): CreateRequestArgs | null {
  if (typeof raw.resource !== "string" || !raw.resource.trim()) return null;
  if (typeof raw.category !== "string" || !VALID_TASK_CATEGORIES.has(raw.category.trim())) {
    return null;
  }
  const resource = raw.resource.trim().slice(0, 100);
  const category = raw.category.trim() as CreateRequestArgs["category"];
  if (raw.reason !== undefined && typeof raw.reason !== "string") return null;

  return {
    resource,
    category,
    ...(typeof raw.reason === "string" && raw.reason.trim()
      ? { reason: raw.reason.trim().slice(0, 300) }
      : {}),
  };
}

export interface AgentToolDependencies {
  searchKnowledgeBase?: typeof searchKnowledgeBase;
  loadManagerContactsWithStatus?: typeof loadManagerContactsWithStatus;
  createOnboardingTask?: typeof createOnboardingTask;
}

function buildToolTaskTitle(resource: string, category: CreateRequestArgs["category"]): string {
  const base = normalizeResourceName(resource);
  const formatted = base.charAt(0).toUpperCase() + base.slice(1);
  if (category === "IT & Access" && !/^laptop$/i.test(base)) {
    return `${formatted} access request`.slice(0, 120);
  }
  return `${formatted} request`.slice(0, 120);
}

/**
 * Builds the registered Gemini tool declarations and server-side executors.
 */
export function createAgentTools(deps: AgentToolDependencies = {}): Record<ToolName, RegisteredTool<any, any>> {
  const searchFn = deps.searchKnowledgeBase ?? searchKnowledgeBase;
  const loadManagersFn = deps.loadManagerContactsWithStatus ?? loadManagerContactsWithStatus;
  const createTaskFn = deps.createOnboardingTask ?? createOnboardingTask;

  return {
    search_knowledge: {
      declaration: {
        name: "search_knowledge",
        description: "Search the local onboarding knowledge base for grounded policy, laptop, learning, or facilities records.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            query: {
              type: Type.STRING,
              description: "Search keywords describing the onboarding topic.",
            },
            category: {
              type: Type.STRING,
              description: "Optional category filter: Facilities, IT & Access, Learning, or Contacts.",
              enum: ["Facilities", "IT & Access", "Learning", "Contacts"],
            },
          },
          required: ["query"],
        },
      },
      validateArgs: validateSearchKnowledgeArgs,
      execute: async (args: SearchKnowledgeArgs): Promise<Record<string, unknown>> => {
        const records = await searchFn({
          query: args.query,
          strictCategory: args.category,
          limit: 3,
        });
        const result: SearchKnowledgeToolResult = {
          records,
          count: records.length,
        };
        return result as unknown as Record<string, unknown>;
      },
    },

    get_contact: {
      declaration: {
        name: "get_contact",
        description: "Look up onboarding contact details for buddy, manager, it, or hr.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            role: {
              type: Type.STRING,
              description: "Contact role: buddy, manager, it, or hr.",
              enum: ["buddy", "manager", "it", "hr"],
            },
          },
          required: ["role"],
        },
      },
      validateArgs: validateGetContactArgs,
      execute: async (args: GetContactArgs): Promise<Record<string, unknown>> => {
        if (args.role === "manager") {
          const lookup = await loadManagersFn();
          if (!lookup.ok) {
            throw new Error(lookup.error);
          }
          const result: GetContactToolResult = {
            role: "manager",
            found: lookup.managers.length > 0,
            contacts: lookup.managers,
            ...(lookup.managers.length === 0
              ? { message: "No active manager is currently configured." }
              : {}),
          };
          return result as unknown as Record<string, unknown>;
        }

        const contact = getContactByKey(args.role);
        const result: GetContactToolResult = {
          role: args.role,
          found: true,
          contacts: [contact],
        };
        return result as unknown as Record<string, unknown>;
      },
    },

    create_request: {
      declaration: {
        name: "create_request",
        description: "Create a local PENDING_APPROVAL onboarding request when the employee explicitly asks to submit a request or raise a ticket.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            resource: {
              type: Type.STRING,
              description: "Clean resource or request topic name, e.g. 'Laptop' or 'GitHub'.",
            },
            category: {
              type: Type.STRING,
              description: "Request category.",
              enum: ["Facilities", "IT & Access", "Learning", "Other"],
            },
            reason: {
              type: Type.STRING,
              description: "Optional brief justification or context.",
            },
          },
          required: ["resource", "category"],
        },
      },
      validateArgs: validateCreateRequestArgs,
      execute: async (
        args: CreateRequestArgs,
        context: AgentContext,
      ): Promise<Record<string, unknown>> => {
        if (!isOnboardingTopic(context.userMessage) || !hasActionRequestIntent(context.userMessage)) {
          throw new Error("Request creation is only permitted for explicit onboarding action requests.");
        }

        if (context.createdTask) {
          const existingResult: CreateRequestToolResult = {
            created: false,
            duplicatePrevented: true,
            task: context.createdTask,
          };
          return existingResult as unknown as Record<string, unknown>;
        }

        const performCreate = async (): Promise<WorkflowCreatedTask> => {
          const title = buildToolTaskTitle(args.resource, args.category);
          const contactKey: Exclude<ContactKey, "manager"> =
            args.category === "IT & Access"
              ? "it"
              : args.category === "Learning"
                ? "hr"
                : "buddy";
          const contactLine = formatContactLine(getContactByKey(contactKey)).replace(
            /^- /,
            "",
          );

          const descriptionLines = [
            `Requested: ${args.resource}`,
            `Requested by: ${context.user.username}`,
            `Contact: ${contactLine} (demo)`,
            "Status: Pending manager approval",
            ...(args.reason ? [`Details: ${args.reason}`] : []),
          ];

          const task = await createTaskFn({
            title,
            description: descriptionLines.join("\n"),
            category: args.category,
            workflowId: context.workflowId,
            username: context.user.username,
          });

          return {
            taskId: task.id,
            title: task.title,
            category: task.category,
            status: task.status,
            createdBy: context.user.username,
          };
        };

        if (context.runOnceCreateTask) {
          const { task, created } = await context.runOnceCreateTask(performCreate);
          context.createdTask = task;
          const result: CreateRequestToolResult = {
            created,
            duplicatePrevented: !created,
            task,
          };
          return result as unknown as Record<string, unknown>;
        }

        const createdTask = await performCreate();
        context.createdTask = createdTask;
        context.onTaskCreated?.(createdTask);

        const result: CreateRequestToolResult = {
          created: true,
          duplicatePrevented: false,
          task: createdTask,
        };
        return result as unknown as Record<string, unknown>;
      },
    },
  };
}
