# Phase 3 Group 3 Spec: `DayDetailModal.tsx`, `ExerciseAlternativeList.tsx`, and `FeedbackModal.tsx`

## 1. Objective & Scope

Complete the final group of **Phase 3** in `MODULARIZATION_TS_PLAN.md`:

1. Extract `src/features/workout/ExerciseAlternativeList.tsx` as a focused, reusable presentational subcomponent for rendering exercise swap alternatives with pending/disabled states.
2. Clean up, simplify state, and convert `src/features/workout/DayDetailModal.jsx` → `src/features/workout/DayDetailModal.tsx`, delegating the alternative picker list to `ExerciseAlternativeList`.
3. Convert `src/features/workout/FeedbackModal.jsx` → `src/features/workout/FeedbackModal.tsx` with lightweight TypeScript types and accessible label/loading semantics while preserving all existing behavior and styles.
4. Add/update lean colocated tests (`ExerciseAlternativeList.test.tsx`, `FeedbackModal.test.tsx`, and trimmed `DayDetailModal.test.tsx`).
5. Mark all Phase 3 checklist items checked and update the Phase 3 summary table row to `Done` in `MODULARIZATION_TS_PLAN.md` (Phase 3 Groups 1 and 2 are already complete in the repository: `workoutSessionReducer.ts`, `workoutSessionReducer.test.ts`, `useWorkout.ts`, `useWorkout.test.tsx`, `ActiveWorkout.tsx`, `WorkoutCard.tsx`, `RestTimer.tsx`, and their `.test.tsx` suites).

### Out of Scope / Guardrails

- **No persisted data-shape changes:** Zero changes to Firestore documents, `localStorage` (`fitgen:active:v1`), `src/types/*`, or API contracts.
- **No `PlanDashboard.jsx` changes:** `PlanDashboard.jsx` already uses extensionless imports (`../workout/DayDetailModal` and `../workout/FeedbackModal`), so Vite/Vitest/TypeScript resolve `.tsx` automatically.
- **No `useReducer` here:** Both `DayDetailModal` and `FeedbackModal` manage simple, independent UI toggles/inputs and keep plain `useState`.
- **No CSS or styling changes — Stage 6 (`styler`) is N/A (not required):** All classes used by `DayDetailModal.tsx`, `ExerciseAlternativeList.tsx`, and `FeedbackModal.tsx` already exist in `src/css/index.css` and `src/css/utils.css`. Components must NOT import CSS files or use inline `style={{ ... }}`.

---

## 2. File Plan

| Action | File | Owner Stage | Target Size |
| --- | --- | --- | --- |
| **Create** | `src/features/workout/ExerciseAlternativeList.tsx` | Stage 4 (`implementer`) | ~60–75 LOC |
| **Create** | `src/features/workout/DayDetailModal.tsx` | Stage 4 (`implementer`) | ~160–185 LOC |
| **Delete** | `src/features/workout/DayDetailModal.jsx` | Stage 4 (`implementer`) | — |
| **Create** | `src/features/workout/FeedbackModal.tsx` | Stage 4 (`implementer`) | ~55–70 LOC |
| **Delete** | `src/features/workout/FeedbackModal.jsx` | Stage 4 (`implementer`) | — |
| **Modify** | `MODULARIZATION_TS_PLAN.md` | Stage 4 (`implementer`) | Lines 12 & 97–108 |
| **Create** | `src/features/workout/ExerciseAlternativeList.test.tsx` | Stage 3 (`tester`) | ~90–120 LOC |
| **Create** | `src/features/workout/FeedbackModal.test.tsx` | Stage 3 (`tester`) | ~90–120 LOC |
| **Create** | `src/features/workout/DayDetailModal.test.tsx` | Stage 3 (`tester`) | ~240–290 LOC |
| **Delete** | `src/features/workout/DayDetailModal.test.jsx` | Stage 3 (`tester`) | — |

> **Stage 6 (`styler`) verdict:** **N/A — Skip Stage 6.** No files under `src/css/` are created or modified, and no new CSS class names or design tokens are introduced.

---

## 3. Component Hierarchy & Contracts

```text
PlanDashboard (existing consumer — unchanged)
├── DayDetailModal.tsx
│   ├── Modal (../../components/ui/Modal)
│   ├── Sync status banner (distinct failed alert+Retry Sync vs. pending status)
│   ├── Swap error alert + Retry button
│   ├── Exercise cards (name, sets x reps, Swap toggle button)
│   │   └── ExerciseAlternativeList.tsx (rendered when expandedIndex === index)
│   │       └── Button (../../components/ui/Button) per alternative
│   └── Close Button
└── FeedbackModal.tsx
    └── Modal (../../components/ui/Modal)
        ├── Status report copy (WEEK {weekNumber})
        ├── TextInput (../../components/ui/TextInput) with linked id/label
        └── Check-in Button
```

---

### 3.1 `src/features/workout/ExerciseAlternativeList.tsx`

#### Exports & Type Signatures

```ts
import type { ReactElement } from "react";

export interface ExerciseAlternativeListProps {
  alternatives?: string[] | null;
  pendingAlternative?: string | null;
  isDisabled?: boolean;
  onSelect: (alternativeName: string) => void;
}

export default function ExerciseAlternativeList({
  alternatives,
  pendingAlternative = null,
  isDisabled = false,
  onSelect,
}: ExerciseAlternativeListProps): ReactElement | null
```

#### Behavioral Contract

1. **Empty guard:** If `!Array.isArray(alternatives) || alternatives.length === 0`, return `null`.
2. **Heading & list structure:** Render wrapper `<div className="mt-4">`, label `<p className="text-base text-muted uppercase letter-spacing-2 mb-4">Select Alternative</p>`, and list container `<div className="flex flex-col gap-5 scrollable-list">`.
3. **Per-alternative button:**
   - Key each row wrapper `<div key={`${alt}-${altIndex}`}>`.
   - Derive `const isPending = pendingAlternative === alt;`.
   - Render `<Button>` with:
     - `type="button"`
     - `text`: when `isPending`, render `<span className="flex items-center justify-center gap-2"><Loader2 className="animate-spin" size={16} aria-hidden="true" />Swapping...</span>`; otherwise render `alt`.
     - `Icon={isPending ? null : RotateCcw}` and `iconSize={16}`.
     - `disabled={isDisabled}`
     - `aria-busy={isPending}`
     - `className="button btn-primary text-lg letter-spacing-2 font-bold w-full flex items-center gap-2 p-2"`
     - `onClick`: guard `if (isDisabled) return;` then call `onSelect(alt)`.
4. **Stateless:** Pure presentational component with no internal state or side effects.

---

### 3.2 `src/features/workout/DayDetailModal.tsx`

#### Exports & Type Signatures

```ts
import type { ReactElement } from "react";
import type { ModalBaseProps, PlanDay } from "../../types";

export interface SwapTarget {
  exerciseIndex: number;
  altName: string;
}

export interface SwapFailure extends SwapTarget {
  message: string;
}

export interface DayDetailModalProps
  extends Pick<ModalBaseProps, "isOpen" | "onClose"> {
  details: PlanDay | null;
  onReplaceExercise: (
    exerciseIndex: number,
    altName: string
  ) => Promise<unknown> | void;
  isSyncPending?: boolean;
  isSyncFailed?: boolean;
  syncError?: Error | { message?: string } | null;
  onRetrySync?: () => void;
}

export default function DayDetailModal({
  isOpen,
  onClose,
  details,
  onReplaceExercise,
  isSyncPending = false,
  isSyncFailed = false,
  syncError = null,
  onRetrySync,
}: DayDetailModalProps): ReactElement | null
```

#### State Management (Simplified Plain `useState`)

Reduce from 5 `useState` calls to 3 cohesive plain `useState` calls plus 1 synchronous re-entry guard ref:

- `expandedIndex`: `useState<number | null>(null)` — index of the currently expanded exercise, or `null`.
- `pendingSwap`: `useState<SwapTarget | null>(null)` — active in-flight swap target, or `null`.
- `swapFailure`: `useState<SwapFailure | null>(null)` — last swap error message + retry target, or `null`.
- `isReplacingRef`: `useRef<boolean>(false)` — synchronous double-click / close guard while `onReplaceExercise` is pending.
- Derived booleans:
  - `const isReplacing = pendingSwap !== null;`
  - `const isSwapDisabled = isReplacing || isSyncPending || isSyncFailed;`

#### Behavioral Contract

1. **Visibility guard:** Return `null` when `!isOpen || !details`. Normalize `const exercises = Array.isArray(details.exercises) ? details.exercises : [];`.
2. **Error extraction helper:** Local pure helper `getErrorMessage(error: unknown, fallback: string): string` returning `error.message` when `error` is an `Error` or an object with a non-empty string `message`, else `fallback`. Default fallbacks:
   - Swap failure: `"Failed to replace exercise. Please try again."`
   - Sync failure: `"Failed to sync your cloud data."`
3. **`handleClose()`:**
   - No-op if `isReplacingRef.current || isReplacing` (blocks closing via CLOSE button, modal X button, and modal overlay click while a swap is in flight).
   - Otherwise resets `expandedIndex` and `swapFailure` to `null` and invokes `onClose()`.
4. **`handleExpand(index: number)`:**
   - No-op if `isReplacingRef.current || isReplacing`.
   - Clears `swapFailure` (`setSwapFailure(null)`).
   - Toggles `expandedIndex` (`prev === index ? null : index`).
5. **`handleSelectAlternative(index: number, alt: string): Promise<void>`:**
   - No-op if `isReplacingRef.current || isSyncPending || isSyncFailed`.
   - Sets `isReplacingRef.current = true`, `setPendingSwap({ exerciseIndex: index, altName: alt })`, and `setSwapFailure(null)`.
   - `try`: `await onReplaceExercise(index, alt); setExpandedIndex(null);`
   - `catch (error: unknown)`: `setSwapFailure({ exerciseIndex: index, altName: alt, message: getErrorMessage(error, DEFAULT_SWAP_ERROR_MESSAGE) });`
   - `finally`: `isReplacingRef.current = false; setPendingSwap(null);`
   - Never mutates `details` or any nested exercise/alternative arrays.
6. **Distinct sync & error UI states (never mask errors behind loading):**
   - When `isSyncFailed` is `true` (takes precedence over `isSyncPending`): render `<div role="alert" className="alert-error flex items-center justify-between gap-3">` showing `syncError?.message || "Failed to sync your cloud data."` and a `<Button type="button" text="Retry Sync" onClick={() => onRetrySync?.()} className="button btn-primary text-base font-bold uppercase p-2 letter-spacing-2 shrink-0" />`.
   - Else when `isSyncPending` is `true`: render `<div role="status" aria-live="polite" className="card p-3 flex items-center justify-center gap-2 text-muted text-lg font-bold">` with `<Loader2 className="animate-spin" size={16} aria-hidden="true" />` and `<span>Still syncing your cloud data...</span>`.
   - When `swapFailure` is non-null: render `<div role="alert" className="alert-error flex items-center justify-between gap-3">` showing `swapFailure.message` and a `<Button type="button" text="Retry" disabled={isSwapDisabled} onClick={() => void handleSelectAlternative(swapFailure.exerciseIndex, swapFailure.altName)} className="button btn-primary text-base font-bold uppercase p-2 letter-spacing-2 shrink-0" />`.
7. **Exercise list rendering:**
   - For each `(exercise, index)` in `exercises` (`key={index}`):
     - Show `<h2>` with `exercise.name` and `{exercise.sets} SETS x {exercise.reps} REPS`.
     - Show swap toggle `<Button>` ONLY when `Array.isArray(exercise.alternatives) && exercise.alternatives.length > 0`:
       - `type="button"`, `Icon={Shuffle}`, `iconSize={20}`, `disabled={isReplacing}`, `aria-label={`Swap ${exercise.name}`}`, `aria-expanded={expandedIndex === index}`, `text=""`, `className={`px-2 py-1 ${expandedIndex === index ? "text-primary" : "text-muted"}`}`.
     - When `expandedIndex === index`, render:
       ```tsx
       <ExerciseAlternativeList
         alternatives={exercise.alternatives}
         pendingAlternative={
           pendingSwap?.exerciseIndex === index ? pendingSwap.altName : null
         }
         isDisabled={isSwapDisabled}
         onSelect={(alt) => void handleSelectAlternative(index, alt)}
       />
       ```
8. **Footer Close button:**
   - `<Button type="button" text="CLOSE" disabled={isReplacing} className="button btn-muted p-2 w-full font-bold text-xl uppercase" onClick={handleClose} />`.

---

### 3.3 `src/features/workout/FeedbackModal.tsx`

#### Exports & Type Signatures

```ts
import type { ChangeEvent, ReactElement } from "react";
import type { ModalBaseProps } from "../../types";

export interface FeedbackModalProps
  extends Pick<ModalBaseProps, "isOpen" | "onClose"> {
  isLoading?: boolean;
  weekNumber: number;
  onCheckin: (feedback: string) => void | Promise<unknown>;
}

export default function FeedbackModal({
  isOpen,
  onClose,
  isLoading = false,
  weekNumber,
  onCheckin,
}: FeedbackModalProps): ReactElement | null
```

#### Behavioral Contract & Accessibility

1. **Visibility guard:** Return `null` when `!isOpen`.
2. **State & IDs:**
   - `const [feedback, setFeedback] = useState<string>("");`
   - `const feedbackInputId = useId();` — passed as `id={feedbackInputId}` to `<TextInput />` so `<label htmlFor={feedbackInputId}>Feedback</label>` is programmatically associated with `<input id={feedbackInputId} />`.
3. **Handlers:**
   - `handleClose = (): void => { if (isLoading) return; onClose(); };` (prevents closing via close button or backdrop while next-week generation is in flight).
   - `handleChange = (e: ChangeEvent<HTMLInputElement>): void => { setFeedback(e.target.value); };`
   - `handleSubmit = (): void => { if (isLoading) return; void onCheckin(feedback); };`
4. **Rendered markup & classes (unchanged visual styles):**
   - `<Modal isOpen={isOpen} onClose={handleClose} title="Check-in">`
   - Copy: `<p className="text-muted mb-4 text-lg line-height-2 letter-spacing-2">WEEK {weekNumber} STATUS REPORT. PLEASE LOG INJURIES OR FEEDBACK FOR OPTIMIZATION.</p>`
   - `<TextInput id={feedbackInputId} value={feedback} onChange={handleChange} label="Feedback" placeholder="(e.g. I had aches in my shoulder.)" className="mb-4 w-full input" />`
   - `<Button type="button" onClick={handleSubmit} disabled={isLoading} aria-busy={isLoading} aria-label={isLoading ? "Submitting check-in" : undefined} className="button btn-primary w-full p-4 font-bold text-xl uppercase letter-spacing-2" text={isLoading ? <Loader2 className="animate-spin" size={24} aria-hidden="true" /> : "CHECK-IN"} />`

---

## 4. Design Tokens & Styling Compliance

- Strictly reuses existing classes from `src/css/index.css` (`.view-container`, `.card`, `.alert-error`, `.button`, `.btn-primary`, `.btn-muted`, `.input`, `.scrollable-list`, `.animate-spin`) and `src/css/utils.css` (spacing, flex, typography, color utility classes).
- Zero CSS imports inside `.tsx` files, zero inline `style={{ ... }}`, zero hardcoded hex/rgb values, zero new utility or component CSS rules.
- **Stage 6 (`styler`) is N/A.**

---

## 5. `MODULARIZATION_TS_PLAN.md` Updates

In Stage 4 (`implementer`), update `MODULARIZATION_TS_PLAN.md`:

1. **Summary table row for Phase 3 (line 12):** Change Status from `Pending` to `Done`:
   ```markdown
   | 3 | Extract pure `useReducer` for active workout flow & split `DayDetailModal` | Done | Workout state stays split across `ActiveWorkout` (230 LOC), `DayDetailModal` (228 LOC), and `useWorkout` (260 LOC) |
   ```
2. **Phase 3 checklist (lines 97–108):** Mark all 6 top-level items `[x]` and update the `useWorkout.test` bullet to reflect the completed Group 1/2 rename and trim (`src/hooks/useWorkout.test.tsx`, trimmed from 933 LOC to 421 LOC):
   ```markdown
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
   ```

---

## 6. Test Plan (Stage 3 `tester` — Red Phase First)

All component tests opt into jsdom (`// @vitest-environment jsdom`), query by accessible role/label/text (never class names or `data-testid`), and stay under the **~300 LOC soft cap** per test file.

### 6.1 `src/features/workout/ExerciseAlternativeList.test.tsx` (NEW — ~90–120 LOC)

> **Red-phase expectation:** Fails in Stage 3 because `./ExerciseAlternativeList` does not exist yet; passes in Stage 4.

Cases:
1. `it.each([undefined, null, []])`: renders nothing when `alternatives` is missing, `null`, or empty.
2. Renders `"Select Alternative"` prompt and a button per alternative; clicking an alternative invokes `onSelect` with that exact alternative name.
3. Renders `"Swapping..."` with `aria-busy="true"` only on the alternative matching `pendingAlternative`, while sibling alternatives keep their label and `aria-busy="false"`.
4. Disables all alternative buttons and does not invoke `onSelect` when `isDisabled` is `true`.

### 6.2 `src/features/workout/FeedbackModal.test.tsx` (NEW — ~90–120 LOC)

> **Red-phase expectation:** Fails in Stage 3 against `FeedbackModal.jsx` because `<TextInput>` lacks an `id` (`getByLabelText("Feedback")` fails), the loading button lacks `aria-label="Submitting check-in"` / `aria-busy="true"`, and `onClose` is not guarded while `isLoading` is `true`; passes in Stage 4.

Cases:
1. Returns `null` (no dialog rendered) when `isOpen` is `false`.
2. Renders dialog titled `"Check-in"` with `WEEK {weekNumber} STATUS REPORT...`, links the `"Feedback"` label to the text input (`getByLabelText("Feedback")`), and invokes `onCheckin` with the entered text when clicking `"CHECK-IN"`.
3. While `isLoading` is `true`, disables the submit button with accessible name `"Submitting check-in"` and `aria-busy="true"`, prevents `onCheckin`, and blocks closing via the modal close button and backdrop overlay.
4. When `isLoading` is `false`, invokes `onClose` when clicking `"Close modal"`.

### 6.3 `src/features/workout/DayDetailModal.test.tsx` (Converted & Trimmed from `.test.jsx` — ~240–290 LOC)

Convert `DayDetailModal.test.jsx` (429 LOC) → `DayDetailModal.test.tsx` (delete `.jsx`) and trim repetitive fixture/render boilerplate with compact helpers while preserving **all 8 existing behavioral scenarios**:

1. Returns `null` when `isOpen` is `false` or `details` is `null`.
2. Hides swap buttons for exercises with missing, `null`, or empty `alternatives`, and toggles `aria-expanded` on accessible `"Swap <name>"` buttons.
3. Does not mutate a deeply frozen `details` prop and reflects updates only when parent passes a new immutable `details` prop.
4. Shows pending `"Swapping..."` + `aria-busy="true"`, blocks CLOSE / Close modal / backdrop clicks, and guards against concurrent double-clicks while swapping.
5. Preserves original exercise on failure, renders inline `role="alert"` with `"Retry"`, retries the failed swap, and clears the alert & collapses the panel on success.
6. Resets expanded panel and swap error when closed and reopened.
7. Renders `role="status"` (`"Still syncing your cloud data..."`) with no alert and disables alternatives when `isSyncPending` is `true`.
8. Renders `role="alert"` with error message and `"Retry Sync"` (never masked by a syncing status banner), calls `onRetrySync`, and disables alternatives when `isSyncFailed` is `true`.

---

## 7. Acceptance Criteria

- [ ] `src/features/workout/ExerciseAlternativeList.tsx` exists (~60–75 LOC), is typed with lightweight TS interfaces, and handles empty/pending/disabled states cleanly.
- [ ] `src/features/workout/DayDetailModal.tsx` replaces `DayDetailModal.jsx` (~160–185 LOC), uses `ExerciseAlternativeList`, simplifies to 3 plain `useState` calls + 1 ref guard, and preserves all swap/retry/sync/immutability behaviors.
- [ ] `src/features/workout/FeedbackModal.tsx` replaces `FeedbackModal.jsx` (~55–70 LOC), links its `"Feedback"` label via `useId()`, exposes `aria-busy` + accessible loading label, and blocks close/submit while `isLoading`.
- [ ] Zero persisted data-shape changes and zero CSS/styling modifications (Stage 6 `styler` N/A).
- [ ] `MODULARIZATION_TS_PLAN.md` has all Phase 3 checklist items checked and Phase 3 status marked `Done`.
- [ ] All verification gates pass with exit code 0: `npx eslint src api tests`, `npm run typecheck`, `npm test`, and `npm run build` (including existing `PlanDashboard.test.jsx` end-to-end swap tests).
