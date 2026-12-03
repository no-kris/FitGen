# Spec: Phase 3 Group 1 — Pure Active Workout State Machine (`workoutSessionReducer`)

## 1. Objective & Scope

Extract the active-workout session state machine into a single pure TypeScript module with direct unit tests, keeping zero React, storage, Firestore, or Capacitor dependencies.

### In Scope (Group 1)
- **Create** `src/features/workout/workoutSessionReducer.ts` (implementer).
- **Create** `src/features/workout/workoutSessionReducer.test.ts` (tester).

### Out of Scope (Deferred to Group 2 & Group 3)
- Do **not** edit `src/hooks/useWorkout.js`, `src/features/workout/ActiveWorkout.jsx`, `src/features/workout/WorkoutCard.jsx`, `src/features/workout/RestTimer.jsx`, `src/features/workout/DayDetailModal.jsx`, `src/features/workout/FeedbackModal.jsx`, or `src/types/*`.
- Zero changes to persisted Firestore (`users/{uid}/workouts/{id}`) or `localStorage` (`fitgen:active:v1`) schemas.

---

## 2. Module Dependencies & Purity Constraints

`src/features/workout/workoutSessionReducer.ts` MUST:
- Import **only** domain types from `../../types` (`ActiveWorkoutDraft`, `ActiveWorkoutSession`, `ExerciseLog`, `PlanDay`, `SetLog`) and pure parsers from `../../utils/parseSetsCount` (`parseSetsCount`) and `../../utils/parseRestSeconds` (`parseRestSeconds`, `parseStrictRestSeconds`).
- Contain **zero** React imports, **zero** `localStorage`/`activeWorkoutStore`/Firestore/Capacitor calls, and **zero** side effects (`Date.now()`, timers, logging).
- Use lightweight TypeScript only (plain `interface` and `type` declarations; no deep generics or complex utility types).
- Be strictly immutable: never mutate input `state`, `action`, `workout`, `logs`, `sets`, or `savedLogs`. Return the exact input `state` reference on no-op transitions.

---

## 3. Types & Constants

```ts
import type {
  ActiveWorkoutDraft,
  ActiveWorkoutSession,
  ExerciseLog,
  PlanDay,
  SetLog,
} from "../../types";

export type WorkoutSessionStatus = "idle" | "active" | "finishing";

export type SetLogEditableField = "weight" | "reps";

export interface ActiveRestState {
  exerciseIndex: number;
  durationSeconds: number;
}

export interface WorkoutSessionState {
  status: WorkoutSessionStatus;
  workout: ActiveWorkoutSession | null;
  logs: ExerciseLog[];
  elapsed: number;
  activeRest: ActiveRestState | null;
  saveError: string | null;
}

export type WorkoutAction =
  | {
      type: "START_WORKOUT";
      workout: ActiveWorkoutSession;
    }
  | {
      type: "RESUME_WORKOUT";
      workout: ActiveWorkoutSession;
      savedLogs?: ExerciseLog[] | null;
      elapsed?: number;
    }
  | {
      type: "UPDATE_SET";
      exerciseIndex: number;
      setIndex: number;
      field: SetLogEditableField;
      value: string;
    }
  | {
      type: "TOGGLE_SET_COMPLETE";
      exerciseIndex: number;
      setIndex: number;
    }
  | {
      type: "ADD_SET";
      exerciseIndex: number;
    }
  | {
      type: "REMOVE_SET";
      exerciseIndex: number;
      setIndex: number;
    }
  | {
      type: "START_REST";
      exerciseIndex: number;
      durationSeconds?: number;
    }
  | {
      type: "DISMISS_REST";
    }
  | {
      type: "FINISH_REQUEST";
      elapsed?: number;
    }
  | {
      type: "FINISH_SUCCESS";
    }
  | {
      type: "FINISH_ERROR";
      error?: string;
    }
  | {
      type: "DISCARD_WORKOUT";
    };

export const DEFAULT_FINISH_ERROR_MESSAGE =
  "Failed to save workout. Please try again.";

export const INITIAL_WORKOUT_SESSION_STATE: WorkoutSessionState = {
  status: "idle",
  workout: null,
  logs: [],
  elapsed: 0,
  activeRest: null,
  saveError: null,
};
```

---

## 4. Pure Helper Functions (Exported for Reuse in Group 2)

### 4.1 `sanitizeNumericInput(value: string): string`
- Strips all non-digit characters using `/[^0-9]/g` (exact parity with `WorkoutCard.jsx` `updateVal`).
- Defensive runtime handling for JS callers: `String(value ?? "").replace(/[^0-9]/g, "")`.
- Examples: `"135"` -> `"135"`, `"135lbs"` -> `"135"`, `"12.5"` -> `"125"`, `"-10"` -> `"10"`, `"abc"` -> `""`.

### 4.2 `createInitialExerciseLogs(day: PlanDay | ActiveWorkoutSession | null | undefined): ExerciseLog[]`
- If `!Array.isArray(day?.exercises)`, returns `[]`.
- Otherwise maps each `exercise` in `day.exercises` to:
  ```ts
  {
    name: exercise.name,
    sets: Array.from({ length: parseSetsCount(exercise.sets) }, () => ({
      weight: "",
      reps: "",
      completed: false,
    })),
  }
  ```
- Each `SetLog` is a distinct object instance.
- Uses `parseSetsCount` (`DEFAULT_SETS_COUNT = 3` fallback for invalid/missing/zero/negative/`"AMRAP"` values; upper bound for ranges such as `"3-4"` -> `4`).

### 4.3 `syncSavedLogsWithDay(savedLogs: ExerciseLog[] | null | undefined, day: PlanDay | ActiveWorkoutSession | null | undefined): ExerciseLog[] | null`
Matches `useWorkout.js` semantics while guaranteeing immutability (cloned arrays and `SetLog` objects):
- Helper `cloneSetLog(set)`: returns `{ weight: typeof set?.weight === "string" ? set.weight : "", reps: typeof set?.reps === "string" ? set.reps : "", completed: Boolean(set?.completed) }`.
- If `!Array.isArray(savedLogs)` -> returns `null`.
- If `!Array.isArray(day?.exercises)` -> returns cloned `savedLogs`:
  ```ts
  savedLogs.map((log) => ({
    name: typeof log?.name === "string" ? log.name : "",
    sets: Array.isArray(log?.sets) ? log.sets.map(cloneSetLog) : [],
  }))
  ```
- Otherwise maps `day.exercises` by `index`:
  - Let `savedLog = savedLogs[index]`.
  - If `savedLog && Array.isArray(savedLog.sets)`:
    returns `{ name: exercise.name || savedLog.name || "", sets: savedLog.sets.map(cloneSetLog) }` (updates swapped exercise names from the plan day while preserving saved sets).
  - Else:
    returns `{ name: exercise.name, sets: Array.from({ length: parseSetsCount(exercise.sets) }, createEmptySetLog) }`.
- Extra entries in `savedLogs` beyond `day.exercises.length` are omitted.

### 4.4 `initWorkoutSessionState(initialWorkout?: ActiveWorkoutSession | null): WorkoutSessionState`
Lazy initializer for React `useReducer(workoutSessionReducer, activeWorkout, initWorkoutSessionState)` in Group 2:
- If `!initialWorkout || typeof initialWorkout !== "object"`, returns `INITIAL_WORKOUT_SESSION_STATE`.
- If `Array.isArray(initialWorkout.logs)` OR `(typeof initialWorkout.elapsed === "number" && Number.isFinite(initialWorkout.elapsed) && initialWorkout.elapsed > 0)`:
  delegates to `workoutSessionReducer(INITIAL_WORKOUT_SESSION_STATE, { type: "RESUME_WORKOUT", workout: initialWorkout })`.
- Otherwise delegates to `workoutSessionReducer(INITIAL_WORKOUT_SESSION_STATE, { type: "START_WORKOUT", workout: initialWorkout })`.

### 4.5 `buildActiveWorkoutDraft(state: WorkoutSessionState, elapsedOverride?: number): ActiveWorkoutDraft | null`
Pure draft builder matching the persisted `fitgen:active:v1` (`ActiveWorkoutDraft`) schema 1:1:
- If `!state.workout` (including when `state.status === "idle"`), returns `null`.
- Otherwise returns:
  ```ts
  {
    weekNumber: state.workout.weekNumber,
    dayNumber: state.workout.dayNumber ?? null,
    dayName: state.workout.dayName ?? "",
    focus: state.workout.focus ?? "",
    workout: state.workout,
    logs: state.logs,
    elapsed: isValidElapsed(elapsedOverride) ? elapsedOverride : state.elapsed,
  }
  ```
  where `isValidElapsed(v)` is `typeof v === "number" && Number.isFinite(v) && v >= 0`.

---

## 5. State Machine & Reducer Specification

Signature:
```ts
export function workoutSessionReducer(
  state: WorkoutSessionState,
  action: WorkoutAction
): WorkoutSessionState
```

### 5.1 State Transition Table

| Current `status` | Valid Actions | Next `status` |
|---|---|---|
| `"idle"` | `START_WORKOUT`, `RESUME_WORKOUT` | `"active"` |
| `"active"` | `START_WORKOUT`, `RESUME_WORKOUT`, `UPDATE_SET`, `TOGGLE_SET_COMPLETE`, `ADD_SET`, `REMOVE_SET`, `START_REST`, `DISMISS_REST` | `"active"` |
| `"active"` | `FINISH_REQUEST` | `"finishing"` |
| `"active"` | `DISCARD_WORKOUT` | `"idle"` |
| `"finishing"` | `FINISH_SUCCESS` | `"idle"` |
| `"finishing"` | `FINISH_ERROR` | `"active"` |

All other `(status, action)` pairs are **no-ops** and MUST return `state` unchanged (exact same reference). In particular, `"finishing"` is atomic: it rejects duplicate `FINISH_REQUEST`, set edits, rest actions, `START_WORKOUT`/`RESUME_WORKOUT`, and `DISCARD_WORKOUT` until `FINISH_SUCCESS` or `FINISH_ERROR` settles.

### 5.2 Index & Input Validation Rules

- `isValidIndex(index: number, length: number): boolean` -> `Number.isInteger(index) && index >= 0 && index < length`.
- `normalizeElapsed(value: unknown): number` -> `typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0`.

### 5.3 Action-by-Action Behavior

1. **`START_WORKOUT`**
   - Guards: if `state.status === "finishing"` or `!action.workout || typeof action.workout !== "object"`, return `state`.
   - Next state:
     - `status: "active"`
     - `workout: action.workout`
     - `logs: createInitialExerciseLogs(action.workout)` (always fresh empty sets; ignores any `action.workout.logs`)
     - `elapsed: 0` (always starts at `0`; ignores any `action.workout.elapsed`)
     - `activeRest: null`
     - `saveError: null`

2. **`RESUME_WORKOUT`**
   - Guards: if `state.status === "finishing"` or `!action.workout || typeof action.workout !== "object"`, return `state`.
   - Resolve `rawSavedLogs`: `action.savedLogs !== undefined ? action.savedLogs : action.workout.logs`.
   - Resolve `logs`: `syncSavedLogsWithDay(rawSavedLogs, action.workout) ?? createInitialExerciseLogs(action.workout)`.
   - Resolve `elapsed`: `normalizeElapsed(action.elapsed !== undefined ? action.elapsed : action.workout.elapsed)`.
   - Next state:
     - `status: "active"`
     - `workout: action.workout`
     - `logs`
     - `elapsed`
     - `activeRest: null`
     - `saveError: null`

3. **`UPDATE_SET`**
   - Guards: return `state` if:
     - `state.status !== "active"`
     - `action.field !== "weight" && action.field !== "reps"`
     - `!isValidIndex(action.exerciseIndex, state.logs.length)`
     - `!isValidIndex(action.setIndex, state.logs[action.exerciseIndex].sets.length)`
   - Sanitize: `const cleanValue = sanitizeNumericInput(action.value)`.
   - If `state.logs[action.exerciseIndex].sets[action.setIndex][action.field] === cleanValue`, return `state` (referential stability no-op).
   - Otherwise immutably replace only the targeted `ExerciseLog` and `SetLog` with `[action.field]: cleanValue` (preserving untouched exercises, sets, `completed`, `activeRest`, `elapsed`, `saveError`).

4. **`TOGGLE_SET_COMPLETE`**
   - Guards: return `state` if `state.status !== "active"`, or `exerciseIndex` / `setIndex` is out of bounds.
   - Immutably flip `completed: !targetSet.completed` on the targeted `SetLog`, preserving `weight` and `reps`.
   - **Separation from rest timer:** `TOGGLE_SET_COMPLETE` MUST **not** start, modify, or dismiss `activeRest`. Callers explicitly dispatch `START_REST` when a set transitions to completed and `DISMISS_REST` when rest ends or is skipped.

5. **`ADD_SET`**
   - Guards: return `state` if `state.status !== "active"` or `!isValidIndex(action.exerciseIndex, state.logs.length)`.
   - Immutably append `{ weight: "", reps: "", completed: false }` to `state.logs[action.exerciseIndex].sets`.

6. **`REMOVE_SET`**
   - Guards: return `state` if `state.status !== "active"`, or `exerciseIndex` / `setIndex` is out of bounds.
   - Immutably remove `setIndex` from `state.logs[action.exerciseIndex].sets` (removing down to `0` sets is permitted, matching `WorkoutCard.jsx` `handleDeleteSet`; UI controls delete-button visibility on completed sets).

7. **`START_REST`**
   - Guards: return `state` if `state.status !== "active"` or `!isValidIndex(action.exerciseIndex, state.logs.length)`.
   - Duration resolution order:
     1. If `action.durationSeconds !== undefined`, try `parseStrictRestSeconds(action.durationSeconds)`.
     2. Otherwise (or if step 1 returned `null`), look up `exercise = state.workout?.exercises?.[action.exerciseIndex]` and compute `parseStrictRestSeconds(exercise?.restSeconds) ?? parseRestSeconds(exercise?.rest)` (which defaults to `90` seconds on missing/invalid rest strings).
   - Sets `activeRest: { exerciseIndex: action.exerciseIndex, durationSeconds }` (replaces any previously active rest timer).

8. **`DISMISS_REST`**
   - Guard: if `state.activeRest === null`, return `state`.
   - Sets `activeRest: null`.

9. **`FINISH_REQUEST`**
   - Guards: if `state.status !== "active" || state.workout === null`, return `state` (blocks both `"idle"` and duplicate requests while `"finishing"`).
   - `nextElapsed`: if `action.elapsed` is a finite number `>= 0`, use `action.elapsed`; otherwise preserve `state.elapsed` (an invalid or omitted `elapsed` never zeroes out recorded time).
   - Next state:
     - `...state`
     - `status: "finishing"`
     - `elapsed: nextElapsed`
     - `activeRest: null`
     - `saveError: null`

10. **`FINISH_SUCCESS`**
    - Guard: if `state.status !== "finishing"`, return `state`.
    - Next state: `INITIAL_WORKOUT_SESSION_STATE`.

11. **`FINISH_ERROR`**
    - Guard: if `state.status !== "finishing"`, return `state`.
    - `message`: `typeof action.error === "string" && action.error.trim().length > 0 ? action.error.trim() : DEFAULT_FINISH_ERROR_MESSAGE`.
    - Next state:
      - `...state`
      - `status: "active"`
      - `activeRest: null`
      - `saveError: message`
    - Preserves `workout`, `logs`, and `elapsed` intact so the user can retry `FINISH_REQUEST` or continue editing.

12. **`DISCARD_WORKOUT`**
    - Guard: if `state.status !== "active"`, return `state`.
    - Next state: `INITIAL_WORKOUT_SESSION_STATE`.

13. **Unknown action fallback**
    - Any unrecognized `action.type` returns `state` unchanged (same reference).

---

## 6. Test Plan (`src/features/workout/workoutSessionReducer.test.ts`)

Target ~250–300 LOC (soft cap ~300 LOC) using pure Vitest tests (no jsdom, no React rendering, no mocks) and `it.each(...)` tables for parameterized cases:

1. **Initial & fresh start (`START_WORKOUT`)**
   - `it.each` covering `parseSetsCount` cases (`"AMRAP"` -> 3, `"3-4"` -> 4, `0` -> 3, `-2` -> 3, `undefined` -> 3, `2` -> 2).
   - Starts with `status: "active"`, `elapsed: 0`, `activeRest: null`, `saveError: null`, ignoring pre-existing `workout.logs`/`elapsed`; replaces an active workout; handles missing `exercises` (`logs: []`).
2. **Resume & log reconciliation (`RESUME_WORKOUT`, `syncSavedLogsWithDay`)**
   - Preserves saved sets while updating swapped exercise names (`exercise.name || savedLog.name`).
   - Fills missing exercises with fresh sets sized via `parseSetsCount` and trims stale extra logs.
   - Falls back to `createInitialExerciseLogs` when `savedLogs` is `null`/`undefined`; preserves cloned `savedLogs` when `day.exercises` is missing.
   - Reads fallback `workout.logs` / `workout.elapsed` when omitted on action; normalizes invalid `elapsed` (`-5`, `NaN`, `Infinity`, `undefined`) to `0`.
   - Clones saved logs so mutating the input draft does not mutate reducer state.
3. **Set editing (`UPDATE_SET`, `TOGGLE_SET_COMPLETE`, `ADD_SET`, `REMOVE_SET`)**
   - `it.each` for `UPDATE_SET` sanitization (`"135"`, `"135lbs"`, `"12.5"`, `"-10"`, `"abc"`) on both `"weight"` and `"reps"`; returns exact same `state` ref when sanitized value is unchanged; ignores invalid field.
   - `TOGGLE_SET_COMPLETE` toggles `false -> true -> false` without altering `weight`, `reps`, or `activeRest`.
   - `ADD_SET` appends blank set; `REMOVE_SET` removes target set including down to 0 sets.
   - `it.each` for out-of-bounds / invalid indices (`-1`, `99`, `0.5`, `NaN`) returning the exact same `state` reference across all set actions and `START_REST`.
4. **Rest timer (`START_REST`, `DISMISS_REST`)**
   - `it.each` for rest duration resolution (`"2-3m"` -> 180, `"60-90s"` -> 90, `"2 min 15 sec"` -> 135, `"N/A"` -> 90, `restSeconds: 45` -> 45, explicit `durationSeconds: 120` -> 120, invalid explicit override falls back to exercise rest).
   - Replacing active rest with another exercise; `DISMISS_REST` clears to `null` and is an identity no-op when already `null`.
5. **Finish & Discard lifecycle (`FINISH_REQUEST`, `FINISH_SUCCESS`, `FINISH_ERROR`, `DISCARD_WORKOUT`)**
   - `FINISH_REQUEST` transitions `"active" -> "finishing"`, updates `elapsed` when valid (preserves `state.elapsed` when omitted or invalid), clears `activeRest` and `saveError`.
   - Double-submit guard: `FINISH_REQUEST` while `"finishing"` or `"idle"` returns same `state` reference.
   - `FINISH_ERROR` returns `"finishing" -> "active"`, sets trimmed `saveError` (or `DEFAULT_FINISH_ERROR_MESSAGE` on missing/blank error), preserves `workout`, `logs`, and `elapsed`; subsequent retry `FINISH_REQUEST -> FINISH_SUCCESS` resets to `INITIAL_WORKOUT_SESSION_STATE`.
   - `DISCARD_WORKOUT` resets `"active" -> INITIAL_WORKOUT_SESSION_STATE`; no-ops in `"idle"` and `"finishing"`.
   - `it.each` confirming `"idle"` and `"finishing"` reject invalid actions (set mutations, `START_REST`, `FINISH_SUCCESS`/`FINISH_ERROR` outside `"finishing"`, `START_WORKOUT`/`RESUME_WORKOUT` while `"finishing"`).
6. **Fallback, immutability, and helper exports**
   - Unknown action type returns exact same `state` reference.
   - Immutability verification (`Object.freeze` or snapshot comparison on input state/logs/sets during transitions).
   - `initWorkoutSessionState` (idle vs fresh vs resumed) and `buildActiveWorkoutDraft` (returns `null` when idle; exact `ActiveWorkoutDraft` shape when active with optional `elapsedOverride`).

---

## 7. Acceptance Criteria

1. `src/features/workout/workoutSessionReducer.ts` compiles cleanly under `npm run typecheck`, passes `npx eslint src api tests`, and has zero imports from React, storage, Firebase, or Capacitor.
2. All 12 `WorkoutAction` variants and all exported helpers match Sections 3–5 exactly.
3. No persisted Firestore or `localStorage` data shape is changed.
4. `src/features/workout/workoutSessionReducer.test.ts` covers every transition, guard, and edge case in Section 6 in <= ~300 LOC and passes under `npm test`.
5. `npm run build` succeeds and all existing tests remain green.
