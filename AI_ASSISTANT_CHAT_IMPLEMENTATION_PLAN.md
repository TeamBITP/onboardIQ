# AI Assistant Chat Persistence — Implementation Plan

## 1. Summary

Implement persistent AI assistant conversations for authenticated users using Prisma/PostgreSQL. The implementation will save user and assistant messages, load the latest 10 messages initially, load older messages in batches of 10 when the user scrolls upward, preserve chronological order, and keep the latest message at the bottom of the conversation.

This plan is based on the requirements in [`AI_ASSISTANT_CHAT_PERSISTENCE_PLAN.md`](./AI_ASSISTANT_CHAT_PERSISTENCE_PLAN.md) and the current implementation in:

- [`prisma/schema.prisma`](./prisma/schema.prisma)
- [`src/types/index.ts`](./src/types/index.ts)
- [`src/server/auth.ts`](./src/server/auth.ts)
- [`src/app/api/orchestrate/route.ts`](./src/app/api/orchestrate/route.ts)
- [`src/features/dashboard/hooks/useAssistantChat.ts`](./src/features/dashboard/hooks/useAssistantChat.ts)
- [`src/features/dashboard/components/Assistant.tsx`](./src/features/dashboard/components/Assistant.tsx)
- [`src/features/dashboard/api.ts`](./src/features/dashboard/api.ts)

## 2. Requirements

| ID | Requirement |
|---|---|
| REQ-001 | Persist assistant conversations and messages in the database. |
| REQ-002 | Scope conversations to the authenticated user. |
| REQ-003 | Load only the latest 10 messages on initial chat load. |
| REQ-004 | Load the previous 10 messages when the user scrolls to the top. |
| REQ-005 | Avoid skipped or duplicated messages during pagination. |
| REQ-006 | Display messages in chronological order with the latest message at the bottom. |
| REQ-007 | Preserve workflow details and knowledge sources after reload. |
| REQ-008 | Restore pending request-description workflows after refresh. |
| REQ-009 | Prevent unauthorized access and duplicate writes. |
| REQ-010 | Preserve existing assistant, team chat, and onboarding behavior. |

## 3. Technical decisions

### 3.1 Persistence model

Use two models:

1. `AssistantConversation` — owns a user’s assistant thread and workflow state.
2. `AssistantMessage` — stores each user or assistant message.

Use one active conversation per user for the first implementation. Keep a separate conversation model so multiple conversations can be added later.

### 3.2 Message payload

Store these fields on `AssistantMessage`:

- `id`
- `conversationId`
- `role`
- `text`
- `workflow` JSON, nullable
- `sources` JSON, nullable
- `createdAt`
- `clientMessageId`, nullable and unique per conversation when present

The `workflow` and `sources` fields preserve the data currently rendered by [`Assistant.tsx`](./src/features/dashboard/components/Assistant.tsx).

### 3.3 Pagination

Use cursor pagination with a compound ordering of `createdAt DESC, id DESC`.

- Initial request: newest 10 messages.
- Subsequent request: 10 messages older than the current oldest message.
- Return results to the client in ascending chronological order.
- Use both timestamp and ID in the cursor to handle equal timestamps safely.

### 3.4 Server authority

The server must derive the user and conversation from [`getSession`](./src/server/auth.ts), never from a browser-provided username or conversation owner.

## 4. Implementation phases

## Phase 1 — Baseline and schema preparation

### Plan 1.1 — Confirm baseline behavior [REQ-010]

Record the current working tree state and verify the existing application behavior before changing the chat feature.

Tasks:

- [ ] T001 [Plan:1.1] Inspect the current working tree and confirm unrelated changes are preserved.
- [ ] T002 [Plan:1.1] Run the existing TypeScript/build validation available through [`package.json`](./package.json).
- [ ] T003 [Plan:1.1] Manually confirm that sending a prompt, receiving workflow progress, creating a request, and using team chat currently work.

Gate: baseline behavior is known and no unrelated changes are overwritten.

### Plan 1.2 — Add Prisma persistence models [REQ-001] [REQ-002] [REQ-007] [REQ-008]

Modify [`prisma/schema.prisma`](./prisma/schema.prisma).

Tasks:

- [ ] T004 [Plan:1.2] Add `AssistantConversation` with ID, user ownership, timestamps, pending workflow state, and a relation to messages.
- [ ] T005 [Plan:1.2] Add `AssistantMessage` with role, text, JSON workflow/source payloads, timestamp, and optional idempotency key.
- [ ] T006 [Plan:1.2] Add indexes for conversation ordering and cursor pagination.
- [ ] T007 [Plan:1.2] Add the user/conversation uniqueness rule required for one active conversation per user.
- [ ] T008 [Plan:1.2] Create the Prisma migration with a descriptive name such as `add_assistant_chat_persistence`.
- [ ] T009 [Plan:1.2] Regenerate the Prisma client and verify the generated types expose the new models.

Gate: the migration applies cleanly and the schema supports ownership, ordering, JSON payloads, and cursor queries.

## Phase 2 — Server data-access layer

### Plan 2.1 — Implement conversation helpers [REQ-001] [REQ-002] [REQ-008]

Create a focused server helper, for example `src/server/assistant-chat.ts`.

Tasks:

- [ ] T010 [Plan:2.1] Implement `getOrCreateAssistantConversation` using the authenticated session user.
- [ ] T011 [Plan:2.1] Implement a mapper from Prisma messages to the client `ChatMessage` shape.
- [ ] T012 [Plan:2.1] Implement cursor encoding and decoding using `createdAt` plus `id`.
- [ ] T013 [Plan:2.1] Implement `loadAssistantMessages` with a fixed maximum page size of 10.
- [ ] T014 [Plan:2.1] Implement `saveAssistantMessage` with conversation ownership enforced server-side.
- [ ] T015 [Plan:2.1] Implement idempotent lookup by `clientMessageId` before creating a new user message.
- [ ] T016 [Plan:2.1] Implement conversation state updates for `pendingPrompt`.

Gate: data-access functions cannot read or write another user’s conversation and always return deterministic message order.

### Plan 2.2 — Add message-loading API [REQ-002] [REQ-003] [REQ-004] [REQ-005]

Create `src/app/api/assistant/messages/route.ts`.

Tasks:

- [ ] T017 [Plan:2.2] Add session authentication and return `401` for unauthenticated requests.
- [ ] T018 [Plan:2.2] Parse `limit` and cap it at 10 regardless of the client value.
- [ ] T019 [Plan:2.2] Parse and validate the `before` cursor.
- [ ] T020 [Plan:2.2] Return messages in chronological order plus `hasMore` and `nextCursor`.
- [ ] T021 [Plan:2.2] Return a consistent empty conversation response without failing when no messages exist.

Expected response:

```ts
{
  messages: ChatMessage[];
  hasMore: boolean;
  nextCursor?: string;
}
```

Gate: API tests or manual requests prove initial and cursor requests return exactly the correct slice of the authenticated user’s history.

## Phase 3 — Persist orchestration messages

### Plan 3.1 — Persist user messages in `/api/orchestrate` [REQ-001] [REQ-002] [REQ-009]

Modify [`src/app/api/orchestrate/route.ts`](./src/app/api/orchestrate/route.ts).

Tasks:

- [ ] T022 [Plan:3.1] Accept an optional client-generated message/request ID for idempotency.
- [ ] T023 [Plan:3.1] Resolve the conversation after session validation.
- [ ] T024 [Plan:3.1] Save the user prompt before starting orchestration.
- [ ] T025 [Plan:3.1] Return the existing persisted message when the same idempotency key is retried.
- [ ] T026 [Plan:3.1] Keep request validation and existing authorization behavior unchanged.

### Plan 3.2 — Persist assistant responses and failures [REQ-001] [REQ-007] [REQ-008] [REQ-010]

Modify [`src/app/api/orchestrate/route.ts`](./src/app/api/orchestrate/route.ts) and reuse the server helper from Plan 2.1.

Tasks:

- [ ] T027 [Plan:3.2] Save the successful assistant summary, workflow result, and sources after orchestration completes.
- [ ] T028 [Plan:3.2] Save assistant cancellation responses.
- [ ] T029 [Plan:3.2] Save user-visible assistant error messages when orchestration fails.
- [ ] T030 [Plan:3.2] Persist or clear `pendingPrompt` based on `needsRequestDescription`.
- [ ] T031 [Plan:3.2] Ensure NDJSON progress streaming still emits the same progress and result events.
- [ ] T032 [Plan:3.2] Ensure a disconnected client cannot cause duplicate assistant messages when the request is retried.

Gate: each visible user/assistant message has one database record and workflow/source details survive a page reload.

## Phase 4 — Client types and API client

### Plan 4.1 — Extend shared types [REQ-003] [REQ-004] [REQ-006] [REQ-007]

Modify [`src/types/index.ts`](./src/types/index.ts).

Tasks:

- [ ] T033 [Plan:4.1] Add `id` and `createdAt` to `ChatMessage`.
- [ ] T034 [Plan:4.1] Add persisted workflow/source fields while preserving the current rendering contract.
- [ ] T035 [Plan:4.1] Add a typed paginated response containing `hasMore` and `nextCursor`.
- [ ] T036 [Plan:4.1] Add a typed conversation-state response for pending prompts.

### Plan 4.2 — Add browser API functions [REQ-003] [REQ-004] [REQ-005]

Modify [`src/features/dashboard/api.ts`](./src/features/dashboard/api.ts).

Tasks:

- [ ] T037 [Plan:4.2] Add `fetchAssistantMessages` with optional cursor and abort-signal support.
- [ ] T038 [Plan:4.2] Translate `401` responses into the existing unauthorized handling pattern.
- [ ] T039 [Plan:4.2] Add client-message ID generation to the orchestration request payload.
- [ ] T040 [Plan:4.2] Preserve the existing NDJSON parsing and progress callback behavior.

## Phase 5 — Chat hook integration

### Plan 5.1 — Load and merge persisted messages [REQ-003] [REQ-004] [REQ-005] [REQ-006]

Modify [`src/features/dashboard/hooks/useAssistantChat.ts`](./src/features/dashboard/hooks/useAssistantChat.ts).

Tasks:

- [ ] T041 [Plan:5.1] Replace the unconditional initial-only message state with a loading state followed by the latest persisted page.
- [ ] T042 [Plan:5.1] Retain the welcome message as a fallback for a new conversation.
- [ ] T043 [Plan:5.1] Add `hasMore`, `nextCursor`, `loadingInitial`, and `loadingOlder` state.
- [ ] T044 [Plan:5.1] Implement `loadOlderMessages` with a guard against concurrent pagination requests.
- [ ] T045 [Plan:5.1] Prepend older messages and de-duplicate by persisted message ID.
- [ ] T046 [Plan:5.1] Reset conversation state safely when the authenticated user changes.

### Plan 5.2 — Integrate send persistence and restored workflow state [REQ-007] [REQ-008] [REQ-009]

Modify [`src/features/dashboard/hooks/useAssistantChat.ts`](./src/features/dashboard/hooks/useAssistantChat.ts).

Tasks:

- [ ] T047 [Plan:5.2] Generate and send a stable client message ID for every user submission.
- [ ] T048 [Plan:5.2] Use the persisted server response as the authoritative assistant message.
- [ ] T049 [Plan:5.2] Restore `pendingPrompt` and `awaitingDescription` from the conversation response.
- [ ] T050 [Plan:5.2] Keep cancellation and error messages synchronized with persisted records.
- [ ] T051 [Plan:5.2] Avoid adding a second optimistic message when an idempotent retry returns an existing record.

Gate: reload, retry, and multi-step request flows produce one correctly ordered message stream.

## Phase 6 — Scroll and UI behavior

### Plan 6.1 — Implement upward pagination [REQ-003] [REQ-004] [REQ-005] [REQ-006]

Modify [`src/features/dashboard/components/Assistant.tsx`](./src/features/dashboard/components/Assistant.tsx).

Tasks:

- [ ] T052 [Plan:6.1] Add an `onScroll` handler or top sentinel for the conversation container.
- [ ] T053 [Plan:6.1] Trigger `loadOlderMessages` only near the top and only when `hasMore` is true.
- [ ] T054 [Plan:6.1] Render a top loading indicator while older messages load.
- [ ] T055 [Plan:6.1] Render an end-of-history indicator when no older messages remain.

### Plan 6.2 — Preserve bottom alignment and scroll position [REQ-006]

Modify [`src/features/dashboard/components/Assistant.tsx`](./src/features/dashboard/components/Assistant.tsx).

Tasks:

- [ ] T056 [Plan:6.2] Scroll to the bottom after the initial persisted page is rendered.
- [ ] T057 [Plan:6.2] Keep the latest message at the bottom after a new send when the user is near the bottom.
- [ ] T058 [Plan:6.2] Avoid forcibly scrolling the user when they have intentionally moved upward.
- [ ] T059 [Plan:6.2] Preserve the visible position after prepending messages using the scroll-height delta.
- [ ] T060 [Plan:6.2] Replace array-index React keys with persisted message IDs, retaining a safe fallback for the welcome message.

Gate: manual scroll testing confirms no jump occurs while older pages are inserted and the latest message remains visible after sending.

## Phase 7 — Validation and rollout

### Plan 7.1 — Automated and type validation [REQ-001]–[REQ-010]

Tasks:

- [ ] T061 [Plan:7.1] Run Prisma migration/client generation validation.
- [ ] T062 [Plan:7.1] Run TypeScript/build validation from [`package.json`](./package.json).
- [ ] T063 [Plan:7.1] Validate unauthorized requests cannot access assistant messages.
- [ ] T064 [Plan:7.1] Validate user A cannot access user B’s conversation by changing IDs or cursors.
- [ ] T065 [Plan:7.1] Validate duplicate client message IDs do not create duplicate rows.
- [ ] T066 [Plan:7.1] Validate cursor pagination across equal timestamps and page boundaries.

### Plan 7.2 — End-to-end manual validation [REQ-001]–[REQ-010]

Tasks:

- [ ] T067 [Plan:7.2] Send at least 21 messages and verify the initial response contains only the newest 10.
- [ ] T068 [Plan:7.2] Scroll upward repeatedly and verify each previous page contains 10 older messages without duplicates.
- [ ] T069 [Plan:7.2] Refresh the page and verify the same conversation reloads at the bottom.
- [ ] T070 [Plan:7.2] Test a request that pauses for a description, refresh, then continue it.
- [ ] T071 [Plan:7.2] Test cancellation, orchestration failure, and browser retry behavior.
- [ ] T072 [Plan:7.2] Verify team chat and onboarding request creation remain unchanged.

### Plan 7.3 — Rollout and rollback [REQ-010]

Tasks:

- [ ] T073 [Plan:7.3] Apply the migration in the development environment first and inspect stored rows.
- [ ] T074 [Plan:7.3] Deploy the application only after migration and build checks pass.
- [ ] T075 [Plan:7.3] Monitor API/database errors after rollout.
- [ ] T076 [Plan:7.3] If rollback is required, disable the new message-loading path and preserve the migration/data for forward repair; do not delete stored conversations as part of an application rollback.

## 5. File change summary

### New files

- `src/server/assistant-chat.ts`
- `src/app/api/assistant/messages/route.ts`
- One Prisma migration directory generated from the schema change

### Modified files

- `prisma/schema.prisma`
- `src/types/index.ts`
- `src/app/api/orchestrate/route.ts`
- `src/features/dashboard/api.ts`
- `src/features/dashboard/hooks/useAssistantChat.ts`
- `src/features/dashboard/components/Assistant.tsx`

## 6. Dependency order

```text
Schema migration
    ↓
Server data-access helpers
    ↓
Message-loading API + orchestration persistence
    ↓
Shared types + browser API functions
    ↓
Assistant hook
    ↓
Assistant scroll/UI behavior
    ↓
Automated validation and manual rollout checks
```

## 7. Completion criteria

The implementation is complete when:

1. A signed-in user can leave and return to the assistant and see persisted history.
2. Initial loading fetches only the latest 10 messages.
3. Scrolling upward loads older messages in batches of 10.
4. No messages are skipped or duplicated across pages.
5. The latest message is displayed at the bottom.
6. Workflow details, sources, errors, and pending request-description state survive reload.
7. Authorization and idempotency checks pass.
8. Existing assistant, team chat, and onboarding flows still pass their baseline checks.

## 8. Requirement mapping

| Requirement | Plan items | Implementation evidence |
|---|---|---|
| REQ-001 | 1.2, 2.1, 3.1, 3.2 | Prisma models, server helper, orchestrate persistence |
| REQ-002 | 1.2, 2.1, 2.2, 3.1, 7.1 | User-owned relation, authenticated routes, authorization validation |
| REQ-003 | 2.2, 4.2, 5.1, 6.1 | `limit=10`, initial hook load, pagination trigger |
| REQ-004 | 2.2, 5.1, 6.1 | `before` cursor and top-of-scroll loading |
| REQ-005 | 2.1, 2.2, 5.1, 7.1 | Compound cursor, ID de-duplication, boundary tests |
| REQ-006 | 4.1, 5.1, 6.2 | Chronological mapping, bottom alignment, scroll preservation |
| REQ-007 | 3.2, 4.1, 5.2 | Persisted workflow/source JSON and reload mapping |
| REQ-008 | 2.1, 3.2, 5.2, 7.2 | Persisted pending prompt and refresh/continue test |
| REQ-009 | 2.1, 3.1, 5.2, 7.1 | Server ownership checks and idempotency key |
| REQ-010 | 1.1, 3.2, 7.1, 7.2, 7.3 | Baseline checks, regression validation, rollout/rollback procedure |

## 9. Open implementation assumptions

- The first release uses one persistent assistant conversation per user.
- “Last 10 messages” means 10 individual user or assistant message rows, not 10 user/assistant pairs.
- The existing PostgreSQL/Prisma setup remains the persistence backend.
- Existing team chat storage and APIs are not reused because assistant workflow metadata has a different shape and lifecycle.
