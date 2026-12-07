# FitGen Modularization & Lightweight TypeScript Plan

This plan splits the JS → TypeScript conversion, file modularization, deduplication, and surgical `useReducer` improvements into six independent phases. Each phase ships cleanly on its own and leaves the app working with all tests passing.

It builds on the completed [REFACTOR_PLAN.md](./REFACTOR_PLAN.md) codebase (**60 production files / ~8,077 LOC**, **43 test files / ~16,645 LOC**).

| Phase | Goal | Status | Risk if skipped |
|---|---|---|---|
| 0 | Lightweight TypeScript foundation (`allowJs: true`) | Done | Forced into a risky big-bang rewrite |
| 1 | Core domain types & shared pure helpers (`src/types/`, `src/shared/`) | Done | Data shapes stay implicit; parsers/normalizers stay duplicated across `src/` and `api/` |
| 2 | Modularize & type `services/`, `useUserData`, and canonical `DataContext` | Done | `useUserData.js` (953 LOC), `firestoreServices.js` (369 LOC), and legacy dual-APIs stay tangled |
| 3 | Extract pure `useReducer` for active workout flow & split `DayDetailModal` | Done | Workout state stays split across `ActiveWorkout` (230 LOC), `DayDetailModal` (228 LOC), and `useWorkout` (260 LOC) |
| 4 | Break up crowded screens, clean up feature folders & convert UI to `.tsx` | Done | `PlanDashboard` (296 LOC, 7 `useState`) and `ProfileScreen` (271 LOC) stay cluttered; onboarding steps stay split across `components/ui/` |
| 5 | Modularize & type `api/` handlers + tighten TypeScript config | Done | `api/_validatePlan.js` (562 LOC), `_requestValidation.js` (422 LOC), and `_rateLimit.js` (397 LOC) stay monolithic; client/server contracts can drift |

---

## Simplicity Guardrails

Apply these rules across every phase so the migration **reduces** cognitive load instead of adding ceremony:

- **Lightweight TS only:** Prefer plain `interface` and `type` definitions for domain data, props, and hook return values. Avoid deep generics, complex utility types, and over-typed test mocks.
- **No data-shape changes:** Type the existing Firestore and `localStorage` schemas as-is; never alter persisted shapes without an explicit migration plan.
- **Surgical `useReducer`:** Use `useReducer` only when multiple fields change together in response to named domain events (active workout session, optional dashboard async flow). Keep plain `useState` for independent UI toggles and form fields.
- **One job per file:** Aim for components and services under ~150–200 LOC — UI files mostly render, pure helpers compute, and hooks coordinate side effects.
- **Keep specs & tests lean:** Avoid distributed-systems concurrency machinery when simple awaited writes or disabled buttons suffice; target ~300 LOC soft cap per test file with `it.each(...)` and compact fixtures.
- **Single source of truth:** Eliminate duplicated client/server helpers and remove legacy `DataContext` compatibility aliases once consumers migrate.
- **No extra state libraries:** Skip Redux/Zustand and keep the existing `AuthContext` / `DataContext` / `ToastContext` split.

---

## Phase 0: Lightweight TypeScript foundation

**Goal:** Enable TypeScript alongside existing JavaScript (`allowJs: true`) so every later phase can migrate file-by-file with zero disruption.

- [x] Install `typescript` and `typescript-eslint` (`@types/react` and `@types/react-dom` are already in `package.json`).
- [x] Add `tsconfig.json` targeting modern ES/Vite (`jsx: "react-jsx"`, `noEmit: true`, `allowJs: true`, `checkJs: false`, `strict: false` initially, `moduleResolution: "bundler"`).
- [x] Update `eslint.config.js` so `npx eslint src api tests` lints `.js`, `.jsx`, `.ts`, and `.tsx` cleanly.
- [x] Update `vitest.config.js` `test.include` to match `**/*.test.{js,jsx,ts,tsx}`.
- [x] Add `"typecheck": "tsc --noEmit"` to `package.json`.
- [x] Update `AGENTS.md`, `.memory/knowledge/coding-standards.md`, and (optionally) add a `run_typecheck` tool to `mcp/devToolsMcpServer.js` so subagents run `tsc --noEmit` alongside lint/tests/build.

**Done when:** `npm run typecheck`, `npx eslint src api tests`, `npm test`, and `npm run build` all pass on the existing JS codebase with zero behavioral changes.

---

## Phase 1: Core domain types & shared client/server helpers

**Goal:** Document every shared data shape in one obvious place and unify pure utilities currently duplicated between `src/` and `api/`.

- [x] Create `src/types/` (or top-level `shared/types/` if imported directly by `api/`):
  - `profile.ts` — `UserProfile` (equipment, goal, experience, `selectedDays`, `duration`, `exclusions`, `priorities`, etc.)
  - `plan.ts` — `WorkoutPlan`, `PlanWeek`, `PlanDay`, `Exercise` (`sets`, `reps`, `rest`, `restSeconds`, `alternatives`)
  - `workout.ts` — `SetLog`, `ExerciseLog`, `ActiveWorkoutDraft` (`fitgen:active:v1`), and `WorkoutLogEntry` (`users/{uid}/workouts/{id}`)
  - `api.ts` — request/response contracts for `/api/generatePlan` and `/api/generateWeek`
  - `app.ts` — `AppView`, `SyncStatus`, and toast/modal types
  - `index.ts` barrel export
- [x] Deduplicate pure helpers shared between `src/` and `api/` into `src/shared/` (verify Vercel bundles relative imports cleanly from `api/`):
  - `normalizeWeekday` & `isPlainObject` (currently duplicated in `api/_validatePlan.js` and `api/_requestValidation.js`)
  - `parseRestSeconds` & `parseSetsCount` (currently duplicated between `src/utils/` and `api/_validatePlan.js`)
  - `normalizeProfileText` (currently duplicated between `src/utils/normalizeProfileText.js` and `api/_prompts.js`)
  - `formatRetryWait` (currently duplicated between `api/_rateLimit.js` and `src/services/api/callModel.js`)
- [x] Convert remaining pure utilities in `src/utils/` (`formatTimer`, `getUserToken`, `generateInitialPlan`, `generateNextWeekPlan`) to `.ts`.

**Done when:** All persisted and API data shapes live in typed definitions matching existing runtime data 1:1, duplicated client/server parsers are unified, and `npm run typecheck` + `npm test` pass.

---

## Phase 2: Modularize & type `services/`, `useUserData`, and canonical `DataContext`

**Goal:** Give the data and API-client layers clear module boundaries, drop legacy dual-APIs, and bring oversized hook/service test files under control before touching UI screens.

- [x] Convert `src/services/storage/activeWorkoutStore.js`, `src/services/firebase/authServices.js`, and `src/services/firebase/firebaseHelper.js` to `.ts` (and remove unused `src/services/api/emailService.js` + `@emailjs/browser`).
- [x] Modularize & type `src/services/api/callModel.js` (282 LOC) into `src/services/api/httpRetry.ts` and `src/services/api/callModel.ts` (keeping `callModel.ts` as the single model-traffic entrypoint and updating `AGENTS.md`).
- [x] Split `src/services/firebase/firestoreServices.js` (369 LOC) into focused `.ts` modules:
  - `profilePlanService.ts` — reading/writing/subscribing to `users/{uid}` (`profile`, `plan`, `stripUndefined`)
  - `workoutHistoryService.ts` — `addWorkout`, `getWorkouts`, `subscribeWorkouts`, `normalizeWorkoutEntry`
  - `legacyHistoryMigration.ts` — `migrateLegacyHistory`, `buildMigrationWorkoutId`, and focused batch/entry helpers *(retired in Group 4 once legacy `users/{uid}.history` runtime migration was removed)*
  - `accountDataService.ts` — `resetUserProgram`, `deleteUserData`
  - Keep a thin `firestoreServices.ts` barrel re-exporting `firestoreService` so imports stay clean.
- [x] **Simplify & modularize `src/hooks/useUserData.js` (953 LOC -> `userDataState.ts`, `userDataSubscription.ts`, `useUserData.ts`) and retire `legacyHistoryMigration.ts`:**
  - Evaluate whether multi-slice out-of-order concurrent optimistic write reconciliation is over-engineered for a single-user app; extract pure reconciliation/session helpers into small `.ts` modules or simplify to straightforward awaited/serialized writes.
  - Trim `src/hooks/useUserData.test.jsx` (currently **3,152 LOC / 44 tests**) down to concise, behavior-focused tests (~400 LOC) free of internal temp-ID/implementation coupling.
- [x] **Remove legacy `DataContext` dual-API aliases:**
  - Migrate remaining consumers off legacy `userData: { profile, plan, history }`, `isSynced`, and `syncError` onto the canonical `profile`, `plan`, `workouts`, `status`, and `error` fields, then remove the compatibility shims from `App.jsx` and `useUserData`.
- [x] **Trim `src/services/firebase/firestoreServices.test.js` (trimmed from 1,338 LOC to 330 LOC / 44 tests):**
  - Collapse repetitive missing-`userId` guard and Firestore error-rethrow blocks into compact `it.each(...)` tables while preserving batch chunking, migration idempotency, and deletion-order coverage.

**Done when:** All of `src/services/`, `src/context/`, and `useUserData` are `.ts`, `DataContext` exposes one canonical shape, no service/hook file feels like a monolith, and all tests pass.

---

## Phase 3: Surgical `useReducer` for active workout flow & `DayDetailModal`

**Goal:** Pull scattered workout session transitions out of `ActiveWorkout.jsx` (230 LOC, 5 `useState`, 2 `useEffect`, 4 `useRef`) and `useWorkout.js` (260 LOC) into one pure, easy-to-read reducer, and simplify `DayDetailModal.jsx` (228 LOC, 5 `useState`).

- [x] Create `src/features/workout/workoutSessionReducer.ts` with a small discriminated-union `WorkoutAction` type:
  - `START_WORKOUT` / `RESUME_WORKOUT`
  - `UPDATE_SET` / `TOGGLE_SET_COMPLETE` / `ADD_SET` / `REMOVE_SET`
  - `START_REST` / `DISMISS_REST`
  - `FINISH_REQUEST` / `FINISH_SUCCESS` / `FINISH_ERROR`
  - `DISCARD_WORKOUT`
- [x] Write direct unit tests (`workoutSessionReducer.test.ts`) covering every state transition without mounting React components.
- [x] Refactor `src/hooks/useWorkout.ts` to coordinate persistence (`activeWorkoutStore` + `DataContext` writes) around the reducer, removing legacy `userData`/`isSynced` fallback branches.
- [x] Clean up & type `src/features/workout/DayDetailModal.tsx` (228 LOC, 5 `useState`) — extract an exercise-swap subcomponent (`ExerciseAlternativeList.tsx`) so expansion, swap loading/error handling, and workout launch stay easy to read.
- [x] Convert `ActiveWorkout.tsx`, `WorkoutCard.tsx`, `RestTimer.tsx`, and `FeedbackModal.tsx` to `.tsx`.
- [x] **Trim `src/hooks/useWorkout.test.tsx` (trimmed from 933 LOC to 421 LOC):**
  - Deduplicate repeated context/provider setup and collapse sync-guard tests into compact `it.each(...)` cases (~350–400 LOC) while keeping all behavioral scenarios.

**Done when:** Every active-workout state transition lives in `workoutSessionReducer.ts`, `ActiveWorkout.tsx`, `DayDetailModal.tsx`, and `useWorkout.ts` are concise and typed, and all workout tests pass.

---

## Phase 4: Break up crowded screens, clean up feature folders & convert UI to `.tsx`

**Goal:** Eliminate the remaining multi-responsibility UI files, remove structural folder splits, and finish migrating `src/` to TypeScript.

- [x] **Extract shared `SyncStatusBanner.tsx`:** Replace the duplicated sync-failed / retry-sync alert banners in `PlanDashboard.jsx` and `ProfileScreen.jsx` with one reusable component.
- [x] **Break up `PlanDashboard.tsx` (currently 296 LOC, 7 `useState`):**
  - Extract pure `isDayCompleted` helper and presentational pieces (`WeekSelector.tsx`, `PausedWorkoutModal.tsx`).
  - Simplify the render-time `prevWeeksLength` / `weekIndex` synchronization.
  - Trim `PlanDashboard.test.jsx` (currently 747 LOC) alongside the split.
- [x] **Split `ProfileScreen.tsx` (currently 271 LOC, 4 `useState`; `ResetProgramModal` already extracted):**
  - Extract focused child components (`ProfileDetailsCard.tsx`, `ReportIssueModal.tsx`, `AccountActionsSection.tsx`), keeping plain `useState` inside each modal/section.
  - Trim `ProfileScreen.test.jsx` (currently 612 LOC) alongside the split.
- [x] **Clean up folder organization:**
  - Move onboarding-only step components (`DisplayStep`, `InputStep`, `SliderStep`, `Slider`) out of generic `src/components/ui/` into `src/features/onboarding/components/` (all 4 are imported exclusively by `onboardingSteps.js`).
  - Consolidate `src/components/screens/ProfileScreen` into `src/features/profile/` (next to `ResetProgramModal`) and `src/components/screens/LogsScreen` into `src/features/logs/` (or `src/features/workout/`), removing the `components/screens/` vs `features/` split.
- [x] Convert remaining files in `src/features/`, `src/components/`, `src/hooks/` (`useAuth`, `useAuthObserver`), `src/views.ts`, `src/App.tsx`, and `src/main.tsx` to `.ts`/`.tsx`.
- [x] **Trim `src/App.test.jsx` (currently 1,392 LOC)** and `ProfileSetupForm.test.jsx` (525 LOC) by deduplicating harness setup and dropping legacy `DataContext` alias assertions removed in Phase 2.

**Done when:** All production files under `src/` are `.ts`/`.tsx`, `src/components/ui/` contains only shared primitives, no screen exceeds ~150–200 LOC, and `npm run typecheck`, `npx eslint src api tests`, `npm test`, and `npm run build` all exit 0.

---

## Phase 5: Modularize & type `api/` + tighten TypeScript config

**Goal:** Break up the largest Phase 5 server modules, convert `api/` to TypeScript with shared contracts, and lock in strict checking.

- [x] Modularize oversized `api/` helpers while converting to `.ts` (Vercel supports `.ts` functions natively):
  - `api/_validatePlan.ts` (currently **562 LOC**) — delegate weekday/sets/rest parsing to Phase 1's shared helpers and separate option validation from exercise/week validation.
  - `api/_requestValidation.ts` (currently **422 LOC**) — reuse shared field/weekday validators and separate `generatePlan` vs `generateWeek` body schemas cleanly.
  - `api/_rateLimit.ts` (currently **397 LOC**) — separate env config/header formatting from the Upstash Redis request client.
  - `api/_prompts.ts` (currently **332 LOC**) — separate workout/profile formatting helpers from prompt templates.
  - Convert `api/_utils.ts`, `api/_aiClient.ts`, `api/_extractJsonFromText.ts`, `api/generatePlan.ts`, and `api/generateWeek.ts` to `.ts`.
- [x] Convert `src/shared/*.js` (`validation.js`, `parseSetsCount.js`, `parseRestSeconds.js`, `normalizeProfileText.js`, `formatRetryWait.js`) and their thin `src/utils/` re-exports to `.ts` alongside `api/` (they stayed `.js` in Phase 1 so `api/*.js` and native Node ESM `/* @vite-ignore */` `file://` imports in `tests/api/` could load them directly; switch `tests/api/` to Vitest-transformed imports when converting `api/` and `src/shared/` to `.ts`).
- [x] Tighten `tsconfig.json`: enable `strict: true` (or `noImplicitAny: true` + `strictNullChecks: true` first) and remove `allowJs: true` once no `.js`/`.jsx` files remain in `src/` and `api/`.
- [ ] Optionally migrate `*.test.js`/`*.test.jsx` to `.test.ts`/`*.test.tsx` incrementally as you touch them (Vitest handles mixed JS/TS suites cleanly; 20 `*.test.js` suites remain).

**Done when:** `strict: true` passes cleanly with `npm run typecheck`, `api/` modules are focused and share types/parsers with `src/`, and lint + typecheck + tests + build all pass.

---

## Suggested order and size

| Phase | Depends on | Rough size |
|---|---|---|
| 0 | `REFACTOR_PLAN.md` complete (done) | 0.5 day |
| 1 | 0 | 0.5–1 day |
| 2 | 1 | 1.5 days |
| 3 | 1–2 | 1 day |
| 4 | 1–2 (can run alongside or after 3) | 1.5–2 days |
| 5 | 1 | 1–1.5 days |

### Notes for running this plan

- **Keep every phase shippable:** Avoid combining a mechanical `.js` → `.ts` rename with a big behavioral refactor in the same commit — type first, then split, or keep each PR scoped to one feature slice.
- **Tracked oversized production & test files:**
  - `src/hooks/useUserData.js` (953 LOC) & `src/hooks/useUserData.test.jsx` (3,152 LOC) — Phase 2
  - `src/services/firebase/firestoreServices.js` (369 LOC) & `firestoreServices.test.js` (1,339 LOC) — Phase 2
  - `src/App.test.jsx` (1,392 LOC) — Phase 4 (after legacy `DataContext` alias removal)
  - `src/hooks/useWorkout.js` (260 LOC) & `useWorkout.test.jsx` (933 LOC) — Phase 3
  - `src/features/dashboard/PlanDashboard.jsx` (296 LOC) & `PlanDashboard.test.jsx` (747 LOC) — Phase 4
  - `src/components/screens/ProfileScreen.jsx` (271 LOC) & `ProfileScreen.test.jsx` (612 LOC) — Phase 4
  - `api/_validatePlan.js` (562 LOC), `api/_requestValidation.js` (422 LOC), `api/_rateLimit.js` (397 LOC), `api/_prompts.js` (332 LOC) — Phase 5
- **Tests stay green every step:** Run `npm test`, `npx eslint src api tests`, `npm run typecheck`, and `npm run build` as the exit gate for every phase.
