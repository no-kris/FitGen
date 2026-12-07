# Phase 3 Group 2 Specification — Active Workout Flow & `useWorkout` TypeScript Refactor

- **Run ID:** `phase3-group2-active-workout-2026-12-03`
- **Baseline:** branch `iphone` @ `9ab55ad3d513f83a0b246fca0acf96370387dad2` (clean tree, immediately after Phase 3 Group 1 `src/features/workout/workoutSessionReducer.ts`)
- **Plan Reference:** `MODULARIZATION_TS_PLAN.md` — Phase 3 (Group 2 only)

---

## 1. Overview & Guardrails

### Scoped Objective (Phase 3 Group 2 ONLY)
1. Refactor and convert `src/hooks/useWorkout.js` -> `src/hooks/useWorkout.ts` to coordinate persistence (`activeWorkoutStore` + canonical `DataContext` writes) around `src/features/workout/workoutSessionReducer.ts`, eliminating the duplicated `syncSavedLogsWithDay` helper and ensuring zero legacy `userData`/`isSynced` fallback branches exist.
2. Refactor and convert the active-workout UI components to TypeScript:
   - `src/features/workout/ActiveWorkout.jsx` -> `src/features/workout/ActiveWorkout.tsx`
   - `src/features/workout/WorkoutCard.jsx` -> `src/features/workout/WorkoutCard.tsx`
   - `src/features/workout/RestTimer.jsx` -> `src/features/workout/RestTimer.tsx`
   Wire `src/features/workout/workoutSessionReducer.ts` so all active-workout session state transitions (initialization/resume, set editing/toggling/adding/removing, rest timer start/dismiss, finish request/success/error, and discard) live in the pure reducer rather than scattered `useState`/`useEffect`/`useRef` mutations across `ActiveWorkout` and `WorkoutCard`.
3. Trim and convert `src/hooks/useWorkout.test.jsx` (~862 LOC) into concise, behavior-focused `src/hooks/useWorkout.test.tsx` (~300–380 LOC) and convert/update `ActiveWorkout.test.tsx`, `WorkoutCard.test.tsx`, and `RestTimer.test.tsx`.

### Explicitly Out of Scope (Deferred to Phase 3 Group 3 / Phase 4)
- `src/features/workout/DayDetailModal.jsx` and `ExerciseAlternativeList.tsx` (Phase 3 Group 3)
- `src/features/workout/FeedbackModal.jsx` (Phase 3 Group 3)
- Marking Phase 3 `Done` in `MODULARIZATION_TS_PLAN.md` (Phase 3 Group 3)
- Converting `src/views.js`, `src/App.jsx`, `src/features/dashboard/PlanDashboard.jsx`, or `src/components/ui/*` (Phase 4)

### Guardrails Confirmation
- **Zero persisted data-shape changes:** `fitgen:active:v1` (`ActiveWorkoutDraft`), `users/{uid}/workouts/{id}` (`WorkoutLogPayload` / `WorkoutLogEntry`), and `users/{uid}` (`WorkoutPlan`) schemas remain 100% identical to existing runtime shapes.
- **Canonical `DataContext` only:** `useWorkout.ts` and `ActiveWorkout.tsx` consume only canonical `DataContext` fields (`profile`, `plan`, `workouts`, `status`, `activeWorkout`, `updatePlan`, `addWorkout`, `setView`, `setActiveWorkout`). No legacy `userData`/`isSynced`/`syncError` branches.
- **Lightweight TypeScript only:** Plain `interface` and `type` definitions for domain types, props, and hook return values; no deep generics or over-typed mocks.
- **CSS / Styling (Stage 6 `styler` SKIPPED):** Zero CSS rules, design tokens, or visual class changes are required. Every existing semantic/utility class from `src/css/index.css` and `src/css/utils.css` is preserved verbatim. **Stage 6 (`styler`) is not needed and MUST be skipped.**

---

## 2. File Plan & Legacy File Deletions

### Stage 3 (`tester`) — Test Files
| Action | Path | Notes |
| --- | --- | --- |
| **Create** | `src/hooks/useWorkout.test.tsx` | Trimmed, behavior-focused (~300–380 LOC), compact fixtures, `it.each(...)` sync-guard table, plus reducer-backed persistence coordinator tests |
| **Create** | `src/features/workout/ActiveWorkout.test.tsx` | All existing scenarios + exit/save/discard, null-workout guard, accessible controls, reducer-backed set & rest flow (~280–340 LOC) |
| **Create** | `src/features/workout/WorkoutCard.test.tsx` | Reducer-backed rest timer parsing (`it.each`), callback delegation, haptics, and accessibility assertions (~150–180 LOC) |
| **Create** | `src/features/workout/RestTimer.test.tsx` | Existing countdown/parsing tests + `+30 Seconds`, `Skip Rest`, callback-ref stability across re-renders, Capacitor `KeepAwake` error resilience, dialog semantics (~110–140 LOC) |
| **Delete** | `src/hooks/useWorkout.test.jsx` | Replaced by `src/hooks/useWorkout.test.tsx` |
| **Delete** | `src/features/workout/ActiveWorkout.test.jsx` | Replaced by `src/features/workout/ActiveWorkout.test.tsx` |
| **Delete** | `src/features/workout/WorkoutCard.test.jsx` | Replaced by `src/features/workout/WorkoutCard.test.tsx` |
| **Delete** | `src/features/workout/RestTimer.test.jsx` | Replaced by `src/features/workout/RestTimer.test.tsx` |

### Stage 5 (`implementer`) — Production Files
| Action | Path | Target Size |
| --- | --- | --- |
| **Create** | `src/hooks/useWorkout.ts` | ~220–245 LOC |
| **Create** | `src/features/workout/ActiveWorkout.tsx` | ~165–190 LOC |
| **Create** | `src/features/workout/WorkoutCard.tsx` | ~120–140 LOC |
| **Create** | `src/features/workout/RestTimer.tsx` | ~80–95 LOC |
| **Delete** | `src/hooks/useWorkout.js` | Replaced by `src/hooks/useWorkout.ts` |
| **Delete** | `src/features/workout/ActiveWorkout.jsx` | Replaced by `src/features/workout/ActiveWorkout.tsx` |
| **Delete** | `src/features/workout/WorkoutCard.jsx` | Replaced by `src/features/workout/WorkoutCard.tsx` |
| **Delete** | `src/features/workout/RestTimer.jsx` | Replaced by `src/features/workout/RestTimer.tsx` |

### Unchanged / Reused Verbatim
- `src/features/workout/workoutSessionReducer.ts` — **reused verbatim**, no edits required.
- `src/features/workout/workoutSessionReducer.test.ts` — **reused verbatim**.
- `src/services/storage/activeWorkoutStore.ts`, `src/context/DataContext.ts`, `src/context/AuthContext.ts`, `src/types/*`.
- All callers (`src/views.js`, `src/App.jsx`, `src/App.test.jsx`, `src/features/dashboard/PlanDashboard.jsx`, `src/features/dashboard/PlanDashboard.test.jsx`) already use extensionless imports and require **zero edits**.
- `src/components/ui/Button.jsx`, `TextInput.jsx`, `Modal.jsx`, and `src/css/*` — **unchanged**.

---

## 3. Architecture & State Ownership

### Module Boundaries
```text
workoutSessionReducer.ts (pure domain state machine — reused verbatim)
  ├── owns: status ("idle" | "active" | "finishing"), workout, logs,
  │         committed elapsed, activeRest, saveError
  ├── owns: createInitialExerciseLogs, syncSavedLogsWithDay,
  │         initWorkoutSessionState, buildActiveWorkoutDraft, sanitizeNumericInput
  └── has ZERO React, storage, or network dependencies

useWorkout.ts (persistence & workflow coordinator hook)
  ├── imports syncSavedLogsWithDay & buildActiveWorkoutDraft from workoutSessionReducer
  ├── owns ALL activeWorkoutStore reads/writes/clears (components never touch storage)
  ├── owns cloud sync guards (assertCloudSynced -> distinct loading vs error throws)
  ├── owns DataContext writes (updatePlan, addWorkout, setActiveWorkout, setView)
  ├── owns synchronous double-finish guard (isFinishingRef)
  └── does NOT run timers or hold active-session reducer state
      (safe for PlanDashboard and ActiveWorkout to both call useWorkout())

ActiveWorkout.tsx (active session container)
  ├── mounts useReducer(workoutSessionReducer, activeWorkout, initWorkoutSessionState)
  ├── keeps only 2 independent UI states:
  │     1. elapsed: number (1-second wall-clock display tick; passed to reducer/draft)
  │     2. confirmModal: WorkoutConfirmModalType | null ("exit" | "finish" | null)
  ├── keeps only 2 refs:
  │     1. elapsedRef (latest elapsed seconds for timer resume & finish snapshot)
  │     2. isSubmittingRef (synchronous double-tap guard before React re-renders)
  ├── runs 2 effects gated on session.status === "active":
  │     1. 1s wall-clock timer interval (stops on "finishing" and "idle")
  │     2. auto-save draft via useWorkout().handleSaveWorkoutDraft(session, elapsed)
  └── delegates all persistence/navigation to useWorkout() (no activeWorkoutStore or VIEWS import)

WorkoutCard.tsx (stateless presentational exercise list)
  ├── ZERO useState, ZERO array-copying logic, ZERO parseRestSeconds import
  ├── renders exercises and sets from props; dispatches 1:1 domain callbacks
  ├── triggers optional Capacitor Haptics.vibrate({ duration: 1000 }) inside try/catch
  └── mounts <RestTimer> when activeRest?.exerciseIndex === exerciseIndex

RestTimer.tsx (self-contained countdown overlay)
  ├── owns countdown display state (timeLeft) & endTimeRef initialized inside useEffect
  ├── stores onRestComplete in a ref so parent timer ticks never tear down interval / KeepAwake
  └── wraps KeepAwake.keepAwake() / KeepAwake.allowSleep() safely for web environments
```

### Why `workoutSessionReducer.ts` Needs Zero Changes
- `initWorkoutSessionState(activeWorkout)` handles `null` (`status: "idle"`), fresh workouts (`START_WORKOUT`), and resumed workouts with saved logs or `elapsed > 0` (`RESUME_WORKOUT`).
- `buildActiveWorkoutDraft(state, elapsedOverride)` accepts the live 1s `elapsed` value without needing a per-second `TICK` action.
- `FINISH_REQUEST` accepts `elapsed`, transitions `status: "active" -> "finishing"`, clears `activeRest` and `saveError`.
- `FINISH_SUCCESS` resets to `INITIAL_WORKOUT_SESSION_STATE` (`status: "idle"`, `workout: null`), which naturally halts both the timer and auto-save effects without needing a separate `hasFinishedRef`.
- `FINISH_ERROR` returns to `status: "active"` with `workout`, `logs`, and `elapsed` intact and `saveError` populated (defaulting to `DEFAULT_FINISH_ERROR_MESSAGE`).
- `DISCARD_WORKOUT` resets to `INITIAL_WORKOUT_SESSION_STATE` (`status: "idle"`), preventing any post-discard auto-save before unmount.

---

## 4. Exact Types, Signatures & Contracts

### 4.1 `src/hooks/useWorkout.ts`

#### Exported Constants & Types
```ts
export const SYNC_PENDING_ERROR =
  "Still syncing your data from the cloud. Please try again in a moment.";

export const SYNC_FAILED_ERROR =
  "Cloud sync failed. Please retry sync before saving changes.";

export type StartWorkoutResult =
  | { status: "started" }
  | { status: "resumed" }
  | {
      status: "conflict";
      pausedWorkout: ActiveWorkoutDraft;
      requestedDay: ActiveWorkoutSession;
    };

export interface FinishWorkoutInput {
  workout?: Partial<ActiveWorkoutSession> | null;
  weekNumber?: number;
  dayNumber?: number | null;
  dayName?: string;
  focus?: string;
  logs?: ExerciseLog[];
  duration?: number;
}

export interface UseWorkoutResult {
  handleGenerateNextWeek: (feedback?: string | null) => Promise<WorkoutPlan>;
  handleReplaceExercise: (
    weekIndex: number,
    dayIndex: number,
    exerciseIndex: number,
    newExerciseName: string
  ) => Promise<WorkoutPlan>;
  handleStartWorkout: (day: ActiveWorkoutSession) => StartWorkoutResult;
  handleResumePausedWorkout: (
    pausedWorkout: ActiveWorkoutDraft | null | undefined
  ) => boolean;
  handleDiscardAndStartWorkout: (day: ActiveWorkoutSession) => void;
  handleSaveWorkoutDraft: (
    session: WorkoutSessionState,
    elapsedOverride?: number
  ) => ActiveWorkoutDraft | null;
  handlePauseWorkout: (
    session: WorkoutSessionState,
    elapsedOverride?: number
  ) => ActiveWorkoutDraft | null;
  handleDiscardActiveWorkout: () => void;
  handleFinishWorkout: (
    log: FinishWorkoutInput
  ) => Promise<WorkoutLogEntry | null>;
}

export function useWorkout(): UseWorkoutResult;
```

#### Behavioral Contracts
1. **Cloud Sync Guard (`assertCloudSynced`)**:
   - If `!user`: allow write (unauthenticated local mode).
   - If `status === "error"`: throw `new Error(SYNC_FAILED_ERROR)`.
   - If `status === "loading"`: throw `new Error(SYNC_PENDING_ERROR)`.
   - Called at the start of `handleGenerateNextWeek`, `handleReplaceExercise`, and `handleFinishWorkout` (after the synchronous `isFinishingRef` check).
2. **`handleGenerateNextWeek(feedback)`**:
   - Calls `assertCloudSynced()`.
   - Calls `generateNextWeekPlan(profile, plan, workouts, feedback)`.
   - Merges `result.weeks[0]` into `plan`, preserving fallback `result.programName || plan.programName` and `result.description || plan.description`.
   - Awaits `updatePlan(newWeekPlan)` before calling `setView(VIEWS.PLAN as AppView)`. Returns `newWeekPlan`. Rethrows errors without switching view.
3. **`handleReplaceExercise(weekIndex, dayIndex, exerciseIndex, newExerciseName)`**:
   - Calls `assertCloudSynced()`.
   - Immutably swaps exercise name at `(weekIndex, dayIndex, exerciseIndex)` and updates `alternatives` (`[...currentAlternatives.filter((alt) => alt !== newExerciseName), exercise.name]`, initializing `currentAlternatives` to `[]` if missing).
   - Awaits `updatePlan(newPlan)` and returns `newPlan`. Rethrows errors.
4. **`handleStartWorkout(day)`**:
   - Loads draft via `activeWorkoutStore.load()`.
   - No saved draft -> `setActiveWorkout(day)`, `setView(VIEWS.ACTIVE as AppView)`, returns `{ status: "started" }`.
   - `activeWorkoutStore.matchesDay(saved, day)` -> reconciles logs via `syncSavedLogsWithDay(saved.logs, day)` imported from `workoutSessionReducer.ts`; sets `activeWorkout` to `{ ...day, ...(syncedLogs ? { logs: syncedLogs } : {}), elapsed: saved.elapsed }`, sets view to `VIEWS.ACTIVE`, returns `{ status: "resumed" }`.
   - Otherwise -> returns `{ status: "conflict", pausedWorkout: saved, requestedDay: day }` without mutating state or view.
5. **`handleResumePausedWorkout(pausedWorkout)`**:
   - Resolves matching day from `plan?.weeks` using `activeWorkoutStore.matchesDay`, falling back to `pausedWorkout?.workout` (preserving `weekNumber`).
   - If unresolvable -> calls `activeWorkoutStore.clear()` and returns `false`.
   - Otherwise reconciles logs via `syncSavedLogsWithDay(pausedWorkout.logs, targetDay)`, calls `setActiveWorkout({ ...targetDay, ...(syncedLogs ? { logs: syncedLogs } : {}), elapsed: pausedWorkout.elapsed ?? 0 })`, `setView(VIEWS.ACTIVE as AppView)`, returns `true`.
6. **`handleDiscardAndStartWorkout(day)`**:
   - Calls `activeWorkoutStore.clear()`, `setActiveWorkout(day)`, `setView(VIEWS.ACTIVE as AppView)`.
7. **`handleSaveWorkoutDraft(session, elapsedOverride?)`** *(wrapped in `useCallback(..., [])`)*:
   - Computes `const draft = buildActiveWorkoutDraft(session, elapsedOverride)`.
   - If `draft` is non-null, persists via `activeWorkoutStore.save(draft)`.
   - Returns `draft` (or `null` when `session.workout` is `null`).
8. **`handlePauseWorkout(session, elapsedOverride?)`** *(wrapped in `useCallback`)*:
   - Calls `const draft = handleSaveWorkoutDraft(session, elapsedOverride)`.
   - Calls `setView(VIEWS.PLAN as AppView)`.
   - Returns `draft`.
9. **`handleDiscardActiveWorkout()`** *(wrapped in `useCallback`)*:
   - Calls `activeWorkoutStore.clear()`, `setActiveWorkout(null)`, `setView(VIEWS.PLAN as AppView)`.
10. **`handleFinishWorkout(log)`**:
    - If `isFinishingRef.current` -> returns `null` immediately (synchronous double-submit guard).
    - Calls `assertCloudSynced()`.
    - Sets `isFinishingRef.current = true`; in `try`:
      - Builds the exact 7-field `WorkoutLogPayload`: `{ weekNumber, dayNumber, dayName, focus, logs, duration, completedAt: new Date().toISOString() }`.
      - Awaits `addWorkout(workoutPayload)`.
      - Only after `addWorkout` resolves: calls `activeWorkoutStore.clear()`, `setActiveWorkout(null)`, `setView(VIEWS.LOGS as AppView)`, returns `savedEntry`.
    - In `finally`: resets `isFinishingRef.current = false`.
11. **Untyped `VIEWS` interop note**: Because `src/views.js` remains `.js` until Phase 4, cast `VIEWS.PLAN as AppView`, `VIEWS.ACTIVE as AppView`, and `VIEWS.LOGS as AppView` when calling `setView` so `npm run typecheck` passes with zero edits to `src/views.js`.

---

### 4.2 `src/features/workout/ActiveWorkout.tsx`

#### Signature & State
```ts
export default function ActiveWorkout(): ReactElement | null;
```
- **Context / Hook consumption:**
  - `const { activeWorkout: workout } = useDataContext();`
  - `const { handleFinishWorkout, handleSaveWorkoutDraft, handlePauseWorkout, handleDiscardActiveWorkout } = useWorkout();`
- **State:**
  - `const [session, dispatch] = useReducer(workoutSessionReducer, workout, initWorkoutSessionState);`
  - `const [elapsed, setElapsed] = useState<number>(() => session.elapsed);`
  - `const [confirmModal, setConfirmModal] = useState<WorkoutConfirmModalType | null>(null);`
  - Derived: `const isSaving = session.status === "finishing";`
- **Refs:**
  - `const elapsedRef = useRef<number>(session.elapsed);`
  - `const isSubmittingRef = useRef<boolean>(false);`
- **Effects (both lint-clean under `react-hooks/purity`, `react-hooks/refs`, and `react-hooks/set-state-in-effect`):**
  1. **Elapsed wall-clock timer:**
     - Runs only when `session.status === "active"`.
     - Computes `const startTime = Date.now() - elapsedRef.current * 1000;` inside the effect.
     - Updates `elapsedRef.current` and `setElapsed` every `1000ms`; cleans up interval on unmount or status change (`"finishing"` / `"idle"`).
  2. **Auto-save draft:**
     - Runs only when `session.status === "active"`.
     - Calls `handleSaveWorkoutDraft(session, elapsed)`.
     - Stops automatically during `"finishing"` and after `FINISH_SUCCESS` / `DISCARD_WORKOUT` (`status === "idle"`), so timer ticks can never resurrect a finished or discarded draft.
- **Null / Idle Render Guard:**
  - If `!session.workout`, return `null` (prevents crashing if `activeWorkout` is `null` or after `FINISH_SUCCESS` / `DISCARD_WORKOUT` before parent unmounts).
- **Handlers:**
  - `handleSaveProgress`: calls `handlePauseWorkout(session, elapsedRef.current)`.
  - `handleDiscard`: dispatches `{ type: "DISCARD_WORKOUT" }` and calls `handleDiscardActiveWorkout()`.
  - `handleConfirmFinish`:
    - Guards `if (isSubmittingRef.current || session.status !== "active" || !session.workout) return;`.
    - Sets `isSubmittingRef.current = true`; captures `const finalElapsed = elapsedRef.current`.
    - Dispatches `{ type: "FINISH_REQUEST", elapsed: finalElapsed }`.
    - Awaits `handleFinishWorkout({ workout: session.workout, logs: session.logs, duration: finalElapsed })`.
    - On truthy `saved`: dispatches `{ type: "FINISH_SUCCESS" }`, calls `setConfirmModal(null)`.
    - On falsy `saved`: dispatches `{ type: "FINISH_ERROR" }` (defensive guard against stuck `"finishing"` state).
    - On error: extracts message (`error instanceof Error && error.message ? error.message : DEFAULT_FINISH_ERROR_MESSAGE`) and dispatches `{ type: "FINISH_ERROR", error: message }`.
    - `finally`: `isSubmittingRef.current = false`.
  - 1:1 `WorkoutCard` callbacks dispatching `UPDATE_SET`, `TOGGLE_SET_COMPLETE`, `ADD_SET`, `REMOVE_SET`, `START_REST`, `DISMISS_REST`.
- **Distinct Loading vs. Error UI States & Preserved Markup/Classes:**
  - Header sticky bar: Exit `<Button>` (`aria-label="Exit workout"`, `disabled={isSaving}`), timer `formatTimer(elapsed)`, `FINISH` `<Button>` (`disabled={isSaving}`, `aria-busy={isSaving}`).
  - Inline error alert (when `session.saveError && !confirmModal`): `<div role="alert" className="alert-error flex items-center justify-between gap-3">` showing `session.saveError` and a `"Retry"` button calling `handleConfirmFinish`.
  - Confirmation `<Modal>` (`title="Confirm Action"`):
    - Prevents closing while `isSaving`.
    - `"exit"` prompt (`"Save progress?"`): `Cancel`, `Save` (`handleSaveProgress`), `Discard` (`handleDiscard`).
    - `"finish"` prompt (`"Finished workout?"`): renders `<div role="alert" className="alert-error text-lg font-bold">{session.saveError}</div>` when `session.saveError` is set; primary action renders `<Loader2 className="animate-spin" size={16} aria-hidden="true" /> Saving...` (`disabled={isSaving}`, `aria-busy={isSaving}`) while saving, `"Retry"` when `session.saveError` is set, or `"Finish"` otherwise.
  - All existing CSS classes are preserved verbatim.

---

### 4.3 `src/features/workout/WorkoutCard.tsx`

#### Props Interface
```ts
export interface WorkoutCardProps {
  workout: Pick<ActiveWorkoutSession, "exercises">;
  logs: ExerciseLog[];
  activeRest: ActiveRestState | null;
  onUpdateSet: (
    exerciseIndex: number,
    setIndex: number,
    field: SetLogEditableField,
    value: string
  ) => void;
  onToggleSet: (exerciseIndex: number, setIndex: number) => void;
  onAddSet: (exerciseIndex: number) => void;
  onRemoveSet: (exerciseIndex: number, setIndex: number) => void;
  onStartRest: (exerciseIndex: number) => void;
  onDismissRest: () => void;
}

export default function WorkoutCard(props: WorkoutCardProps): ReactElement;
```
*(Wrap the mapped list in a `<>...</>` fragment so the TypeScript return type is a standard `ReactElement`.)*

#### Behavior, Accessibility & Untyped Primitive Interop
- Pure presentational component: zero `useState`, zero `parseRestSeconds` import, zero local log-array cloning.
- `triggerHaptic()` calls `Haptics.vibrate({ duration: 1000 })` inside `try/catch` (ignoring errors when haptics is unavailable on web; if it returns a rejected promise, handle via `Promise.resolve(Haptics.vibrate({ duration: 1000 })).catch(() => {})` inside `try/catch`).
- For each exercise (`exercise`, `exerciseIndex`):
  - Renders existing `.card` markup and CSS classes verbatim (`exercise.name`, `exercise.sets x exercise.reps`, `/ exercise.rest REST`, optional `exercise.notes`).
  - For each set (`set`, `setIndex`) in `logs[exerciseIndex]?.sets`:
    - Weight `<TextInput>`: passes `id={`exercise-${exerciseIndex}-set-${setIndex}-weight`}`, `label={undefined}` (satisfies untyped `TextInput.jsx` parameter inference cleanly with no rendered `<label>`), `type="text"`, `inputMode="decimal"`, `placeholder="WEIGHT"`, `aria-label={`Set ${setIndex + 1} weight for ${exercise.name}`}`, `value={set.weight}`, `onChange={(e) => onUpdateSet(exerciseIndex, setIndex, "weight", e.target.value)}`.
    - Reps `<TextInput>`: passes `id={`exercise-${exerciseIndex}-set-${setIndex}-reps`}`, `label={undefined}`, `type="text"`, `inputMode="numeric"`, `placeholder="REPS"`, `aria-label={`Set ${setIndex + 1} reps for ${exercise.name}`}`, `value={set.reps}`, `onChange={(e) => onUpdateSet(exerciseIndex, setIndex, "reps", e.target.value)}`.
    - Complete toggle `<Button>`: passes `text=""` (satisfies untyped `Button.jsx` parameter inference), `Icon={Check}`, `iconSize={16}`, `aria-label={set.completed ? `Mark set ${setIndex + 1} incomplete for ${exercise.name}` : `Complete set ${setIndex + 1} for ${exercise.name}`}`, `aria-pressed={set.completed}`, `onClick={() => { onToggleSet(exerciseIndex, setIndex); if (!set.completed) { onStartRest(exerciseIndex); } }}`.
    - Delete `<Button>` (rendered only when `!set.completed`): passes `text=""`, `Icon={Trash}`, `iconSize={16}`, `aria-label={`Remove set ${setIndex + 1} for ${exercise.name}`}`, `onClick={() => onRemoveSet(exerciseIndex, setIndex)}`.
  - `ADD SET` `<Button>`: passes `text="ADD SET"`, `Icon={PlusCircle}`, `iconSize={16}`, `onClick={() => onAddSet(exerciseIndex)}`.
  - When `activeRest?.exerciseIndex === exerciseIndex`:
    - Renders `<RestTimer restTime={activeRest.durationSeconds} onRestComplete={() => { triggerHaptic(); onDismissRest(); }} />`.

---

### 4.4 `src/features/workout/RestTimer.tsx`

#### Props Interface
```ts
export interface RestTimerProps {
  restTime?: number | string | null;
  onRestComplete: () => void;
}

export default function RestTimer(props: RestTimerProps): ReactElement;
```

#### Behavior, Refs & Accessibility
- Normalizes duration via `const initialRestTime = parseRestSeconds(restTime);`.
- `const [timeLeft, setTimeLeft] = useState<number>(initialRestTime);`
- `const endTimeRef = useRef<number | null>(null);` — **no `Date.now()` in render**, **no `eslint-disable`** needed!
- `const onRestCompleteRef = useRef<() => void>(onRestComplete);` synced in `useEffect(() => { onRestCompleteRef.current = onRestComplete; }, [onRestComplete]);`.
- Main timer `useEffect(..., [initialRestTime])`:
  - Sets `endTimeRef.current = Date.now() + initialRestTime * 1000;`.
  - Calls `KeepAwake.keepAwake()` inside a safe helper (`try { void Promise.resolve(KeepAwake.keepAwake()).catch(() => {}); } catch { /* ignore on web */ }`).
  - Runs 100ms `setInterval` computing `secondsRemaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000))`; updates `setTimeLeft(secondsRemaining)`; when `secondsRemaining <= 0`, clears interval and calls `onRestCompleteRef.current()`.
  - Cleanup clears interval and calls `KeepAwake.allowSleep()` via the same safe try/catch helper.
  - Because `onRestComplete` is read via `onRestCompleteRef`, re-renders with a fresh callback identity (e.g., every 1s parent workout timer tick) do **not** reset the interval or churn `KeepAwake`.
- `handleAddTime`: adds `30_000`ms to `endTimeRef.current` (falling back to `now + timeLeft * 1000` if null) and updates `timeLeft` immediately.
- `handleSkipRest`: calls `onRestCompleteRef.current()`.
- Accessibility & preserved classes:
  - Root overlay: `<div className="rest-timer-overlay" role="dialog" aria-modal="true" aria-label="Rest timer">`.
  - Decorative `<Clock size={48} className="animate-spin mb-2 text-primary" aria-hidden="true" />`.
  - Preserves `"Resting"`, `formatTimer(timeLeft)`, `"Skip Rest"`, `"+30 Seconds"`, and all CSS classes verbatim.

---

## 5. Test Plan (Stage 3) & Red Proof Strategy

### 5.1 `src/hooks/useWorkout.test.tsx` (deletes `useWorkout.test.jsx`, target ~300–380 LOC)
- **Compact test harness:** Single `makePlan()`, `makeDay()`, `makeDraft()`, `createDeferred<T>()`, and `renderUseWorkout(overrides)` helper wrapping `AuthContext.Provider` + `DataContext.Provider` (canonical fields only).
- **Consolidated sync-guard table (`it.each`):**
  - Matrix of `{ status: "loading", expectedError: SYNC_PENDING_ERROR }` and `{ status: "error", expectedError: SYNC_FAILED_ERROR }` covering `handleFinishWorkout`, `handleGenerateNextWeek`, and `handleReplaceExercise` — asserting the exact error message, zero `addWorkout`/`updatePlan`/`generateNextWeekPlan`/`setView`/`setActiveWorkout` calls, and preserved `fitgen:active:v1`.
- **Preserved scenarios:**
  - `handleGenerateNextWeek`: fallback `programName`/`description`, awaits `updatePlan` before `setView("plan")`, reads canonical `profile`/`plan`/`workouts`, rethrows on failure without changing view.
  - `handleReplaceExercise`: immutable swap, initializes missing `alternatives`, awaits `updatePlan`, rethrows on failure.
  - `handleFinishWorkout`: builds lean 7-field `WorkoutLogPayload` with ISO `completedAt`, clears `fitgen:active:v1` + `fitgen-active`, calls `setActiveWorkout(null)` + `setView("logs")` only after resolve; synchronous double-finish guard returns `null` and calls `addWorkout` once; preserves storage/state/view on failure and succeeds on retry.
  - Paused workout flow: `handleStartWorkout` fresh start (`"started"`), same-day resume with swapped exercise names & missing-exercise set-count synthesis (`"AMRAP"` -> 3, `-1` -> 3, `"3-4"` -> 4), same-day resume tolerating missing `saved.logs`, different-day `"conflict"`, `handleResumePausedWorkout` (plan match, fallback to `pausedWorkout.workout`, and unresolvable cleanup returning `false`), and `handleDiscardAndStartWorkout` clearing both keys.
- **New reducer-backed persistence tests:**
  - `handleSaveWorkoutDraft(session, elapsedOverride?)` persists `ActiveWorkoutDraft` to `fitgen:active:v1`, removes legacy `fitgen-active`, and returns `null` without writing for idle sessions.
  - `handlePauseWorkout(session, elapsedOverride?)` persists draft and calls `setView("plan")`.
  - `handleDiscardActiveWorkout()` clears both active storage keys, calls `setActiveWorkout(null)`, and calls `setView("plan")`.
- **Red Proof on baseline `useWorkout.js`:** Fails cleanly because baseline `useWorkout.js` does not return `handleSaveWorkoutDraft`, `handlePauseWorkout`, or `handleDiscardActiveWorkout` (`undefined` is not a function).

### 5.2 `src/features/workout/ActiveWorkout.test.tsx` (deletes `ActiveWorkout.test.jsx`, target ~280–340 LOC)
- **Preserved scenarios:**
  - Disables Finish (`aria-busy="true"`, spinner) and Exit while saving; clears storage, sets `activeWorkout(null)`, navigates to `"logs"` on resolve.
  - Ignores rapid synchronous double-tap on Finish (`addWorkout` called once).
  - Keeps workout & storage intact on save failure, displays `role="alert"` with Retry, succeeds on retry.
  - Does not re-save draft on timer tick after successful finish.
  - Initial set row count parsing `it.each` (`"AMRAP"`, `"3-4"`, `0`, `-2`, `undefined`, `2`).
- **New / strengthened scenarios:**
  - Exit -> Save persists edited logs and elapsed timer to `fitgen:active:v1` and calls `setView("plan")`.
  - Exit -> Discard clears `fitgen:active:v1`, calls `setActiveWorkout(null)` and `setView("plan")`, and does NOT re-save on subsequent timer ticks.
  - Null `activeWorkout` renders `null` without throwing.
  - End-to-end set editing (sanitizing non-digits), set completion launching `RestTimer`, and skipping rest dismissing it.
- **Red Proof on baseline `ActiveWorkout.jsx`:** Fails cleanly because baseline throws `TypeError` when `activeWorkout` is `null`, does not call `setActiveWorkout(null)` or stop timer auto-save on Discard, and lacks accessible names on set controls.

### 5.3 `src/features/workout/WorkoutCard.test.tsx` (deletes `WorkoutCard.test.jsx`, target ~150–180 LOC)
- **Reducer-backed rest timer integration (`it.each`):**
  - Mounts `WorkoutCard` inside a minimal `useReducer(workoutSessionReducer, workout, initWorkoutSessionState)` harness wired to the new callback props (`activeRest`, `onUpdateSet`, `onToggleSet`, `onAddSet`, `onRemoveSet`, `onStartRest`, `onDismissRest`).
  - Verifies `"2-3m"` -> `3:00` (180s), `"60-90s"` -> `1:30` (90s), `"N/A"` -> `1:30` (90s, no `NaN:NaN`), `"2 min 15 sec"` -> `2:15` (135s), and `restSeconds: 45` -> `0:45` (45s), dismissing on completion and invoking `Haptics.vibrate`.
  - Verifies uncompleting a completed set does NOT start a rest timer.
- **Direct callback & accessibility tests:**
  - Weight/reps inputs expose accessible names and invoke `onUpdateSet`.
  - Complete toggle exposes `aria-label` + `aria-pressed`, invokes `onToggleSet` (and `onStartRest` only when transitioning from incomplete to complete).
  - Delete button exposes `aria-label`, invokes `onRemoveSet`, and hides when `set.completed` is `true`.
  - `ADD SET` button invokes `onAddSet`.
- **Red Proof on baseline `WorkoutCard.jsx`:** Fails cleanly because baseline expects `setLogs` rather than the new reducer-driven callback props (throwing `TypeError: setLogs is not a function`) and lacks accessible names / `aria-pressed`.

### 5.4 `src/features/workout/RestTimer.test.tsx` (deletes `RestTimer.test.jsx`, target ~110–140 LOC)
- **Preserved scenarios:**
  - Counts down from `0:45` for `restTime={45}` and invokes `onRestComplete` once after 45s.
  - `it.each` invalid values (`NaN`, `0`, `"N/A"`, `-15`, `undefined`) normalize to `1:30`, never render `NaN:NaN`, complete after 90s.
  - Parses string `"2-3m"` into `3:00` and completes after 180s.
- **New scenarios:**
  - `+30 Seconds` extends countdown by 30s and delays `onRestComplete`.
  - `Skip Rest` invokes `onRestComplete` immediately.
  - Re-rendering with a new `onRestComplete` function identity does NOT re-invoke `KeepAwake.keepAwake()` or `KeepAwake.allowSleep()`, and still calls the latest callback when the timer completes.
  - Tolerates `KeepAwake.keepAwake()` / `KeepAwake.allowSleep()` throwing synchronously or rejecting (web fallback) without crashing.
  - Exposes `role="dialog"`, `aria-modal="true"`, `aria-label="Rest timer"`.
- **Red Proof on baseline `RestTimer.jsx`:** Fails cleanly because baseline re-runs `useEffect` (re-calling `KeepAwake`) whenever `onRestComplete` changes identity, crashes when `KeepAwake` throws, and lacks dialog ARIA attributes.

---

## 6. Acceptance Criteria

### For `tester` (Stage 3)
1. Create `src/hooks/useWorkout.test.tsx`, `src/features/workout/ActiveWorkout.test.tsx`, `src/features/workout/WorkoutCard.test.tsx`, and `src/features/workout/RestTimer.test.tsx` covering every scenario in Section 5.
2. Delete the 4 legacy `.test.jsx` files listed in Section 2.
3. Keep `src/hooks/useWorkout.test.tsx` concise (~300–380 LOC soft cap) with zero duplicated provider boilerplate and `it.each(...)` for sync guards.
4. Capture Red Proof showing all 4 new test suites fail legitimately against the baseline `.js`/`.jsx` files while unrelated suites remain unaffected.

### For `implementer` (Stage 5)
1. Create `src/hooks/useWorkout.ts`, `src/features/workout/ActiveWorkout.tsx`, `src/features/workout/WorkoutCard.tsx`, and `src/features/workout/RestTimer.tsx` conforming exactly to Sections 3 and 4.
2. Delete the 4 legacy `.js`/`.jsx` files listed in Section 2.
3. Reuse `src/features/workout/workoutSessionReducer.ts` verbatim (zero edits to Group 1's reducer or reducer tests).
4. Zero `activeWorkoutStore` or `parseSetsCount` imports in `ActiveWorkout.tsx`; zero `useState` or `parseRestSeconds` imports in `WorkoutCard.tsx`; zero `eslint-disable` comments in `RestTimer.tsx`; zero legacy `userData`/`isSynced` references anywhere.
5. Zero persisted data-shape changes (`fitgen:active:v1`, `users/{uid}/workouts/{id}`) and zero edits to CSS or out-of-scope Group 3/Phase 4 files.

### For `verifier` & `reviewer` (Stages 7–10)
1. `npx eslint src api tests` exits 0 (including all React 19 `eslint-plugin-react-hooks` rules and `typescript-eslint` rules).
2. `npm run typecheck` (`tsc --noEmit`) exits 0.
3. `npm test` exits 0 with all suites passing (including all 4 new `.test.tsx` files, `workoutSessionReducer.test.ts`, `PlanDashboard.test.jsx`, and `App.test.jsx`).
4. `npm run build` exits 0.
5. Diff audit confirms only the exact scoped Phase 3 Group 2 files were created/deleted, Stage 6 (`styler`) was properly skipped (no CSS edits), and `MODULARIZATION_TS_PLAN.md` remains untouched for Group 3.
