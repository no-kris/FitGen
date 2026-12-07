# Spec: Phase 4B — Active Workout & Rest Timer Visual Redesign

- **Run ID:** `redesign-phase4b-2026-12-06`
- **Branch / Baseline:** `ui-redesign` @ `facfea8`
- **Plan Reference:** `REDESIGN_PLAN.md` — Phase 4 (Batch 4B: Active Workout Header & Set Rows + Rest Timer Ring)
- **Non-Negotiable Guardrails:**
  - Zero data-shape, Firestore, `localStorage`, reducer, hook, or API changes.
  - Zero inline `style={{ ... }}` on JSX elements (use SVG presentation attributes for ring geometry/progress and global CSS classes in `src/css/` for styling).
  - Zero hardcoded colors outside `:root` — use existing tokens from `src/css/utils.css`.
  - Zero glow (no neon halos, no `drop-shadow`, no radial blurs).
  - Uniform `1px solid var(--border-color)` matte cards on all four sides (no colored side accent rails, no full-card green washes).
  - Preserve Capacitor iOS safe areas (`--safe-top`, `--safe-bottom`) and touch target sizes (`>= 4.4rem` everywhere, `4rem` compact icon buttons inside set rows for 375px layout clearance).

---

## 1. Files to Change & Agent Ownership

| File | Owner | Summary of Changes |
| :--- | :--- | :--- |
| `src/features/workout/ActiveWorkout.tsx` | `implementer` (markup/copy/ARIA), `styler` (class audit) | Preserve full-bleed `<header className="active-workout-header">`, change `"FINISH"` to calm title-case `"Finish"`, add `type="button"` on modal/retry buttons, replace legacy ad hoc utility strings on error banner and confirm modal with clean semantic classes. Preserve all hooks, reducer dispatches, saving/error states, and ARIA attributes. |
| `src/features/workout/WorkoutCard.tsx` | `implementer` (markup/copy/ARIA), `styler` (class audit) | Upgrade card wrapper to `<article className="card workout-card">`; refine exercise header (`E{n}` monospace index, title-case `<h2>`, amber/muted prescription pills, calm notes row); add decorative `SET` / `LBS` / `REPS` column header row; replace `bg-success opacity-50` with `.set-row-completed`; style Check/Trash buttons with `.btn-icon.btn-icon-compact` + `.set-check-btn` / `.btn-danger-subtle`; upgrade `+ Add Set` to `.btn-secondary` with `Plus` icon and `"Add Set"` copy. Preserve `placeholder="WEIGHT"`, `placeholder="REPS"`, `aria-label`s, `aria-pressed`, and callbacks. |
| `src/features/workout/RestTimer.tsx` | `implementer` (JSX/SVG math/attrs), `styler` (class audit) | Remove spinning `Clock` icon; render a flat-stroke `<svg>` circular progress ring (`track` + `progress` `<circle>`) driven by clamped `timeLeft / initialRestTime` via `strokeDasharray` / `strokeDashoffset` presentation attributes; render quiet uppercase `"Resting"` above ring, centered tabular countdown + single-node `of {formatTimer(initialRestTime)}` total inside ring, and stacked `Skip Rest` (`.btn-primary`) + `+30 Seconds` (`.btn-secondary`) buttons underneath. Preserve `KeepAwake`, interval logic, `role="dialog"`, `aria-modal`, and `aria-label`. |
| `src/css/utils.css` | `styler` | Fix `.grid-cols-workout` from `0 2fr 2fr 2fr; gap: 1.5rem` to `2.8rem 1fr 1fr auto; gap: 1rem`. |
| `src/css/index.css` | `styler` | Complete frosted sticky `.active-workout-header` (`position: sticky`, `--bg-nav`, `backdrop-filter: blur(14px)`), polish `.active-workout-*` header/error/modal classes, add `.workout-card*` / `.set-row*` / `.set-input` / `.set-check-btn*` / `.workout-add-set-btn` classes, replace legacy `.timer-hero` / `.timer-label` with `.rest-timer-*` ring and layout styles, and add `.rest-timer-ring-progress { transition: none; }` to `@media (prefers-reduced-motion: reduce)`. |
| `src/features/workout/RestTimer.test.tsx` | `tester` (targeted) | Add one focused test asserting SVG ring `stroke-dasharray` / `stroke-dashoffset` rendering, countdown progression, `+30 Seconds` overflow clamping (`timeLeft > initialRestTime`), and the `of MM:SS` total readout. Zero edits to existing test assertions or other test files. |

---

## 2. Component Hierarchy, Props, State & Markup Specification

### 2.1 `ActiveWorkout.tsx` (`src/features/workout/ActiveWorkout.tsx`)

- **Props / Hooks / State:** Unchanged (`useDataContext`, `useWorkout`, `useReducer(workoutSessionReducer, ...)`, `elapsed`, `confirmModal`, `elapsedRef`, `isSubmittingRef`).
- **Async Pending vs. Failed States (Preserved):**
  - **Pending (`isSaving === true`):** Header `Exit workout` and `Finish` buttons disabled (`aria-busy={isSaving}` on `Finish`); modal close blocked; modal confirm button disabled with `aria-busy="true"` and `<Loader2 className="animate-spin" size={16} aria-hidden="true" /> Saving...`.
  - **Error (`session.saveError`):** Distinct `role="alert"` `.alert-error` banner with `Retry` button shown inside the finish confirm modal while open, or at the top of `.active-workout-body` if dismissed. Never masked by loading copy.
- **Exact JSX Changes:**
  1. **Header (`<header className="active-workout-header">`):**
     - Back button: keep `Icon={ArrowLeft}`, `iconSize={20}`, `text=""`, `className="btn-icon active-workout-back-btn"`, `aria-label="Exit workout"`, `disabled={isSaving}`.
     - Elapsed timer: `<span className="active-workout-timer">{formatTimer(elapsed)}</span>`.
     - Finish button: change `text="FINISH"` → `text="Finish"`, keep `type="button"`, `className="btn-primary active-workout-finish-btn"`, `disabled={isSaving}`, `aria-busy={isSaving}`.
  2. **Inline Save Error Banner (`session.saveError && !confirmModal`):**
     ```tsx
     {session.saveError && !confirmModal && (
       <div role="alert" className="alert-error active-workout-error-banner">
         <span className="active-workout-error-text">{session.saveError}</span>
         <Button
           type="button"
           text="Retry"
           onClick={handleConfirmFinish}
           disabled={isSaving}
           className="btn-primary active-workout-retry-btn"
         />
       </div>
     )}
     ```
  3. **Confirm Modal Body:**
     Replace ad hoc `button`, `uppercase`, `letter-spacing-2`, `p-4` strings with calm semantic classes (preserving `Cancel`, `Save`, `Discard`, `Finish` / `Retry` / `Saving...` labels and explicit `.btn-danger` on `Discard` per Phase 2 modal confirmation guardrail):
     ```tsx
     <div className="active-workout-modal-body">
       <p className="active-workout-modal-prompt">
         {confirmModal === "exit" ? "Save progress?" : "Finished workout?"}
       </p>
       {confirmModal === "finish" && session.saveError && (
         <div role="alert" className="alert-error active-workout-error-text">
           {session.saveError}
         </div>
       )}
       <div className="active-workout-modal-actions">
         <Button
           type="button"
           text="Cancel"
           onClick={() => setConfirmModal(null)}
           disabled={isSaving}
           className="btn-secondary active-workout-modal-btn"
         />
         {confirmModal === "exit" ? (
           <>
             <Button
               type="button"
               text="Save"
               onClick={handleSaveProgress}
               className="btn-primary active-workout-modal-btn"
             />
             <Button
               type="button"
               text="Discard"
               onClick={handleDiscard}
               className="btn-danger active-workout-modal-btn"
             />
           </>
         ) : (
           <Button
             type="button"
             text={
               isSaving ? (
                 <span className="active-workout-saving-label">
                   <Loader2
                     className="animate-spin"
                     size={16}
                     aria-hidden="true"
                   />
                   Saving...
                 </span>
               ) : session.saveError ? (
                 "Retry"
               ) : (
                 "Finish"
               )
             }
             onClick={handleConfirmFinish}
             disabled={isSaving}
             aria-busy={isSaving}
             className="btn-primary active-workout-modal-btn"
           />
         )}
       </div>
     </div>
     ```

---

### 2.2 `WorkoutCard.tsx` (`src/features/workout/WorkoutCard.tsx`)

- **Props Signature (`WorkoutCardProps`):** Unchanged.
- **Icon Imports:** Change `{ Check, PlusCircle, Trash }` → `{ Check, Plus, Trash }` from `lucide-react`.
- **375px Mobile Viewport Column Math Verification (`1rem = 10px`):**
  - Viewport: `375px`
  - `.active-workout-body` horizontal padding: `20px × 2 = 40px` → Card outer width: `335px`
  - `.workout-card` padding (`1.6rem = 16px × 2 = 32px`) + border (`2px`) → Inner card width: `301px`
  - `.set-row` padding (`0.6rem = 6px × 2 = 12px`) + border (`1px × 2 = 2px`) → Inner row width: `287px`
  - `.grid-cols-workout` (`2.8rem 1fr 1fr auto`, `gap: 1rem`):
    - Col 1 (`SET`): `28px` (`2.8rem`)
    - 3 gaps: `3 × 10px = 30px`
    - Col 4 (`.set-row-actions`, fixed `min-width: 8.6rem` = `86px` for two `4rem` compact icon buttons + `0.6rem` gap; `justify-content: flex-start` so Check button stays in the exact same vertical slot when Trash hides on completion!)
    - Remaining for `1fr + 1fr`: `287 - 28 - 30 - 86 = 143px` → **`71.5px` per input** (`min-width: 0; width: 100%;`).
    - Inside `71.5px` (`12px` horizontal padding + `2px` border = `57.5px` text area): fits 5-digit `1.5rem` mono values (`185.5`) and `1.1rem` `"WEIGHT"` / `"REPS"` placeholders with zero clipping or horizontal scroll.
- **Exact JSX Structure per Exercise:**
  ```tsx
  <article key={exerciseIndex} className="card workout-card">
    <div className="workout-card-header">
      <div className="workout-card-title-row">
        <span className="workout-exercise-index">E{exerciseIndex + 1}</span>
        <h2 className="workout-exercise-name">{exercise.name}</h2>
      </div>
      <div className="workout-card-meta">
        <span className="badge badge-amber">
          {exercise.sets} × {exercise.reps}
        </span>
        <span className="badge badge-muted">
          {exercise.rest} REST
        </span>
      </div>
      {exercise.notes && (
        <p className="workout-exercise-notes">
          <span className="workout-exercise-notes-label">Notes:</span>{" "}
          {exercise.notes}
        </p>
      )}
    </div>

    <div className="workout-sets">
      <div className="grid-cols-workout workout-sets-header" aria-hidden="true">
        <span className="workout-col-header">SET</span>
        <span className="workout-col-header">LBS</span>
        <span className="workout-col-header">REPS</span>
        <span className="set-row-actions" />
      </div>

      {logs[exerciseIndex]?.sets.map((set, setIndex) => (
        <div
          key={setIndex}
          className={`grid-cols-workout set-row ${
            set.completed ? "set-row-completed" : ""
          }`}
        >
          <span className="set-number">{setIndex + 1}</span>
          <TextInput
            id={`exercise-${exerciseIndex}-set-${setIndex}-weight`}
            label={undefined}
            type="text"
            inputMode="decimal"
            placeholder="WEIGHT"
            aria-label={`Set ${setIndex + 1} weight for ${exercise.name}`}
            value={set.weight}
            className="input set-input"
            onChange={(e) =>
              onUpdateSet(exerciseIndex, setIndex, "weight", e.target.value)
            }
          />
          <TextInput
            id={`exercise-${exerciseIndex}-set-${setIndex}-reps`}
            label={undefined}
            type="text"
            inputMode="numeric"
            placeholder="REPS"
            aria-label={`Set ${setIndex + 1} reps for ${exercise.name}`}
            value={set.reps}
            className="input set-input"
            onChange={(e) =>
              onUpdateSet(exerciseIndex, setIndex, "reps", e.target.value)
            }
          />
          <div className="set-row-actions">
            <Button
              type="button"
              text=""
              onClick={() => {
                onToggleSet(exerciseIndex, setIndex);
                if (!set.completed) {
                  onStartRest(exerciseIndex);
                }
              }}
              Icon={Check}
              iconSize={16}
              aria-label={
                set.completed
                  ? `Mark set ${setIndex + 1} incomplete for ${exercise.name}`
                  : `Complete set ${setIndex + 1} for ${exercise.name}`
              }
              aria-pressed={set.completed}
              className={
                set.completed
                  ? "btn-icon btn-icon-compact set-check-btn set-check-btn-completed"
                  : "btn-icon btn-icon-compact set-check-btn"
              }
            />
            {!set.completed && (
              <Button
                type="button"
                text=""
                onClick={() => onRemoveSet(exerciseIndex, setIndex)}
                Icon={Trash}
                iconSize={16}
                aria-label={`Remove set ${setIndex + 1} for ${exercise.name}`}
                className="btn-icon btn-icon-compact btn-danger-subtle"
              />
            )}
          </div>
        </div>
      ))}

      <Button
        type="button"
        text="Add Set"
        onClick={() => onAddSet(exerciseIndex)}
        Icon={Plus}
        iconSize={16}
        className="btn-secondary workout-add-set-btn"
      />
    </div>

    {activeRest?.exerciseIndex === exerciseIndex && (
      <RestTimer
        restTime={activeRest.durationSeconds}
        onRestComplete={() => {
          triggerHaptic();
          onDismissRest();
        }}
      />
    )}
  </article>
  ```
- **Test-Stability Constraints (MUST preserve):**
  - Keep `placeholder="WEIGHT"` and `placeholder="REPS"` verbatim (`ActiveWorkout.test.tsx` queries `queryAllByPlaceholderText("WEIGHT")` / `"REPS"`).
  - Keep `aria-label` strings and `aria-pressed={set.completed}` verbatim.
  - Keep `workout-sets-header` marked `aria-hidden="true"` (inputs carry full labels).

---

### 2.3 `RestTimer.tsx` (`src/features/workout/RestTimer.tsx`)

- **Props / Hooks / State:** Unchanged (`restTime`, `onRestComplete`, `initialRestTime = parseRestSeconds(restTime)`, `timeLeft`, `endTimeRef`, `onRestCompleteRef`, `KeepAwake` lifecycle).
- **Icon Imports:** Remove `Clock`. Keep `{ ArrowRightCircle, PlusCircle }` from `lucide-react`.
- **SVG Progress Ring Constants & Edge-Case Math (module-level constants + pure derived values):**
  ```ts
  const RING_SIZE = 220;
  const RING_STROKE_WIDTH = 6;
  const RING_CENTER = RING_SIZE / 2;
  const RING_RADIUS = (RING_SIZE - RING_STROKE_WIDTH) / 2;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
  ```
  Derived inside `RestTimer`:
  ```ts
  const rawProgress = initialRestTime > 0 ? timeLeft / initialRestTime : 0;
  const progress = Number.isFinite(rawProgress)
    ? Math.min(1, Math.max(0, rawProgress))
    : 0;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);
  ```
  - **Edge cases guaranteed:**
    - `initialRestTime <= 0` or non-finite → `progress = 0`, `strokeDashoffset = RING_CIRCUMFERENCE` (never `NaN` or `Infinity`).
    - `timeLeft > initialRestTime` (after clicking `+30 Seconds`) → `rawProgress > 1` clamps to `1`, `strokeDashoffset = 0` (clean full amber ring; never negative offset or wrap glitch; resumes sweeping smoothly once `timeLeft` drops below `initialRestTime`).
    - `timeLeft <= 0` → clamps to `0`, `strokeDashoffset = RING_CIRCUMFERENCE`.
- **Exact JSX Markup:**
  ```tsx
  return (
    <div
      className="rest-timer-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Rest timer"
    >
      <div className="rest-timer-panel">
        <span className="rest-timer-label">Resting</span>

        <div className="rest-timer-ring">
          <svg
            className="rest-timer-ring-svg"
            viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            aria-hidden="true"
          >
            <circle
              className="rest-timer-ring-track"
              cx={RING_CENTER}
              cy={RING_CENTER}
              r={RING_RADIUS}
              strokeWidth={RING_STROKE_WIDTH}
            />
            <circle
              className="rest-timer-ring-progress"
              cx={RING_CENTER}
              cy={RING_CENTER}
              r={RING_RADIUS}
              strokeWidth={RING_STROKE_WIDTH}
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>

          <div className="rest-timer-readout">
            <span className="rest-timer-countdown">
              {formatTimer(timeLeft)}
            </span>
            <span className="rest-timer-total">
              of {formatTimer(initialRestTime)}
            </span>
          </div>
        </div>

        <div className="rest-timer-actions">
          <Button
            type="button"
            onClick={handleSkipRest}
            text="Skip Rest"
            Icon={ArrowRightCircle}
            iconSize={18}
            className="btn-primary rest-timer-action-btn"
          />
          <Button
            type="button"
            onClick={handleAddTime}
            text="+30 Seconds"
            Icon={PlusCircle}
            iconSize={18}
            className="btn-secondary rest-timer-action-btn"
          />
        </div>
      </div>
    </div>
  );
  ```
- **Test-Stability Constraints (MUST preserve):**
  - Keep DOM text `"Resting"` (CSS `text-transform: uppercase` renders `RESTING` visually so `getByText("Resting")` stays green in `ActiveWorkout.test.tsx` and `WorkoutCard.test.tsx`).
  - Keep `of {formatTimer(initialRestTime)}` as a **single element / text node** (never wrap `{formatTimer(initialRestTime)}` in a child `<span>`, which would create a duplicate match for `getByText("1:30")` / `getByText("0:45")`). CSS `text-transform: uppercase` renders `OF 1:30`.
  - Keep `Skip Rest` and `+30 Seconds` button copy unchanged.

---

## 3. Design Tokens & Exact CSS Specification

All colors, radii, fonts, and safe-area dimensions use existing `:root` tokens from `src/css/utils.css` — **no new `:root` tokens required, zero hardcoded hex/rgb colors, zero inline styles**.

### 3.1 `src/css/utils.css`

Update `.grid-cols-workout` (lines 154–159):

```css
.grid-cols-workout {
  display: grid;
  grid-template-columns: 2.8rem 1fr 1fr auto;
  align-items: center;
  gap: 1rem;
}
```

### 3.2 `src/css/index.css`

#### A. Rest Timer Overlay & Progress Ring (replace lines 155–194 `.rest-timer-overlay`, `.timer-hero`, `.timer-label`)

```css
.rest-timer-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 2000;
  background-color: var(--bg-overlay);
  -webkit-backdrop-filter: blur(15px);
  backdrop-filter: blur(15px);
  display: flex;
  justify-content: center;
  align-items: center;
  padding: calc(var(--safe-top) + 2rem) 2.4rem calc(var(--safe-bottom) + 2rem);
  animation: fadeIn 0.18s ease-out;
}

.rest-timer-panel {
  width: 100%;
  max-width: 32rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2.4rem;
}

.rest-timer-label {
  font-family: var(--font-mono);
  font-size: 1.2rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--text-muted);
  line-height: 1.2;
}

.rest-timer-ring {
  position: relative;
  width: 22rem;
  height: 22rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.rest-timer-ring-svg {
  width: 100%;
  height: 100%;
  display: block;
  transform: rotate(-90deg);
}

.rest-timer-ring-track {
  fill: none;
  stroke: var(--border-color);
}

.rest-timer-ring-progress {
  fill: none;
  stroke: var(--primary);
  transition: stroke-dashoffset 0.2s linear;
}

.rest-timer-readout {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  pointer-events: none;
}

.rest-timer-countdown {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 4.8rem;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.02em;
  color: var(--text-main);
}

.rest-timer-total {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 1.2rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-muted);
  line-height: 1.2;
}

.rest-timer-actions {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.rest-timer-action-btn {
  width: 100%;
  min-height: 4.8rem;
  font-size: 1.5rem;
  font-weight: 600;
}
```

#### B. Active Workout Header, Modal & Set Rows (update lines 1541–1590 in `src/css/index.css`)

```css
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
  font-size: 2.2rem;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: 0.02em;
  color: var(--primary);
  white-space: nowrap;
}

.active-workout-finish-btn {
  justify-self: end;
  padding: 0.8rem 1.6rem;
  font-size: 1.4rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  white-space: nowrap;
}

.active-workout-body {
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
  padding: 1.6rem 2rem 0;
}

.active-workout-error-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
}

.active-workout-error-text {
  font-size: 1.3rem;
  font-weight: 600;
  line-height: 1.4;
}

.active-workout-retry-btn {
  flex-shrink: 0;
  padding: 0.8rem 1.4rem;
  font-size: 1.3rem;
  font-weight: 600;
}

.active-workout-modal-body {
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
}

.active-workout-modal-prompt {
  font-size: 1.5rem;
  font-weight: 500;
  line-height: 1.45;
  color: var(--text-secondary);
}

.active-workout-modal-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
  width: 100%;
}

.active-workout-modal-btn {
  flex: 1;
  font-size: 1.4rem;
  font-weight: 600;
}

.active-workout-saving-label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
}

/*
 * Workout Card & Set Rows
 */
.workout-card {
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
  padding: 1.6rem;
  width: 100%;
}

.workout-card-header {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  padding-bottom: 1.2rem;
  border-bottom: 1px solid var(--border-subtle);
}

.workout-card-title-row {
  display: flex;
  align-items: baseline;
  gap: 0.8rem;
}

.workout-exercise-index {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 1.2rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--primary);
  flex-shrink: 0;
}

.workout-exercise-name {
  font-family: var(--font-display);
  font-size: 1.7rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--text-main);
  min-width: 0;
  flex: 1;
}

.workout-card-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.8rem;
}

.workout-exercise-notes {
  font-size: 1.3rem;
  font-weight: 400;
  line-height: 1.45;
  color: var(--text-secondary);
}

.workout-exercise-notes-label {
  color: var(--primary);
  font-weight: 600;
}

.workout-sets {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  width: 100%;
}

.workout-sets-header {
  padding: 0 0.7rem;
}

.workout-col-header {
  font-family: var(--font-mono);
  font-size: 1.1rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-muted);
  text-align: center;
  line-height: 1.2;
}

.set-row {
  padding: 0.6rem;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.set-row-completed {
  background-color: var(--success-tint);
  border-color: var(--success-border);
}

.set-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 1.4rem;
  font-weight: 600;
  color: var(--text-muted);
}

.set-row-completed .set-number {
  color: var(--success);
}

.set-input {
  min-width: 0;
  width: 100%;
  min-height: 4.4rem;
  margin-top: 0;
  margin-bottom: 0;
  padding: 0.8rem 0.6rem;
  text-align: center;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 1.5rem;
  font-weight: 600;
  line-height: 1.2;
}

.set-input:not(:last-child) {
  margin-bottom: 0;
}

.set-input::placeholder {
  font-family: var(--font-mono);
  font-size: 1.1rem;
  font-weight: 500;
  letter-spacing: 0.04em;
  color: var(--text-muted);
  opacity: 0.65;
}

.set-row-completed .set-input {
  border-color: var(--success-border);
}

.set-row-completed .set-input:focus,
.set-row-completed .set-input:focus-visible {
  border-color: var(--border-highlight);
}

.set-row-actions {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 0.6rem;
  min-width: 8.6rem;
}

.set-check-btn {
  color: var(--text-muted);
}

.set-check-btn-completed {
  background-color: var(--success);
  border-color: var(--success);
  color: var(--text-dark);
}

.set-check-btn-completed:hover:not(:disabled) {
  background-color: var(--success);
  border-color: var(--success);
  color: var(--text-dark);
  opacity: 0.92;
}

.workout-add-set-btn {
  width: 100%;
  margin-top: 0.4rem;
  font-size: 1.4rem;
  font-weight: 600;
}
```

#### C. Reduced Motion Block (bottom of `src/css/index.css`)

Add `.rest-timer-ring-progress` alongside `.progress-bar::-webkit-progress-value`:

```css
  .progress-bar::-webkit-progress-value,
  .rest-timer-ring-progress {
    transition: none;
  }
```

> **Note on legacy utilities:** Do **not** remove `.bg-success`, `.bg-muted`, `.bg-danger`, or `.placeholder-text` from `src/css/index.css` during Phase 4B — keep them intact for untouched Phase 5 views (`LogsScreen`, `ProfileScreen`).

---

## 4. Test Impact Assessment

### Existing Test Suites Audited
1. **`src/features/workout/ActiveWorkout.test.tsx`** — **Zero edits required.**
   - All selectors preserved: `getByRole("button", { name: /exit workout/i })`, `/^finish$/i` (matches `"Finish"`), `/saving/i` + `aria-busy="true"` + `<svg>`, `role="alert"`, `/retry/i`, `/^save$/i`, `/^discard$/i`, `getByLabelText("Set 1 weight/reps for Bench Press")`, `getByText("Resting")` (DOM text preserved, CSS `text-transform: uppercase`), `getByText("1:30")` (unique element because `of 1:30` is a single text node), `queryAllByPlaceholderText("WEIGHT")` / `"REPS"`.
2. **`src/features/workout/WorkoutCard.test.tsx`** — **Zero edits required.**
   - All selectors preserved: `Complete set 1 for ...`, `Mark set 1 incomplete for ...`, `aria-pressed`, `Remove set 1 for ...`, `/add set/i` (matches `"Add Set"`), `getByText("Resting")`, `getByText(display)`.
3. **`src/features/workout/RestTimer.test.tsx`** — **Zero existing assertions break.**

### Recommended Mode: Targeted `tester` (1 New SVG Ring Test)
- Because `RestTimer.tsx` introduces new non-trivial SVG progress calculation and overflow-clamping logic (`strokeDasharray` / `strokeDashoffset` driven by `timeLeft / initialRestTime`, clamping when `+30 Seconds` makes `timeLeft > initialRestTime`), **`tester` should add one focused test in `src/features/workout/RestTimer.test.tsx`**:
  - Render `<RestTimer restTime={20} onRestComplete={vi.fn()} />`.
  - Verify the `.rest-timer-ring-progress` `<circle>` has finite positive `stroke-dasharray` (`C`) and initial `stroke-dashoffset` equal to `0` (`progress === 1`), plus the `of 0:20` total label is rendered.
  - Advance timers by `10_000` ms (`timeLeft === 10`) and verify `stroke-dashoffset` equals `C * 0.5` (within floating-point tolerance).
  - Click `+30 Seconds` (`timeLeft === 40 > initialRestTime === 20`) and verify `stroke-dashoffset` clamps cleanly back to `0` (never negative or `NaN`).
- **Cosmetic-Only Fallback:** If the run chooses strict Cosmetic-Only Mode, zero existing test edits are required — all existing suites pass as-is.

---

## 5. Accessibility & Acceptance Criteria

1. **Frosted Sticky Active Workout Header:**
   - `<header className="active-workout-header">` sticks to `top: 0` across scroll with `--bg-nav`, `backdrop-filter: blur(14px)`, `1px solid var(--border-color)` bottom divider, and `calc(var(--safe-top) + 1rem)` top safe-area padding.
   - Framed back icon button (`aria-label="Exit workout"`, `4.4rem × 4.4rem`), centered amber tabular elapsed timer, and calm title-case `Finish` primary button (`min-height: 4.4rem`).
2. **Workout Card & Set Rows (`375×667` and `390×844`):**
   - Uniform `1px solid var(--border-color)` matte `.card` with zero glow and no side accent rails.
   - `.grid-cols-workout` uses `2.8rem 1fr 1fr auto` with `gap: 1rem`, subtle uppercase monospace `SET` / `LBS` / `REPS` column headers aligned cleanly over all rows (completed and incomplete) via fixed `min-width: 8.6rem` on `.set-row-actions`.
   - Completed sets use `.set-row-completed` (`--success-tint` background, `1px solid var(--success-border)`, `--radius-sm`, no `opacity-50` wash) and a crisp solid emerald check button (`.set-check-btn-completed`).
   - Active/upcoming sets use recessed `--bg-input` weight/reps inputs (`min-height: 4.4rem`) highlighting `--border-highlight` only on focus, muted check button, and understated `.btn-danger-subtle` trash button (`4rem × 4rem` compact touch targets).
   - `+ Add Set` renders as a full-width `.btn-secondary` (`--bg-elevated`, `1px solid var(--border-color)`, `min-height: 4.4rem`).
   - Zero horizontal overflow at `375px` viewport width.
3. **Rest Timer Progress Ring:**
   - Spinning `Clock` icon removed; replaced with flat-stroke `<svg>` progress ring (`--border-color` track, `--primary` active arc, `strokeLinecap="round"`, zero glow, zero inline styles).
   - Quiet uppercase monospace `RESTING` above ring, large tabular `MM:SS` countdown in `--text-main` centered inside ring, muted `OF MM:SS` total below countdown inside ring.
   - Progress arc clamps cleanly for `initialRestTime <= 0` and `timeLeft > initialRestTime` (`+30 Seconds`), and disables stroke transition under `prefers-reduced-motion: reduce`.
   - Stacked `Skip Rest` (`.btn-primary`) and `+30 Seconds` (`.btn-secondary`) buttons underneath (`min-height: 4.8rem`).
4. **Accessibility & Standards:**
   - All icon-only buttons retain descriptive `aria-label`s; set toggle retains `aria-pressed`; inputs retain `aria-label`s; `RestTimer` retains `role="dialog"`, `aria-modal="true"`, `aria-label="Rest timer"`; decorative SVG and column headers use `aria-hidden="true"`.
   - `npx eslint src api tests`, `npm run typecheck`, `npm test`, and `npm run build` all pass with zero warnings/errors.
