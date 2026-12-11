# Tailwind CSS and shadcn/ui Migration Plan

## Goal

Move OnboardIQ from the current 64 KB global stylesheet and feature CSS Modules to Tailwind CSS utilities plus a small, accessible shadcn/ui component layer, without changing product behavior or causing visual regressions.

## Current baseline

- Next.js 15, React 19, TypeScript.
- Tailwind v4 and PostCSS are installed.
- Shared shadcn-style primitives exist in `src/components/ui`: Button, Badge, and Card.
- `src/app/globals.css` still owns the visual system and feature-specific layout rules.
- CSS Modules remain in `src/features/dashboard/components/EmployeeTracking.module.css` and `src/features/onboarding/Onboarding.module.css`.
- The authenticated shell consists of Sidebar, Topbar, content area, and feature pages.

## Non-negotiable migration guardrails

1. Migrate one visual surface at a time; do not rewrite the full stylesheet in one change.
2. Preserve DOM semantics, routes, API behavior, keyboard behavior, and responsive breakpoints.
3. Keep legacy selectors until their last consumer is migrated and verified.
4. Use screenshot checkpoints at desktop (1440px), tablet (1024px), and mobile (390px).
5. Use stable `data-testid` or accessible names for important visual and interaction assertions.
6. Every migration step must pass TypeScript validation and a production build before the next surface starts.
7. Do not use arbitrary color values in feature code when a semantic token can express the same intent.

## Step-by-step transition

### Step 0 — Freeze the visual baseline

- Capture the authenticated Overview, Requests, AI Assistant, Knowledge Base, Chat, and Onboarding pages at the three viewport sizes.
- Record the main interactions: sign-in, sidebar navigation, notifications, request modal, filters, chat input, and onboarding tile expansion.
- Add or refresh a deterministic runtime eval plan under `.tsupgrader/runtime-validation/`.
- Treat these screenshots and flows as the baseline; do not approve changes based only on build success.

### Step 1 — Establish the design token contract

- Keep the semantic tokens in `src/app/globals.css` as the single source for colors, typography, borders, radius, and focus rings.
- Map existing values to Tailwind theme names: `background`, `foreground`, `primary`, `muted`, `border`, `ring`, `destructive`, and status colors.
- Add only missing tokens; do not rename tokens while migrating components.
- Define the approved spacing, radius, shadow, and type scale in the same token layer.

### Step 2 — Finish the application shell with Tailwind

- Sidebar: fixed viewport positioning, responsive widths, independent navigation, and no dashboard scrolling.
- Main content: responsive left offset matching the sidebar width.
- Topbar: layout, breadcrumb, notification trigger, sign-out action, and avatar.
- Footer and auth shell: replace structural CSS with Tailwind utilities.
- Remove the old shell selectors only after all shell screenshots match the baseline.

### Step 3 — Complete the shadcn primitive layer

Add and standardize only the primitives the product needs:

- Button: variants for default, outline, secondary, ghost, destructive, and link.
- Card: Card, CardHeader, CardTitle, CardContent, and CardFooter.
- Badge: status variants for pending, approved, completed, rejected, and informational states.
- Input, Textarea, Select, Dialog, Tabs, Tooltip, DropdownMenu, and Skeleton.
- Each primitive must support `className`, keyboard focus, disabled state, and accessible labeling.

### Step 4 — Migrate shared dashboard UI

Migrate in this order:

1. Stat cards
2. Notice banner
3. Status badges
4. Empty states
5. Panels and section headings
6. Task rows and activity items

Replace repeated global selectors with primitives and semantic utility classes. Keep behavior and data contracts unchanged.

### Step 5 — Migrate feature pages independently

- Overview: cards, grids, assistant CTA, progress, tasks, and activity.
- Requests and Approvals: filters, request rows, detail panels, decision controls, and modal.
- AI Assistant: chat panel, message bubbles, source cards, loading state, and workflow activity.
- Knowledge Base: search/filter controls and knowledge cards.
- Team Chat: conversation list, thread, compose form, and notification states.
- Onboarding: tile grid, expandable details, contacts, checklists, and completion controls.
- Employee Tracking: move styles from its CSS Module after the shared primitives are available.

Each page should be one focused migration with its own screenshot checkpoint.

### Step 6 — Remove CSS Modules and legacy global rules

- Use `rg` to find every remaining selector before deleting a rule.
- Delete only selectors with zero consumers.
- Remove `EmployeeTracking.module.css` and `Onboarding.module.css` only after their components use Tailwind and the shadcn primitives.
- Split any unavoidable global CSS into a small `globals.css` containing only reset, tokens, typography, animations, and third-party overrides.

### Step 7 — Regression validation and release gate

For every migration slice, run:

- `npx tsc --noEmit`
- `npx next build`
- Runtime route and API health checks.
- Browser flows for authentication, navigation, forms, dialogs, filters, chat, and onboarding.
- Screenshot comparison at desktop, tablet, and mobile widths.
- Keyboard-only checks for sidebar navigation, dialogs, tabs, and form submission.
- Reduced-motion and focus-visible checks.

## Definition of done

- No feature component depends on the old global class naming system except documented reset/animation rules.
- No CSS Module remains for migrated pages.
- All visual checkpoints are equal or intentionally improved and reviewed.
- All critical flows pass at all supported viewport sizes.
- Tailwind utilities and shadcn primitives are the default for new UI work.
- Legacy CSS is deleted only after the usage scan proves it is unused.

## Recommended execution order

`baseline → tokens → shell → primitives → shared dashboard UI → Overview → Requests/Approvals → Assistant → Knowledge → Chat → Onboarding → Employee Tracking → cleanup → final regression`
