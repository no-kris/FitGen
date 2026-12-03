# Spec: Phase 4 Group 1 — Shared `SyncStatusBanner` & `PlanDashboard` Modularization

**Run ID:** `phase4-group1-sync-banner-plan-dashboard-2026-12-03`  
**Plan Reference:** `MODULARIZATION_TS_PLAN.md` — Phase 4 (Group 1 of 4)  
**Scope Boundary:** Extract `src/components/ui/SyncStatusBanner.tsx`, modularize and convert `PlanDashboard` to `.tsx`/`.ts`, and write lean TypeScript tests. Leave `src/components/screens/ProfileScreen.jsx` and `src/features/dashboard/Schedule.jsx` untouched for subsequent Phase 4 groups.  
**Data Shape Impact:** None. All Firestore (`users/{uid}`, `users/{uid}/workouts/{id}`) and `localStorage` (`fitgen:active:v1`) schemas remain 100% unchanged.  
**Stage 6 (`styler`) Requirement:** **N/A — no CSS changes are required.** Every visual style uses existing classes and `:root` design tokens from `src/css/index.css` and `src/css/utils.css`.

---

## 1. Component Hierarchy & Module Layout

```text
src/
├── components/
│   └── ui/
│       ├── SyncStatusBanner.tsx          (NEW — shared sync failed / pending banner)
│       └── SyncStatusBanner.test.tsx     (NEW — jsdom unit tests)
└── features/
    └── dashboard/
        ├── dashboardHelpers.ts           (NEW — pure isDayCompleted & resolveDashboardSelection)
        ├── dashboardHelpers.test.ts      (NEW — node unit tests)
        ├── WeekSelector.tsx              (NEW — presentational week tabs)
        ├── PausedWorkoutModal.tsx        (NEW — presentational paused-workout conflict modal)
        ├── PlanDashboard.tsx             (NEW — thin guard wrapper, replaces PlanDashboard.jsx)
        ├── PlanDashboardContent.tsx      (NEW — stateful dashboard view, <= ~170 LOC)
        └── PlanDashboard.test.tsx        (NEW — trimmed integration suite, replaces PlanDashboard.test.jsx)
```

### Runtime Render Tree

```text
PlanDashboard (reads plan from DataContext; guards empty/loading states)
├── "NO DATA FOUND"  (when !plan || !Array.isArray(plan.weeks) || plan.totalWeeks === 0)
├── "LOADING..."     (when plan.weeks.length === 0 || !plan.weeks[0])
└── PlanDashboardContent (mounts only while plan has >= 1 week)
    ├── Program header (programName, WK X/Y, description)
    ├── SyncStatusBanner (className="mt-4")
    ├── WeekSelector
    ├── Coach Logs card (when currentWeek.coachNotes is truthy)
    ├── Schedule (existing .jsx, untouched in Group 1)
    ├── Program Complete card OR Check-in & Generate Next Week CTA + error message
    ├── FeedbackModal (existing .tsx)
    ├── DayDetailModal (existing .tsx, mounted when activeDayDetails != null)
    └── PausedWorkoutModal
```

---

## 2. Module Contracts, Props & State Management

All TypeScript types follow the **Simplicity Guardrails** (`interface`/`type` only, no deep generics, no extra state libraries, no `React.` namespace).

### 2.1 `src/components/ui/SyncStatusBanner.tsx` (~55 LOC)

Replaces the duplicated sync-failed / sync-pending banner markup in `PlanDashboard.jsx` (Group 1) and `ProfileScreen.jsx` (Group 2), and is compatible with `DayDetailModal` / `ResetProgramModal` if adopted later.

```ts
export interface SyncStatusBannerProps {
  isSyncPending?: boolean;
  isSyncFailed?: boolean;
  error?: Error | { message?: string } | null;
  onRetrySync?: () => void;
  className?: string;
  pendingMessage?: string;
  fallbackErrorMessage?: string;
}
```

- **Defaults:**
  - `isSyncPending = false`
  - `isSyncFailed = false`
  - `error = null`
  - `className = ""`
  - `pendingMessage = "Syncing your cloud data..."`
  - `fallbackErrorMessage = "Failed to sync your cloud data."`
- **Behavior & State Precedence (critical):**
  1. **Failed (`isSyncFailed === true`)** — takes strict precedence over `isSyncPending` so sync failures are never masked by loading copy:
     - Renders `<div role="alert" className={...}>` containing:
       - `<span className="text-lg font-bold">{message}</span>`, where `message` uses `error.message` if it is a non-empty trimmed string, else `fallbackErrorMessage`.
       - `<Button type="button" text="Retry Sync" onClick={() => onRetrySync?.()} className="button btn-primary text-base font-bold uppercase p-2 letter-spacing-2 shrink-0" />`.
  2. **Pending (`!isSyncFailed && isSyncPending === true`)**:
     - Renders `<div role="status" aria-live="polite" className={...}>` containing:
       - `<Loader2 className="animate-spin" size={16} aria-hidden="true" />`
       - `<span>{pendingMessage}</span>`
  3. **Ready / unauthenticated (both `false`)**: returns `null`.
- **Cross-screen parity (`PlanDashboard` vs `ProfileScreen`):**
  - `PlanDashboardContent.tsx` (Group 1) passes `className="mt-4"` (exact match to original `PlanDashboard.jsx` lines 121 & 138).
  - `ProfileScreen.tsx` (Group 2, untouched in Group 1) will pass `className="mb-4"` (exact match to `ProfileScreen.jsx` lines 126 & 142).
  - Extra `className` is trimmed and appended only when non-empty.

---

### 2.2 `src/features/dashboard/dashboardHelpers.ts` (~65 LOC)

Pure TypeScript module (no React imports).

```ts
import type { PlanDay } from "../../types";

export interface WorkoutCompletionRecord {
  weekNumber?: number;
  dayName?: string;
  dayNumber?: number | null;
  workout?: {
    weekNumber?: number;
    dayName?: string;
    dayNumber?: number | null;
  } | null;
}

export interface DashboardSelection {
  weekIndex: number;
  dayIndex: number | null;
  forWeeksLength: number;
}

export interface ResolvedDashboardSelection {
  activeWeekIndex: number;
  activeDayIndex: number | null;
}

export function isDayCompleted(
  workouts: readonly WorkoutCompletionRecord[] | null | undefined,
  weekNumber: number,
  day: Pick<PlanDay, "dayName" | "dayNumber">
): boolean;

export function resolveDashboardSelection(
  selection: DashboardSelection | null,
  weeksLength: number
): ResolvedDashboardSelection;
```

- **`isDayCompleted` rules (1:1 parity with original `PlanDashboard.jsx`):**
  - Returns `false` if `!Array.isArray(workouts)` or `workouts.length === 0`.
  - For each entry `h`:
    - `entryWeek = h?.weekNumber ?? h?.workout?.weekNumber`
    - If `entryWeek !== weekNumber`, entry does not match (`false`).
    - `entryDayName = h?.dayName ?? h?.workout?.dayName`
    - If `entryDayName != null && day.dayName != null`, returns `entryDayName === day.dayName`.
    - Otherwise `entryDayNumber = h?.dayNumber ?? h?.workout?.dayNumber`, returns `entryDayNumber != null && entryDayNumber === day.dayNumber`.
  - Canonical `WorkoutLogEntry[]` is structurally assignable to `readonly WorkoutCompletionRecord[]`, and legacy nested `{ workout: { weekNumber, dayName } }` records remain supported without mutating persisted types.
- **`resolveDashboardSelection` rules:**
  - If `weeksLength <= 0`: `{ activeWeekIndex: 0, activeDayIndex: null }`.
  - If `selection === null`: `{ activeWeekIndex: weeksLength - 1, activeDayIndex: null }` (defaults to newest week).
  - If `weeksLength > selection.forWeeksLength`: `{ activeWeekIndex: weeksLength - 1, activeDayIndex: null }` (plan grew -> jump to newly added week and close any open day modal).
  - If `selection.weekIndex < 0 || selection.weekIndex >= weeksLength`: `{ activeWeekIndex: weeksLength - 1, activeDayIndex: null }` (plan shrunk past selected index -> clamp to latest valid week and close any open day modal).
  - Otherwise: `{ activeWeekIndex: selection.weekIndex, activeDayIndex: selection.dayIndex }` (same length rehydration, exercise swap, or in-bounds shrink -> stay on selected week and keep open modal intact).

---

### 2.3 `src/features/dashboard/WeekSelector.tsx` (~35 LOC)

Presentational week tab selector bar.

```ts
import type { PlanWeek } from "../../types";

export interface WeekSelectorProps {
  weeks: readonly PlanWeek[];
  activeWeekIndex: number;
  onSelectWeek: (weekIndex: number) => void;
}
```

- Renders the horizontal scrollable container (`flex gap-4 mt-4 overflow-x-auto`) with one wrapper `<div key={`${week.weekNumber}-${index}`}>` per week.
- Active wrapper uses `bg-primary`, inactive uses `bg-muted`.
- Inner `<Button type="button">` sets `aria-pressed={activeWeekIndex === index}`, `text={`Week ${week.weekNumber}`}`, and calls `onSelectWeek(index)`.

---

### 2.4 `src/features/dashboard/PausedWorkoutModal.tsx` (~60 LOC)

Presentational modal for resolving a paused-workout conflict when starting a different day.

```ts
import type { ActiveWorkoutDraft, ActiveWorkoutSession } from "../../types";

export interface PausedWorkoutConflict {
  pausedWorkout: ActiveWorkoutDraft;
  requestedDay: ActiveWorkoutSession;
}

export interface PausedWorkoutModalProps {
  conflict: PausedWorkoutConflict | null;
  onResume: (pausedWorkout: ActiveWorkoutDraft) => void;
  onDiscardAndStart: (requestedDay: ActiveWorkoutSession) => void;
  onClose: () => void;
}
```

- Wraps `Modal` with `isOpen={Boolean(conflict)}`, `onClose={onClose}`, and `title="Workout In Progress"`.
- When `conflict` is non-null, displays:
  `You have a paused workout (Week {conflict.pausedWorkout.weekNumber} - {conflict.pausedWorkout.dayName}). Would you like to resume it or discard it and start {conflict.requestedDay.dayName}?`
- Renders three full-width `<Button type="button">` actions:
  1. `"Resume Paused"` (`btn-primary`) -> `onResume(conflict.pausedWorkout)`
  2. `"Discard & Start"` (`btn-danger`) -> `onDiscardAndStart(conflict.requestedDay)`
  3. `"Cancel"` (`btn-muted`) -> `onClose()`

---

### 2.5 `src/features/dashboard/PlanDashboard.tsx` (~25 LOC) & `PlanDashboardContent.tsx` (~160 LOC)

#### Why two files (and zero `setState`-during-render / zero `setState`-in-`useEffect`)

`eslint-plugin-react-hooks@^7.0.1` (`reactHooks.configs.flat.recommended`) enforces both `react-hooks/set-state-in-effect` and `react-hooks/refs`. Splitting the empty/loading guard into `PlanDashboard.tsx` and the active dashboard into `PlanDashboardContent.tsx` satisfies:
1. Strictly one component per file (`coding-standards.md`).
2. Every component under ~170 LOC (`coding-standards.md`).
3. **Eliminates `prevWeeksLength` and render-time `setState` completely:** `PlanDashboardContent` holds a single `useState<DashboardSelection | null>(null)` and derives `{ activeWeekIndex, activeDayIndex }` purely via `resolveDashboardSelection(selection, weeksLength)`.
4. **Automatic reset on empty/null transitions:** Whenever `plan` becomes `null`, `totalWeeks === 0`, or `plan.weeks.length === 0`, `PlanDashboardContent` cleanly unmounts. When a new plan reloads, it mounts fresh with `selection = null` (newest week selected, no stale day modal open).

#### `PlanDashboard.tsx`
- Default export `PlanDashboard(): ReactElement`.
- Reads `{ plan = null }` from `useDataContext()`.
- Guards (exact parity with original `PlanDashboard.jsx`):
  - If `!plan || !Array.isArray(plan.weeks) || plan.totalWeeks === 0` -> `<div className="text-center text-2xl text-muted p-6">NO DATA FOUND</div>`.
  - If `plan.weeks.length === 0 || !plan.weeks[0]` -> `<div className="text-center text-2xl text-muted p-6">LOADING...</div>`.
- Otherwise renders `<PlanDashboardContent plan={plan} />`.

#### `PlanDashboardContent.tsx`
```ts
export interface PlanDashboardContentProps {
  plan: WorkoutPlan;
}
```
- **Context & Hooks:**
  - `useAuthContext()` -> `{ user }`
  - `useDataContext()` -> `{ workouts = [], status = "ready", error: dataError = null, retrySync }`
  - `useWorkout()` -> `{ handleGenerateNextWeek, handleReplaceExercise, handleStartWorkout, handleResumePausedWorkout, handleDiscardAndStartWorkout }`
- **Local State (plain `useState` — `useReducer` is intentionally NOT used because these UI controls are independent):**
  - `selection`: `useState<DashboardSelection | null>(null)`
  - `showCheckin`: `useState<boolean>(false)`
  - `pausedConflict`: `useState<PausedWorkoutConflict | null>(null)`
  - `isGeneratingWeek`: `useState<boolean>(false)`
  - `checkinError`: `useState<string | null>(null)`
- **Derived Values:**
  - `isSyncFailed = Boolean(user && status === "error")`
  - `isSyncPending = Boolean(user && status === "loading")`
  - `weeksLength = plan.weeks.length`
  - `{ activeWeekIndex, activeDayIndex } = resolveDashboardSelection(selection, weeksLength)`
  - `currentWeek = plan.weeks[activeWeekIndex] ?? plan.weeks[0]`
  - `activeDayDetails = activeDayIndex !== null && Array.isArray(currentWeek.schedule) ? currentWeek.schedule[activeDayIndex] ?? null : null`
  - `checkDayCompleted = (day: PlanDay): boolean => isDayCompleted(workouts, currentWeek.weekNumber, day)`
  - `isLastAvailableWeek = activeWeekIndex === weeksLength - 1`
  - `isProgramCompleted = currentWeek.weekNumber >= plan.totalWeeks`
  - `allWorkoutsCompleted = currentWeek.schedule.every(checkDayCompleted)`
- **Handlers:**
  - `handleSelectWeek(index: number)` -> `setSelection({ weekIndex: index, dayIndex: null, forWeeksLength: weeksLength })`
  - `handleSelectDay(dayIndex: number)` -> `setSelection({ weekIndex: activeWeekIndex, dayIndex, forWeeksLength: weeksLength })`
  - `handleCloseDayDetail()` -> `setSelection({ weekIndex: activeWeekIndex, dayIndex: null, forWeeksLength: weeksLength })`
  - `handleStartDayWorkout(day: ActiveWorkoutSession)`: calls `handleStartWorkout(day)`; if `res.status === "conflict"`, calls `setPausedConflict(res)`.
  - `handleResumeConflict(paused: ActiveWorkoutDraft)`: `setPausedConflict(null); handleResumePausedWorkout(paused);`
  - `handleDiscardConflict(requested: ActiveWorkoutSession)`: `setPausedConflict(null); handleDiscardAndStartWorkout(requested);`
  - `handleCheckin(feedback: string)`: sets `isGeneratingWeek(true)` and `checkinError(null)`; awaits `handleGenerateNextWeek(feedback)`; on success clears `selection` (`setSelection(null)`) and closes check-in (`setShowCheckin(false)`); on failure captures `error instanceof Error && error.message ? error.message : "Failed to generate next week."` in `checkinError`; resets `isGeneratingWeek(false)` in `finally`.
- **Distinct Loading vs. Error States:**
  - Cloud sync: handled by `SyncStatusBanner` (`status="error"` renders `role="alert"` + Retry Sync; `status="loading"` renders `role="status"`; error always wins over loading) and forwarded to `DayDetailModal` (`isSyncPending`, `isSyncFailed`, `syncError`, `onRetrySync`).
  - Next-week generation: `FeedbackModal` receives `isLoading={isGeneratingWeek}` (disables trigger, shows spinner, sets `aria-busy`), and failures surface inline in `PlanDashboardContent` (`checkinError`) without being masked by loading text.

---

## 3. Design Tokens, CSS Classes & Styling

- **CSS Entrypoint Compliance:** No component imports CSS files directly. No inline `style={{ ... }}` attributes. No hardcoded colors.
- **Stage 6 (`styler`):** **Not required (N/A).** Every class below already exists in `src/css/index.css` or `src/css/utils.css`:
  - **Surfaces & alerts:** `.view-container`, `.card`, `.alert-error`, `.bg-primary`, `.bg-muted`
  - **Buttons:** `.button`, `.btn-primary`, `.btn-danger`, `.btn-muted`
  - **Typography & color utilities:** `.text-primary`, `.text-dark`, `.text-muted`, `.text-success`, `.text-error`, `.text-base`, `.text-lg`, `.text-xl`, `.text-2xl`, `.text-3xl`, `.font-bold`, `.font-semibold`, `.uppercase`, `.letter-spacing-2`, `.line-height-1`, `.text-center`
  - **Layout & spacing utilities:** `.flex`, `.flex-col`, `.items-center`, `.justify-between`, `.justify-center`, `.gap-2`, `.gap-3`, `.gap-4`, `.p-2`, `.p-3`, `.p-4`, `.p-6`, `.pb-2`, `.mt-2`, `.mt-4`, `.mb-2`, `.mb-4`, `.w-full`, `.shrink-0`, `.border-b`, `.overflow-x-auto`, `.animate-spin`
  - **Preserved existing classes:** `border-primary` and `mx-auto` on the Program Complete card are retained verbatim from `PlanDashboard.jsx` for zero visual drift.

---

## 4. Accessibility & User Interaction Acceptance Criteria

1. **Sync Status Banner (`SyncStatusBanner.tsx`):**
   - **AC-1:** When `isSyncPending` is `true` and `isSyncFailed` is `false`, renders a polite status container (`role="status"`, `aria-live="polite"`) with a decorative spinner (`aria-hidden="true"`) and `pendingMessage`; renders no `role="alert"` and no `"Retry Sync"` button.
   - **AC-2:** When `isSyncFailed` is `true`, renders an alert container (`role="alert"`) displaying `error.message` (or `fallbackErrorMessage` if absent/blank) and a `<button type="button">` labeled `"Retry Sync"` that invokes `onRetrySync`.
   - **AC-3:** When both `isSyncFailed` and `isSyncPending` are `true`, renders ONLY the `role="alert"` error banner (never masks errors with loading state).
   - **AC-4:** When both are `false`, renders nothing (`null`).
   - **AC-5:** Optional `className` (e.g., `"mt-4"` in `PlanDashboardContent`, `"mb-4"` for future `ProfileScreen`) is applied cleanly alongside the base classes.

2. **Week Selection & Synchronization (`WeekSelector.tsx`, `dashboardHelpers.ts`, `PlanDashboard.tsx`):**
   - **AC-6:** On initial mount with a multi-week plan, selects the newest week (`WK N/total`) and exposes `aria-pressed="true"` on the active week button and `aria-pressed="false"` on all other week buttons.
   - **AC-7:** Clicking an earlier week updates the active week, closes any open day detail modal, and stays on that manually selected week across plan rehydration (new object references with identical `weeks.length`) and exercise swaps.
   - **AC-8:** When `plan.weeks.length` grows (e.g., `2 -> 3` or `null -> 2`), advances to the newest week and closes any open day modal.
   - **AC-9:** When `plan.weeks.length` shrinks, clamps to the newest valid week if the selected index is out of bounds, and stays on the selected week if still in bounds.
   - **AC-10:** When `plan` transitions to `weeks: []` (shows `"LOADING..."`) or `null` / `totalWeeks === 0` (shows `"NO DATA FOUND"`), any open modal closes and reloading a multi-week plan starts fresh on the newest week with no stale modal open.

3. **Completion, Check-in & Program Complete (`PlanDashboardContent.tsx`, `dashboardHelpers.ts`):**
   - **AC-11:** `isDayCompleted` matches canonical flat `WorkoutLogEntry` records by `weekNumber` + `dayName` (with `dayNumber` fallback when `dayName` is absent) and remains compatible with legacy nested `workout.*` entries.
   - **AC-12:** The `"CHECK-IN & GENERATE WEEK X"` button appears only on the last available week when `currentWeek.weekNumber < plan.totalWeeks`, is disabled until all days in `currentWeek.schedule` are completed, and opens `FeedbackModal` when enabled and clicked.
   - **AC-13:** When `currentWeek.weekNumber >= plan.totalWeeks`, renders `"PROGRAM COMPLETE"` instead of the next-week check-in CTA.
   - **AC-14:** Check-in submission failures display the error message in `PlanDashboardContent` without crashing or getting stuck in a loading state.

4. **Paused Workout Conflict & Exercise Swap (`PausedWorkoutModal.tsx`, `PlanDashboardContent.tsx`):**
   - **AC-15:** Starting a workout while a different day is paused in `activeWorkoutStore` opens `PausedWorkoutModal` (`role="dialog"`, `aria-modal="true"`, `aria-label="Workout In Progress"`) naming both the paused week/day and requested day.
   - **AC-16:** In `PausedWorkoutModal`, `"Cancel"` closes the modal without modifying storage or active workout; `"Resume Paused"` resumes the paused workout and navigates to `"active"`; `"Discard & Start"` clears the paused draft and starts the requested day.
   - **AC-17:** Opening `DayDetailModal` on an earlier week and swapping an exercise updates the plan immutably without jumping week tabs, keeps the modal open with the swapped exercise, and surfaces save failures into `DayDetailModal`'s `role="alert"` with working `"Retry"`.

---

## 5. Test Strategy & Trimming Plan

Follow `.memory/knowledge/testing.md` (colocated tests, node env for pure helpers, jsdom only for component tests, ~300 LOC soft cap per file, `it.each(...)` and compact fixtures, role/label/text queries only).

1. **`src/features/dashboard/dashboardHelpers.test.ts`** (Node env, ~90–115 LOC):
   - `isDayCompleted`: compact `it.each(...)` table covering flat match, wrong week, wrong day name, legacy nested `workout.*` match, `dayNumber` fallback match/mismatch, and empty/nullish workouts.
   - `resolveDashboardSelection`: compact `it.each(...)` table covering `weeksLength <= 0`, `null` selection (latest week), unchanged length preserving week & day modal, growth advancing & closing modal, out-of-bounds shrink clamping & closing modal, and in-bounds shrink staying put.

2. **`src/components/ui/SyncStatusBanner.test.tsx`** (`// @vitest-environment jsdom`, ~80–105 LOC):
   - Covers AC-1 through AC-5: idle renders nothing, pending renders `role="status"` with default and custom `pendingMessage`, failed renders `role="alert"` with `error.message` and fallback message + `Retry Sync` click handler, error precedence when both flags are `true`, and `className` forwarding (`mt-4`, `mb-4`).

3. **`src/features/dashboard/PlanDashboard.test.tsx`** (`// @vitest-environment jsdom`, target ~300–350 LOC — trimmed down from 743 LOC in `PlanDashboard.test.jsx`):
   - **Trimming techniques:**
     - Replace separate `makeTwoDayPlan` + `makeMultiWeekPlan` with one compact `makePlan(weekCount = 1, totalWeeks = 4)` factory.
     - Add tiny `makeWorkout(dayName, dayNumber, { legacy })` and `expectWeekPressed(pressed, unpressed)` helpers to eliminate repetitive multi-line fixture literals and assertion blocks.
     - Collapse flat full / flat partial / legacy nested completion scenarios into one `it.each(...)` test.
     - Keep `StatefulDashboardHarness` compact for the two immutable swap end-to-end tests.
   - **Preserved behavioral coverage (zero coverage regression):**
     - Completion badges (`[DONE]`) + check-in button gating (flat full, flat partial, legacy nested) + `PROGRAM COMPLETE` state.
     - Paused workout conflict modal flow (`Cancel`, `Resume Paused`, `Discard & Start`).
     - Week tab selection & non-jumping updates (initial mount, manual earlier week across rehydration, growth `2 -> 3` and `null -> 2`, shrink out-of-bounds vs in-bounds, `weeks: []` -> `null` -> reload closing stale modal).
     - End-to-end immutable exercise swap in earlier week (frozen plan preserved, no tab jump, updated exercise & swap toggle) and swap failure + `Retry` recovery.
     - Cloud sync banner integration in `PlanDashboard` (loading `role="status"` vs error `role="alert"` + `Retry Sync`).

---

## 6. Legacy Files to Delete (ADR-001)

Per `.memory/projects/decisions/001-file-deletions-handled-by-human.md`, subagents must **not** fail or work around missing file-deletion tools. After creating the replacement `.ts`/`.tsx` files, `implementer` and `tester` must report the exact superseded paths below in their `HANDOFF` block so the orchestrator / primary agent / human deletes them before downstream verification gates:

- `src/features/dashboard/PlanDashboard.jsx` (superseded by `PlanDashboard.tsx`, `PlanDashboardContent.tsx`, `WeekSelector.tsx`, `PausedWorkoutModal.tsx`, `dashboardHelpers.ts`)
- `src/features/dashboard/PlanDashboard.test.jsx` (superseded by `PlanDashboard.test.tsx`, `dashboardHelpers.test.ts`, `src/components/ui/SyncStatusBanner.test.tsx`)

### Explicitly Untouched Files (Deferred to Later Phase 4 Groups)
- `src/components/screens/ProfileScreen.jsx` (will adopt `SyncStatusBanner` with `className="mb-4"` in Phase 4 Group 2)
- `src/features/dashboard/Schedule.jsx` (converted in a later Phase 4 group)
- `src/features/workout/DayDetailModal.tsx` and `src/features/workout/FeedbackModal.tsx` (already `.tsx` from Phase 3)
