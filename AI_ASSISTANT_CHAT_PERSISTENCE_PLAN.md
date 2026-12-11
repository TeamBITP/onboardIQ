# AI Assistant Chat Persistence and Pagination Plan

## Objective

Persist AI assistant conversations in the database so authenticated users can return later and review their chat history. The assistant should initially load only the latest 10 messages, load older messages in batches of 10 when the user scrolls upward, and keep the newest message at the bottom of the chat window.

## Current implementation findings

- Chat state is currently client-only in `src/features/dashboard/hooks/useAssistantChat.ts`.
- Messages reset when the authenticated username changes.
- Assistant requests are handled by `src/app/api/orchestrate/route.ts`.
- The assistant UI and scroll container are implemented in `src/features/dashboard/components/Assistant.tsx`.
- Prisma/PostgreSQL is already configured in `prisma/schema.prisma`.
- `ChatMessage` in `src/types/index.ts` currently has no database ID or timestamp, so it needs to be extended for reliable pagination.

## Recommended data model

Add two Prisma models to `prisma/schema.prisma`.

### `AssistantConversation`

- `id`
- `userId` or `username`
- `createdAt`
- `updatedAt`
- `pendingPrompt` for multi-step request flows
- Optional conversation status

### `AssistantMessage`

- `id`
- `conversationId`
- `role`: `user` or `assistant`
- `text`
- `workflow` as JSON
- `sources` as JSON
- `createdAt`
- Optional `clientMessageId` for idempotency

Add indexes for:

- `(conversationId, createdAt, id)`
- `(conversationId, id)`

The initial implementation can use one persistent conversation per user. The schema should still use a separate conversation table so multiple conversations can be added later without redesigning message storage.

The welcome message should either be stored as the first assistant message or rendered as a fallback when the conversation is empty. Storing it makes the conversation complete and consistent across devices.

## API design

### Load recent messages

Add an authenticated endpoint such as:

```text
GET /api/assistant/messages?limit=10&before=<cursor>
```

Behavior:

1. Authenticate using the existing session mechanism.
2. Resolve or create the conversation for the authenticated user.
3. Fetch the newest 10 messages when no cursor is supplied.
4. Fetch the previous 10 messages when `before` is supplied.
5. Query newest-first for efficient pagination.
6. Reverse the returned messages before sending them to the browser so they remain chronological.
7. Return pagination metadata:

```ts
{
  messages: ChatMessage[];
  hasMore: boolean;
  nextCursor?: string;
}
```

Use a stable cursor based on both `createdAt` and `id`. A timestamp-only cursor can skip or duplicate records when multiple messages have the same timestamp.

### Send a message

Extend `src/app/api/orchestrate/route.ts` so persistence happens on the server:

1. Authenticate the user server-side.
2. Resolve or create the user’s conversation.
3. Persist the user message before orchestration starts.
4. Run the existing orchestrator.
5. Persist the assistant response after successful completion.
6. Persist error responses if they are displayed to the user.
7. Store workflow results and sources as JSON.
8. Return the persisted assistant message ID and timestamp.

The browser must not be allowed to provide the conversation owner or another user’s username as the authority for access.

## Frontend changes

### `useAssistantChat`

Update `src/features/dashboard/hooks/useAssistantChat.ts` to:

- Load the newest 10 messages when the user signs in or changes.
- Maintain `hasMore`, `loadingInitial`, `loadingOlder`, and `nextCursor` state.
- Use persisted message IDs and timestamps instead of array indexes as React keys.
- Replace optimistic messages with the persisted server response where necessary.
- Prevent duplicate sends while a request is in progress.
- Restore pending request-description state after a page refresh.
- Merge older messages without duplicates when pagination requests overlap or are retried.

### `Assistant`

Update `src/features/dashboard/components/Assistant.tsx` to:

- Detect when the user reaches the top of the conversation scroll container.
- Request the previous 10 messages automatically.
- Prepend older messages to the current list.
- Show a loading indicator at the top while older messages are loading.
- Show an appropriate end-of-history state when `hasMore` is false.
- Keep the newest message at the bottom after initial loading and after sending.

## Scroll and message ordering behavior

### Initial load

1. Render the newest 10 messages in chronological order.
2. Wait for the messages to render.
3. Set `scrollTop` to `scrollHeight` so the newest message is visible at the bottom.

### After sending

- Scroll to the bottom when the user is already near the bottom.
- Do not forcibly move the user if they have intentionally scrolled upward.
- After the assistant response arrives, keep the newest message at the bottom when appropriate.

### After loading older messages

1. Capture the current `scrollHeight` and `scrollTop`.
2. Fetch the previous 10 messages.
3. Prepend the messages.
4. After rendering, calculate the height difference.
5. Set:

```text
newScrollTop = oldScrollTop + (newScrollHeight - oldScrollHeight)
```

This preserves the user’s visible position while older messages are inserted above it.

## Multi-step request handling

The current `pendingPrompt` is stored only in React state. It will be lost after a refresh unless it is persisted.

Persist either:

- `pendingPrompt` on `AssistantConversation`, or
- a workflow state on the latest assistant message indicating that a description is required.

On reload:

1. Load the conversation state.
2. Restore `awaitingDescription`.
3. Ensure the next user message continues the existing workflow.
4. Persist cancellation responses such as `Okay. I've canceled the request.`.

## Idempotency and failure handling

Use a client-generated request/message ID or server request ID to prevent duplicate user messages when the browser retries a request.

Define behavior for these cases:

- User message is saved but orchestration fails.
- Browser disconnects while the orchestrator is still running.
- Assistant response succeeds but the browser does not receive it.
- The user refreshes while a request is pending.
- Two browser tabs send messages at nearly the same time.

The API should return the already-persisted result for an idempotent retry instead of creating another message.

## Implementation sequence

1. Extend `prisma/schema.prisma` with conversation and assistant-message models.
2. Create and apply the Prisma migration.
3. Regenerate the Prisma client.
4. Add server-side conversation lookup and creation helpers.
5. Add the paginated message-loading API.
6. Update `/api/orchestrate` to persist user and assistant messages.
7. Extend shared TypeScript types with IDs, timestamps, and pagination metadata.
8. Update `useAssistantChat` for initial loading and cursor pagination.
9. Update `Assistant` scroll handling and loading states.
10. Persist and restore pending workflow state.
11. Add authorization and idempotency protections.
12. Run build, type checks, migration checks, and manual chat-flow validation.

## Verification checklist

- Returning users can see their previous AI assistant conversation.
- The initial request loads no more than 10 messages.
- Scrolling to the top loads the previous 10 messages.
- Pagination does not duplicate or skip messages.
- Messages render in chronological order from top to bottom.
- The newest message appears at the bottom of the chat window.
- Scroll position remains stable when older messages are prepended.
- Refreshing during a pending request-description flow restores the correct state.
- User messages and assistant messages are both persisted.
- Workflow details and knowledge sources remain available after reload.
- Users cannot access another user’s conversation.
- Retried requests do not create duplicate messages.
- Empty conversations still display the welcome message.
- Existing team chat behavior remains unaffected.

## Completion criteria

The feature is complete when a signed-in user can leave and return to the AI assistant, see the latest 10 stored messages at the bottom, scroll upward to load older messages in batches of 10, continue multi-step requests after a refresh, and pass authorization, idempotency, build, and manual UI verification.
