---
status: active
updated: 2026-12-04
source: observed
---

# Coding Standards - fit-gen-v2

Rules for writing code in this repo.
`MUST` = required; `SHOULD` = deviate only with a reason in the PR description.

## Definition of Done

A change is done when all of these hold:

- `npx eslint src api tests` exits 0
- `npm run typecheck` exits 0
- `npm run build` succeeds
- `npm test` exits 0 (see `testing.md`)
- No new instances of the debt listed at the bottom
- The manual smoke path still works: onboarding -> generate -> start workout -> finish -> next week
- The diff contains no unrelated reformatting or renames

## Stack

React 19 + Vite 7 in strict lightweight TypeScript (`.ts` / `.tsx`, `strict: true`, no `allowJs` in `src/` and `api/`; remaining `*.test.js` suites still run in Vitest). Prefer plain `interface` and `type` definitions for domain data, props, and hook return values; avoid deep generics, `any`, and over-typed mocks. Firebase 12
(auth + Firestore), Capacitor 8 (mobile), `lucide-react` (icons). Vercel
edge functions in `api/`. Vitest + React Testing Library for tests. No router, no Tailwind, no path aliases.

## Layout

| Path | Holds |
| --- | --- |
| `src/components/ui` | domain-agnostic primitives (`Button`, `Modal`, `NavIcon`, `TextInput`, `Toast`, `ToastProvider`) |
| `src/components/layout` | app chrome (`Layout`) |
| `src/features/<domain>` | feature screens, UI, `components/`, and `helpers/` (`auth`, `dashboard`, `logs`, `onboarding`, `profile`, `workout`) |
| `src/types` | canonical domain, API, and app TypeScript interfaces (`profile`, `plan`, `workout`, `api`, `app`) |
| `src/hooks` | stateful logic, one hook per file |
| `src/services` | external boundaries (`firebase/`, `api/`, `storage/`) |
| `src/utils` | pure client functions, no React (`formatTimer`, `getErrorMessage`, `getUserToken`, plan generators) |
| `src/shared` | pure helpers shared across `src/` and `api/` (`validation`, `parseRestSeconds`, `parseSetsCount`, `normalizeProfileText`, `formatRetryWait`) |
| `src/context` | context creation + guard hook (`AuthContext`, `DataContext`, `ToastContext`) |
| `api/` | deployable endpoints only; shared helpers prefixed `_` |
| `tests/api/` | Vitest suites for `api/` endpoints and helpers (kept outside `api/` so Vercel never deploys them) |

New behavior goes under `features/`. `components/ui` MUST stay domain-agnostic.
Before writing a local pure helper (error extraction, formatting, parsing, validation), check `src/utils/` and `src/shared/` first. If a pure helper is needed by two or more modules, extract it once into `src/utils/` (client-only) or `src/shared/` (shared with `api/`) and import it — never duplicate local copies across components or hooks.

## Domain contract

Persisted shapes in Firestore (`users/{uid}` and `users/{uid}/workouts/{id}`) and `localStorage` (`fitgen:active:v1`) are the contract for every module that consumes plan, profile, or workout data, typed in `src/types/`.

- Field names are canonical: `duration`, `selectedDays`, `weeks`, `exclusions`,
  `priorities`, `weeks[].schedule[].exercises`. No aliases or synonyms - a
  `sessionDuration` alias was how the week-2 generator previously lost its input.
- The model's JSON schema snippet lives once in `api/_prompts.ts` (`buildPlanSchemaSnippet`)
  and is shared by both server prompt builders. Prompts MUST NOT redeclare the shape inline.
- Model output is untrusted input: run `api/_validatePlan.ts` (`validatePlan()`) on the
  server before returning a plan. `api/_extractJsonFromText.ts` (`extractJsonFromText`)
  guarantees parseable JSON, not correct JSON.
- Every exercise SHOULD carry a stable `id`; do not use array index as identity.

## Naming

- Components `PascalCase.tsx`; everything else `camelCase.ts` (legacy `*.test.js` suites may stay JS until touched).
- `.tsx` only when the module returns JSX (use plain `.ts` for non-JSX config/context modules like `src/views.ts` and `onboardingSteps.ts`).
- One component per file, `export default function Name(...)`.
- Hooks: named export, `export function useThing()`.
- Services: named export of an object, `export const xService = { ... }`.
- Utils: `const thing = ...; export default thing;`.
- Props destructured in the signature.
- Handlers are `handleX` inside a component; the prop receiving them is `onX`.
- Booleans read as predicates: `isSynced`, `hasPlan`, `isGenerating`.
- No magic strings: use the `VIEWS`, `STORAGE_KEYS`, and `COLLECTIONS` constants.

## Formatting

- 2-space indent, double quotes, semicolons, trailing commas in multi-line literals.
- No formatter is configured yet: match the file you are editing and never reformat
  unrelated lines. Adopting Prettier is a planned formatting-only commit; once it
  lands, `npm run format:check` joins the Definition of Done.

## React

- Function components only. No classes, no PropTypes, no `React.` namespace.
- Import hooks by name: `import { useState, useEffect } from "react"`.
- Treat state and props as immutable: copy before editing (`const next = [...logs]`).
- Hold callbacks consumed by subscriptions in a `useRef` so effects do not
  re-subscribe (`useAuthObserver` is the reference implementation).
- Every subscribing `useEffect` returns its unsubscribe.
- Prefer `children` over a `text` prop that accepts arbitrary nodes.
- Prefer existing semantic classes (`btn-primary`, `btn-secondary`, `card`, `input`)
  over class strings assembled ad hoc at the call site.
- Keep components under ~150 lines; past that, split by responsibility.

## State and data flow

- Split providers in `App.tsx`: `<ToastProvider>` (`useToastContext()`) wraps outer `AuthContext.Provider` (`useAuthContext()`) and inner `DataContext.Provider` (`useDataContext()`), each memoized with `useMemo` and throwing when consumed outside its provider.
- Canonical `DataContext` fields: `profile`, `plan`, `workouts`, `status` (`"loading" | "ready" | "error"`), and `error`.
- Screens read context and call handlers. Shape surgery on user data belongs in a
  hook or in `App.tsx`, never in a leaf component.
- Register screens in `src/views.ts` (`VIEWS`, `VIEW_REGISTRY`, `getViewConfig`); do not add another `view ===` branch.
- Guard Firestore writes on `user` (authenticated non-anonymous user required), and `await` or
  `.catch()` every new write so failures surface.
- `localStorage` mirrors the cloud; it is not a second source of truth, and it is
  reachable only through the storage service.

## Storage

- All persistence goes through `src/services/storage`, with versioned keys
  (`fitgen:active:v1`) declared in `STORAGE_KEYS`.
- Reads MUST tolerate absent or corrupt data: parse inside try/catch, return null.
- Never call `localStorage` directly from a component or hook.

## Styling

- Global CSS only: `main.tsx` imports `css/index.css`, which `@import`s `utils.css`
  and `animations.css`. Components MUST NOT import CSS.
- Utilities and `:root` design tokens live in `utils.css`; component classes (`.card`, `.button`, `.input`,
  `.view-container`, `.toast`) live in `index.css`. Add a class rather than an inline style.
- Colors, radii and spacing come from the `:root` variables in `utils.css`. No hardcoded hex values.
- `html { font-size: 62.5% }`, so **1rem = 10px**; `body` defaults to `1.4rem` (14px) and `.text-base` is `1.3rem` (13px).
- Utility names look like Tailwind but the values are not Tailwind's. Read
  `utils.css` and `design-system.md`; do not paste classes that do not exist (`text-red-500`, `md:flex`).
- Do not add Tailwind: its class names would collide with this layer.

## API boundary

- Client code reads only `import.meta.env.VITE_*`.
- `api/*` reads `process.env.*` (`PROVIDER_API_KEY`, `API_URL`, `MODEL`,
  `MODEL_FALLBACK_1`, `MODEL_FALLBACK_2`, `UPSTASH_REDIS_REST_URL`,
  `UPSTASH_REDIS_REST_TOKEN`, and optional `RATE_LIMIT_*` overrides). Server-only keys
  MUST NOT reach `src/`.
- Every variable in use MUST be declared in `.env`, which is untracked and holds the
  only local record of values. Adding or removing a variable is part of the same
  change; document names in prose, never by pasting values.
- All model traffic goes through `src/services/api/callModel.ts` (calling dedicated
  endpoints such as `/api/generatePlan` and `/api/generateWeek` with the 3-attempt
  retry policy for retryable `5xx`/`422`/network/timeout failures — never retrying
  `4xx` or `503 RATE_LIMIT_UNAVAILABLE`); JSON extraction (`api/_extractJsonFromText.ts`),
  plan validation (`api/_validatePlan.ts`), and strict fail-closed per-user Upstash
  rate limiting (`api/_rateLimit.ts`) happen on the server.
- Endpoints stay wrapped in `withAuth()` and return `createJsonResponse()`.
- Prompts live server-side in `api/_prompts.ts`, never in `src/` (client utilities in
  `src/utils/*Plan.ts` send structured payloads only).

## Accessibility

- Icon-only buttons need an accessible name (`aria-label`).
- `Modal` needs `role="dialog"`, `aria-modal`, Escape to close, and focus handling.
- Inputs need a label or `aria-label`; a placeholder is not a label.
- Interactive elements must be real buttons or links, not clickable divs.

## Async UX and errors

- Every async action exposes a pending state and disables its trigger. Follow the
  existing patterns: `isGenerating` in `ProfileSetupForm`, `isLoading` in
  `FeedbackModal`.
- No `alert()` or `confirm()` in new code; use `useToastContext()` (`Toast`) for transient feedback and render errors and confirmations inline or in `Modal`.
- Extract user-facing error messages via `getErrorMessage(error, fallback)` from `src/utils/getErrorMessage.ts`. Do not re-declare local `getErrorMessage` / `resolveErrorMessage` helpers in components or hooks.
- Services catch, log, and rethrow so callers can decide. Never swallow an error in
  an empty `catch`; if it is genuinely ignorable, comment why (see the `Haptics`
  call in `WorkoutCard`).
- Wrap optional Capacitor plugin calls in `try/catch`; they throw on web.
- The app shell SHOULD have an error boundary so a render error is not a blank screen.

## Tests

`testing.md` owns the runner, layout, required cases, and CI.

## Known debt (do not expand)

Permitted today, never copied into new code: `JSON.parse(JSON.stringify())` for deep copies; remaining icon-only buttons without `aria-label`.

If you touch a file containing one of these, fixing it is welcome **in its own
commit**, never mixed with a behavior change.

## Refactor protocol

- One concern per commit. Renames, moves, and behavior changes never share a commit.
- Keep the tree green after every commit, not just at the end.
- Move-then-change: land a pure move or rename first so `git diff --find-renames`
  shows a single intent.
- Update the domain contract first when a refactor changes a shape.
- Do not reformat or rename code outside the task.
- Do not introduce a router, path aliases, a state library, or Tailwind
  without an explicit decision.
- Do not delete code you cannot explain; ask instead.
- Never commit `.env`, keys, or build output.
