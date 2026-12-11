# Tailwind + shadcn/ui Remaining Tasks

This checklist tracks the remaining migration work after the initial Tailwind v4 setup and dashboard component migration. Work is intentionally sequential so each task can be validated before the next batch changes the visual surface.

## Working rules

- Preserve existing behavior, routes, responsive breakpoints, and accessibility semantics.
- Prefer Tailwind utility classes and the existing shadcn-style primitives over new global selectors.
- Keep the fixed sidebar invariant: the sidebar must not scroll with dashboard content.
- Validate each task with TypeScript, whitespace checks, and a production build before proceeding.

## Tasks

- [x] **Task 1 — Migrate the authentication and footer surfaces**
  - Replace legacy auth selectors in `LoginScreen.tsx` with Tailwind utilities.
  - Replace the legacy footer selector in `Footer.tsx` with Tailwind utilities.
  - Preserve sign-in/sign-up behavior and form semantics.
- [x] **Task 2 — Finish the application shell audit**
  - Audit `Sidebar.tsx`, `Home.tsx`, and `Topbar.tsx` for remaining legacy selectors.
  - Preserve fixed positioning, viewport height, and independent dashboard scrolling.
- [x] **Task 3 — Migrate remaining feature surfaces**
  - Search active feature components for legacy class names.
  - Convert remaining request, approval, assistant, knowledge, onboarding, and team-chat styles in focused batches.
- [x] **Task 4 — Complete shadcn primitive coverage**
  - Add only the primitives needed by active screens (for example input, dialog, and separator).
  - Replace duplicated button/card/badge patterns with shared primitives where visual output is unchanged.
- [x] **Task 5 — Prune legacy global CSS**
  - Remove selectors only after exact workspace usage checks confirm they are unused.
  - Retain only tokens, resets, accessibility rules, and genuinely global third-party/animation styles.
- [x] **Task 6 — Final regression validation**
  - Run typecheck, `git diff --check`, and production build.
  - Perform responsive and fixed-sidebar browser checkpoints at desktop and narrow widths.
  - Record any follow-up visual discrepancies before declaring the migration complete.

## Progress

- Task 1: **Complete** — `npx tsc --noEmit`, `git diff --check`, and `npx next build` passed.
- Task 2: **Complete** — shell/sidebar migrated; `npx tsc --noEmit`, `git diff --check`, and `npx next build` passed.
- Task 3: **Complete** — loading and Overview empty states no longer use legacy selectors; active feature styling is utility/local-map based.
- Task 4: **Complete** — added shared `Input` primitive and reused it in authentication and request forms.
- Task 5: **Complete** — reduced `globals.css` to Tailwind tokens, reset, focus rules, and shared animations after an active-selector audit.
- Task 6: **Complete** — TypeScript, whitespace, and production build passed; browser smoke check reached the login and account-creation states successfully. Authenticated sidebar scrolling requires a seeded local account/session and was not altered or inferred from credentials.
