# Design Specification: Phase 4A Polish (`redesign-phase4a-polish-2026-12-06`)

## 1. Scoped Objective

Strictly two targeted UI polish fixes on branch `ui-redesign` (on top of the existing Phase 4A working-tree changes):

1. **Exercise Alternatives List (`src/features/workout/ExerciseAlternativeList.tsx` & `src/css/index.css`):**
   - Left-align the exercise text in alternative exercise list items (both single-line and wrapped multi-line names, plus the pending `"Swapping..."` state).
   - Remove the rotate icon (`RotateCcw`) from alternative exercise list items and remove its now-unused `lucide-react` import.
2. **Active Workout Top Bar (`src/features/workout/ActiveWorkout.tsx` & `src/css/index.css`):**
   - Fix the sticky top bar (Back arrow, elapsed timer, Finish button) visually overlapping / floating transparently in front of workout card text beneath it during scroll and colliding with `.content-area` safe-area/horizontal padding.
   - Give the top bar a full-bleed frosted matte obsidian surface (`var(--bg-nav)`, `backdrop-filter: blur(14px)`, `border-bottom: 1px solid var(--border-color)`, `z-index: 30`), proper `--safe-top` inset, and clean separation above `.active-workout-body`.

### Explicitly Out of Scope
- Do **not** revert or modify any existing Phase 4A dirty files (`PlanDashboardContent.tsx`, `WeekSelector.tsx`, `Schedule.tsx`, `FeedbackModal.tsx`, their tests, `package.json`, `package-lock.json`, or existing Phase 4A rules in `src/css/index.css`).
- Do **not** modify `WorkoutCard.tsx`, `RestTimer.tsx`, `DayDetailModal.tsx`, `Layout.tsx`, or `src/views.ts` (keep `VIEWS.ACTIVE` registry config intact).

---

## 2. Cosmetic-Only Mode Verdict

**Qualifies for Cosmetic-Only Mode: YES (no test changes required).**

Verified all test suites touching these components:
- `src/features/workout/ExerciseAlternativeList.test.tsx`: queries `"Select Alternative"`, `getByRole("button", { name: "Dumbbell Press" })`, `getByRole("button", { name: "Incline Press" })`, `getByRole("button", { name: /swapping/i })`, `.disabled`, `aria-busy`, and `onSelect`. Does **not** assert on `RotateCcw`, `<svg>` presence on idle buttons, or `className`.
- `src/features/workout/DayDetailModal.test.tsx`: queries alternative buttons solely by accessible name and state (`disabled`, `aria-busy`). Does **not** assert on `RotateCcw` or `className`.
- `src/features/dashboard/PlanDashboard.test.tsx`: queries alternative buttons solely by accessible name (`"Dumbbell Press"`, `/swapping/i`, `"Bench Press"`). Does **not** assert on `RotateCcw` or `className`.
- `src/features/workout/ActiveWorkout.test.tsx`: queries top-bar controls by `getByRole("button", { name: /exit workout/i })` and `getByRole("button", { name: /^finish$/i })` (plus `savingBtn.querySelector("svg")` inside the untouched confirm modal). Does **not** assert on wrapper tag (`div` vs `header`), icon size, or `className`.
- `src/views.test.ts` & `src/components/layout/Layout.test.tsx`: `VIEWS.ACTIVE` (`useLayout: true`, `showNav: false`, `wrapperClassName: ""`) and `Layout.tsx` are untouched.

All existing accessible names, roles, `aria-busy`/`disabled` states, loading/error states, and event handlers remain unchanged.

---

## 3. Component Hierarchy, Props, & State Management

No props signatures, hooks, reducers, context values, or persisted data shapes change.

### 3.1 `ExerciseAlternativeList` (`src/features/workout/ExerciseAlternativeList.tsx`)
- **Props (`ExerciseAlternativeListProps`)**: unchanged (`alternatives`, `pendingAlternative`, `isDisabled`, `onSelect`).
- **State**: stateless presentational component; preserves distinct idle vs. pending (`pendingAlternative === alt` -> `Loader2` spinner + `"Swapping..."` with `aria-busy="true"`) vs. disabled states. Error handling remains in parent `DayDetailModal` (`swapFailure` inline `role="alert"` with Retry).
- **Target JSX structure**:
  ```tsx
  import type { ReactElement } from "react";
  import { Loader2 } from "lucide-react";
  import Button from "../../components/ui/Button";
  ```
  Inside `alternatives.map(...)`:
  ```tsx
  <div key={`${alt}-${altIndex}`}>
    <Button
      type="button"
      text={
        isPending ? (
          <span className="alternative-option-pending">
            <Loader2
              className="animate-spin shrink-0"
              size={16}
              aria-hidden="true"
            />
            Swapping...
          </span>
        ) : (
          alt
        )
      }
      disabled={isDisabled}
      aria-busy={isPending}
      className="btn-primary alternative-option-btn"
      onClick={() => {
        if (isDisabled) return;
        onSelect(alt);
      }}
    />
  </div>
  ```
  - `RotateCcw` import removed.
  - `Icon={isPending ? null : RotateCcw}` and `iconSize={16}` props removed from `<Button>` (`Button` defaults `Icon = null`).

### 3.2 `ActiveWorkout` (`src/features/workout/ActiveWorkout.tsx`)
- **Props / Hooks / Reducer / Confirm Modal**: completely unchanged. Distinct `active` / `finishing` (`isSaving`) / `saveError` (with Retry) states remain untouched.
- **Root Cause Analysis of the Top Bar Overlap**:
  1. The previous sticky bar (`<div className="p-4 border-b flex items-center justify-between sticky">`) had **no `background-color`** and **no `backdrop-filter`** — it was completely transparent, so scrolling workout cards bled straight through behind the Back arrow, timer, and Finish button.
  2. `ActiveWorkout` renders inside `Layout`'s `.content-area` (`overflow-y: auto; padding-top: calc(var(--safe-top) + 2rem); padding-left: 2rem; padding-right: 2rem;`). With `position: sticky; top: 0;` on an inner inset bar, scrolling slid the bar upward into the `--safe-top` notch region while leaving `2rem` left/right uncovered gaps and a double horizontal gutter (`2rem + 1.6rem`) on `.p-4` cards below.
  3. The outer wrapper previously included `.h-full` (`height: 100%`), which risks capping the sticky containing block to one viewport height if an ancestor acquires an explicit height.
- **Target JSX structure** (lines 146–198 of `ActiveWorkout.tsx`):
  ```tsx
  <div className="active-workout-screen">
    <header className="active-workout-header">
      <Button
        type="button"
        onClick={() => setConfirmModal("exit")}
        Icon={ArrowLeft}
        iconSize={20}
        text=""
        className="btn-icon active-workout-back-btn"
        disabled={isSaving}
        aria-label="Exit workout"
      />
      <span className="active-workout-timer">{formatTimer(elapsed)}</span>
      <Button
        type="button"
        text="FINISH"
        onClick={() => setConfirmModal("finish")}
        className="btn-primary active-workout-finish-btn"
        disabled={isSaving}
        aria-busy={isSaving}
      />
    </header>

    <div className="active-workout-body">
      {session.saveError && !confirmModal && (
        <div
          role="alert"
          className="alert-error flex items-center justify-between gap-3"
        >
          <span className="text-lg font-bold">{session.saveError}</span>
          <Button
            text="Retry"
            onClick={handleConfirmFinish}
            disabled={isSaving}
            className="button btn-primary text-base font-bold uppercase p-2 letter-spacing-2"
          />
        </div>
      )}
      <WorkoutCard
        workout={session.workout}
        logs={session.logs}
        activeRest={session.activeRest}
        onUpdateSet={handleUpdateSet}
        onToggleSet={handleToggleSet}
        onAddSet={handleAddSet}
        onRemoveSet={handleRemoveSet}
        onStartRest={handleStartRest}
        onDismissRest={handleDismissRest}
      />
    </div>
  </div>
  ```

---

## 4. Design Tokens & CSS Rules (`src/css/index.css`)

All colors, radii, fonts, and safe-area offsets strictly use existing `:root` custom properties from `src/css/utils.css`. No inline styles, no hardcoded hex/rgb values, no glows.

Insert the following section in `src/css/index.css` **immediately before** the final `@media (prefers-reduced-motion: reduce)` block (preserving all existing Phase 4A rules above it and keeping reduced-motion overrides last in source order):

```css
/*
 * Exercise Alternatives & Active Workout Header
 */
.alternative-option-btn {
  display: flex;
  width: 100%;
  justify-content: flex-start;
  text-align: left;
  padding: 1rem 1.4rem;
  font-size: 1.4rem;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: 0.04em;
  white-space: normal;
  overflow-wrap: break-word;
}

.alternative-option-pending {
  display: inline-flex;
  align-items: center;
  gap: 0.8rem;
}

.active-workout-screen {
  display: flex;
  flex-direction: column;
  margin-top: calc(-1 * (var(--safe-top) + 2rem));
  margin-left: -2rem;
  margin-right: -2rem;
}

.active-workout-header {
  position: sticky;
  top: 0;
  z-index: 30;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 1.2rem;
  padding: calc(var(--safe-top) + 1rem) 2rem 1.2rem;
  background-color: var(--bg-nav);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--border-color);
}

.active-workout-back-btn {
  justify-self: start;
}

.active-workout-timer {
  justify-self: center;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.2;
  color: var(--primary);
  white-space: nowrap;
}

.active-workout-finish-btn {
  justify-self: end;
  padding: 0.8rem 1.6rem;
  font-size: 1.3rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.active-workout-body {
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
  padding: 1.6rem 2rem 0;
}
```

### CSS / Stacking & Edge-Case Invariants
1. **Stacking context safety (CRITICAL):** Do **not** add `z-index`, `transform`, `opacity`, or `isolation: isolate` to `.active-workout-screen` or `.active-workout-body`. `RestTimer` renders `.rest-timer-overlay` (`position: fixed; z-index: 2000;`) inside `WorkoutCard` inside `.active-workout-body`; keeping `.active-workout-screen` and `.active-workout-body` free of stacking contexts guarantees `.rest-timer-overlay` (`2000`), `.modal-overlay` (`1000`), and `.toast-container` (`3000`) always render above `.active-workout-header` (`z-index: 30`), while `.active-workout-header` (`z-index: 30`) always paints above scrolling `.card` boxes (`position: relative; z-index: auto`).
2. **Sticky vs. Fixed scroll behavior:** `position: sticky; top: 0;` keeps `.active-workout-header` in normal flow so `.active-workout-body` starts directly below it regardless of dynamic font scaling or `--safe-top` changes (making initial overlap impossible), while `.active-workout-screen`'s negative margins (`margin-top: calc(-1 * (var(--safe-top) + 2rem)); margin-left: -2rem; margin-right: -2rem;`) cancel `.content-area`'s padding identically using the same `var(--safe-top)` token so the header starts flush at `y = 0`, spans edge-to-edge without horizontal overflow, and covers the status-bar/notch area with `--bg-nav` + `blur(14px)` during scroll.
3. **No `.h-full` on `.active-workout-screen`:** Omitting `height: 100%` ensures `.active-workout-screen` always spans the full scrollable height of all workout cards so `.active-workout-header` stays pinned for the entire workout scroll.
4. **Long exercise names in alternatives list:** `.alternative-option-btn` sets `justify-content: flex-start`, `text-align: left`, `white-space: normal`, and `overflow-wrap: break-word` so multi-word and very long exercise names wrap cleanly with every line left-aligned and zero horizontal overflow inside `.scrollable-list` / `.modal-content`.
5. **Narrow mobile viewports (320px) & long durations (`120:00`):** 3-column grid (`1fr auto 1fr`) dead-centers `.active-workout-timer` (`tabular-nums`, `white-space: nowrap`) between the `4.4rem` Back button (`justify-self: start`) and the Finish CTA (`justify-self: end`, `white-space: nowrap`) without collision or tick jitter.
6. **Reduced motion:** `.btn-icon:active:not(:disabled)` and `.btn-primary:active:not(:disabled)` are already covered in the bottom `@media (prefers-reduced-motion: reduce)` block in `src/css/index.css`; no new animations or transforms are introduced.

---

## 5. Role Responsibility Split

### `implementer` (JSX / TS markup, imports, and element props ONLY — NO CSS file edits)
1. `src/features/workout/ExerciseAlternativeList.tsx`:
   - Remove `RotateCcw` from `import { Loader2, RotateCcw } from "lucide-react";` -> `import { Loader2 } from "lucide-react";`.
   - Remove `Icon={isPending ? null : RotateCcw}` and `iconSize={16}` from the alternative `<Button>`.
   - Preserve all existing props, `isPending` `"Swapping..."` + `Loader2` markup, `disabled`, `aria-busy`, and `onClick`.
2. `src/features/workout/ActiveWorkout.tsx`:
   - Change the top bar wrapper element from `<div>` to semantic `<header>`.
   - Remove the redundant wrapper `<div>` around the timer `<span>` so `<header>` directly contains its 3 children (Back `<Button>`, timer `<span>`, Finish `<Button>`).
   - Add `type="button"` to both the Back `<Button>` and Finish `<Button>`, and change Back `<Button>` `iconSize={24}` to `iconSize={20}`.
   - Preserve all hooks, reducer actions, `aria-label="Exit workout"`, `aria-busy={isSaving}`, `disabled={isSaving}`, `text="FINISH"`, error banner, `WorkoutCard`, and confirm `Modal`.

### `styler` (CSS rules in `src/css/index.css` and `className` updates in TSX ONLY — NO logic/import/prop edits)
1. `src/css/index.css`:
   - Add the `.alternative-option-btn`, `.alternative-option-pending`, `.active-workout-screen`, `.active-workout-header`, `.active-workout-back-btn`, `.active-workout-timer`, `.active-workout-finish-btn`, and `.active-workout-body` rules (Section 4) immediately before the `@media (prefers-reduced-motion: reduce)` block.
   - Do not modify any unrelated Phase 4A CSS rules.
2. `src/features/workout/ExerciseAlternativeList.tsx`:
   - Update the alternative `<Button>` `className` to `"btn-primary alternative-option-btn"`.
   - Update the pending `<span>` `className` to `"alternative-option-pending"` and add `shrink-0` to `<Loader2 className="animate-spin shrink-0" ... />`.
3. `src/features/workout/ActiveWorkout.tsx`:
   - Update outer wrapper `<div>` `className` from `"flex flex-col h-full"` to `"active-workout-screen"`.
   - Update `<header>` `className` to `"active-workout-header"`.
   - Update Back `<Button>` `className` to `"btn-icon active-workout-back-btn"`.
   - Update timer `<span>` `className` to `"active-workout-timer"`.
   - Update Finish `<Button>` `className` to `"btn-primary active-workout-finish-btn"`.
   - Update body wrapper `<div>` `className` from `"p-4 flex flex-col gap-4"` to `"active-workout-body"`.

### `tester`
- **Skipped under Cosmetic-Only Mode** (no test edits needed; existing test suite runs unchanged in verification).

---

## 6. Accessibility & User Interaction Acceptance Criteria

1. **Alternatives list — left alignment & icon removal:**
   - Opening Workout Details (`DayDetailModal`) and expanding any exercise's swap alternatives displays each alternative button with **no rotate icon (`RotateCcw`)** and **left-aligned** exercise text (both single-line and multi-line wrapped names).
   - Clicking an alternative displays the left-aligned `"Swapping..."` state with `Loader2` spinner (`aria-hidden="true"`), `aria-busy="true"`, and disables all alternative buttons until resolution.
   - Each alternative button maintains `>= 4.4rem` (44px) minimum touch target height and visible `:focus-visible` amber ring.
2. **Active Workout top bar — zero overlap & clean readability:**
   - Top bar uses semantic `<header>` landmark containing Back button (`aria-label="Exit workout"`, `type="button"`, `>= 4.4rem × 4.4rem` touch target), centered tabular-nums monospace timer, and Finish button (`type="button"`, `>= 4.4rem` height, `aria-busy={isSaving}`).
   - At initial load (`scrollTop = 0`), the first workout card (and any inline error banner) starts cleanly below the header's `border-bottom` with `1.6rem` spacing and zero collision.
   - While scrolling down through multiple workout cards, the top bar stays anchored edge-to-edge at `top: 0` (covering `--safe-top`) with frosted matte `--bg-nav` + `blur(14px)` and `border-bottom: 1px solid var(--border-color)` so workout card titles, set rows, and inputs pass cleanly behind it without bleeding through or obstructing the controls.
   - Triggering Rest Timer (`RestTimer`) or Exit/Finish `Modal` still overlays above the top bar (`z-index: 2000` / `1000` > `30`).
3. **Verification gates:**
   - `npx eslint src api tests` exits 0 (confirming no unused `RotateCcw` import).
   - `npm run typecheck` exits 0.
   - `npm run build` succeeds.
   - `npm test` exits 0 with zero test regressions.
