# Phase 4A Specification — Plan Dashboard & Weekly Check-in

**Run ID:** `redesign-phase4a-2026-12-06`
**Source Plan:** `/workspace/REDESIGN_PLAN.md` (Phase 4, items 1–5; Batch 4A ONLY)
**Status:** Ready for Approval
**Workflow Mode:** Targeted `tester` Required (not pure Cosmetic-Only Mode — see Section 6)

---

## 1. Scope & Non-Negotiable Guardrails

### In Scope (Batch 4A)
1. **Program Hero Header** (`src/features/dashboard/PlanDashboardContent.tsx`): Single uniform `1px` matte `.card` containing program title, quiet amber-tinted `WK X / Y` badge (`.badge.badge-amber`), derived completion counter (`X OF Y DONE`), optional description, and native `<progress className="progress-bar">`.
2. **Week Selector** (`src/features/dashboard/WeekSelector.tsx`): Sleek horizontal pill tabs (`--radius-pill`): inactive `--bg-elevated` with `1px solid var(--border-color)` and `--text-muted`; active solid matte `--primary` with `--text-dark`; full `4.4rem` mobile touch height directly on `<Button>` (removing redundant outer wrapper `<div>`).
3. **Coach Logs Card** (`src/features/dashboard/PlanDashboardContent.tsx`): Uniform `1px` matte `.card` (no side accent rail) with crisp amber `Notebook` icon, clean `Coach Logs` heading (`--text-main` in Space Grotesk), and readable Inter body copy (`line-height: 1.5`, `--text-secondary`).
4. **Schedule Day Cards** (`src/features/dashboard/Schedule.tsx`): Uniform `1px solid var(--border-color)` matte `--bg-card` (no side rails, no green card wash); completed days render quiet emerald `Done` pill (`.badge.badge-success`), clean emerald `CheckCircle2` icon, and subtly muted exercise rows (`opacity: 0.6`) instead of whole-card `opacity-50`; active days render `.btn-icon` (`Settings`) + `.btn-icon.btn-primary` (`Play`); exercise rows align monospace amber `E1`/`E2` prefixes, crisp exercise names, and right-aligned `--bg-elevated` monospace pills (`{sets}×{reps}`).
5. **Weekly Check-in Modal** (`src/features/workout/FeedbackModal.tsx`): Upgrade weekly report input from single-line `TextInput` to multi-line `TextArea` (`rows={4}`, `maxLength={MAX_TEXT_INPUT_LENGTH}` = `500`, `showCounter`) with quiet `{feedback.length} / 500` counter underneath and calm Inter intro copy.

### Explicitly Out of Scope (Deferred to Batch 4B / Phase 5)
- `ActiveWorkout.tsx`, `WorkoutCard.tsx`, `RestTimer.tsx` (Batch 4B)
- `PlanDashboard.tsx`, `DayDetailModal.tsx`, `PausedWorkoutModal.tsx` (unchanged)
- `LogsScreen.tsx`, `ProfileDetailsCard.tsx`, `AccountActionsSection.tsx`, `ReportIssueModal.tsx` (Phase 5)
- No changes to Firestore schemas, `localStorage` drafts, API payloads/endpoints, hooks (`useWorkout`, `useUserData`), context shapes, or `dashboardHelpers.ts`.

### Visual & Engineering Guardrails
- **Zero glow:** No neon halos, `drop-shadow`, `box-shadow` glow, or radial gradients.
- **Uniform `1px` borders:** Every `.card` uses `1px solid var(--border-color)` on all four sides (zero thick left/side accent rails, zero full-card green washes).
- **Zero inline `style={{ ... }}`:** All layout and styling via global classes in `src/css/index.css` and existing utilities in `src/css/utils.css`.
- **No hardcoded colors outside `:root`:** Every CSS rule uses `var(--...)` tokens from `src/css/utils.css`.
- **Touch targets & safe areas:** All buttons maintain `min-height: 4.4rem` (44px); `.content-area.has-nav` and `--safe-top`/`--safe-bottom`/`--nav-height` remain intact.
- **Distinct async/sync states:** Preserve `<SyncStatusBanner>` distinct pending (`role="status"`) vs. failed (`role="alert"` + `Retry Sync`) UI, and preserve `FeedbackModal` pending (`aria-busy="true"`, disabled controls) vs. failed (`role="alert"` error banner with immediate retry) UI.

---

## 2. File Inventory & Agent Ownership Split

| File | Owner | Responsibility |
|---|---|---|
| `src/features/dashboard/PlanDashboardContent.tsx` | `implementer` | Hero `.card` markup, derived `completedDaysCount` / `totalDays`, native `<progress>`, Coach Logs `.card` markup, Program Complete & Check-in CTA/alert markup, semantic class wiring |
| `src/features/dashboard/WeekSelector.tsx` | `implementer` | Remove wrapper `<div>`, add `role="group"` + `aria-label`, apply `.week-selector` / `.week-tab` / `.week-tab-active` directly on `<Button>` |
| `src/features/dashboard/Schedule.tsx` | `implementer` | Remove whole-card `opacity-50`, replace `[DONE]` with `.badge.badge-success` `Done`, use `.btn-icon` / `.btn-icon.btn-primary`, render semantic `<ul>`/`<li>` exercise rows with `{sets}×{reps}` pills |
| `src/features/workout/FeedbackModal.tsx` | `implementer` | Replace `TextInput` with `TextArea` (`rows={4}`, `maxLength={MAX_TEXT_INPUT_LENGTH}`, `showCounter`, `disabled={isLoading}`), update `ChangeEvent<HTMLTextAreaElement>`, calm intro copy, semantic class wiring |
| `src/css/index.css` | `styler` | Add Plan Dashboard, Week Selector, Coach Logs, Schedule Day Cards, and Feedback Modal component CSS rules + reduced-motion override for `.week-tab`; audit class names across the 4 JSX files (no product logic/props/test edits) |
| `src/features/dashboard/Schedule.test.tsx` | `tester` | Update `[DONE]` → `Done` and `x` → `×` assertions |
| `src/features/dashboard/PlanDashboard.test.tsx` | `tester` | Update `[DONE]` → `Done` and `WK X/4` → `WK X / 4` assertions; add lean behavioral assertions for derived `X OF Y DONE` counter and native `<progress>` bar |
| `src/features/workout/FeedbackModal.test.tsx` | `tester` | Update `HTMLInputElement` → `HTMLTextAreaElement`; add behavioral assertions for `<textarea>`, `rows={4}`, `maxLength={500}`, `{length} / 500` counter (`aria-describedby`), and disabled-while-loading behavior |

> **Ownership boundary note:** `implementer` does **not** edit `src/css/*` or `*.test.*`. `styler` edits `src/css/index.css` (and may only adjust `className` strings if any mismatch is found — never logic, props, copy, or ARIA). `tester` edits only the 3 `*.test.tsx` files and asserts observable DOM/behavior/attributes (never CSS classes or computed styles).

---

## 3. Component Hierarchy, Props & State Design

No new contexts, hooks, reducers, or persisted fields are introduced. Existing props signatures remain 100% backwards-compatible.

```text
PlanDashboard (unchanged)
└── PlanDashboardContent (props: { plan: WorkoutPlan })
    ├── <section className="card plan-hero" aria-label="Program overview">
    │   ├── <h1>{plan.programName}</h1> + <span className="badge badge-amber">WK X / Y</span>
    │   ├── {plan.description && <p className="plan-hero-description">...</p>}
    │   └── <div className="plan-hero-progress">
    │       ├── <span className="plan-hero-progress-label">{completedDaysCount} OF {totalDays} DONE</span>
    │       └── <progress value={completedDaysCount} max={progressMax} className="progress-bar" aria-label="..." />
    ├── SyncStatusBanner (unchanged — pending vs. failed + Retry Sync)
    ├── WeekSelector (props unchanged: { weeks, activeWeekIndex, onSelectWeek })
    │   └── <div className="week-selector" role="group" aria-label="Program weeks">
    │       └── <Button className="week-tab [week-tab-active]" aria-pressed={isActive} />
    ├── {currentWeek.coachNotes && <section className="card coach-logs-card">}
    │   ├── <Notebook /> + <h2 className="coach-logs-title">Coach Logs</h2>
    │   └── <p className="coach-logs-body">{currentWeek.coachNotes}</p>
    ├── <div className="schedule-list">
    │   └── Schedule (props unchanged: { currentWeek, setDetails, onCompleted, onStartWorkout })
    │       └── <article className="card schedule-card [schedule-card-done]">
    │           ├── Header: <h3>{day.dayName}</h3> + {done && <span className="badge badge-success">Done</span>} + focus + (Settings & Play buttons | CheckCircle2)
    │           └── <ul className="schedule-exercise-list">
    │               └── <li className="schedule-exercise-row"> E{i+1} | name | {sets}×{reps} </li>
    ├── Program Complete card OR (checkinError alert + Check-in CTA Button)
    ├── FeedbackModal (props unchanged: { isOpen, onClose, isLoading?, weekNumber, onCheckin })
    │   └── Modal (title="Check-in")
    │       ├── <p className="feedback-modal-intro">Week {weekNumber} status report. ...</p>
    │       ├── <TextArea label="Feedback" rows={4} maxLength={MAX_TEXT_INPUT_LENGTH} showCounter disabled={isLoading} />
    │       └── <Button text={isLoading ? <Loader2 ... /> : "CHECK-IN"} />
    ├── DayDetailModal (unchanged)
    └── PausedWorkoutModal (unchanged)
```

---

## 4. Detailed Component Specifications (`implementer`)

### 4.1 `src/features/dashboard/PlanDashboardContent.tsx`

- **Props & State:** Unchanged (`PlanDashboardContentProps`, existing `useState` hooks).
- **Derived completion values** (purely derived from `currentWeek.schedule` and `checkDayCompleted`, no new state):
  ```ts
  const scheduleDays = Array.isArray(currentWeek.schedule)
    ? currentWeek.schedule
    : [];
  const totalDays = scheduleDays.length;
  const completedDaysCount = scheduleDays.filter(checkDayCompleted).length;
  const progressMax = totalDays > 0 ? totalDays : 1;
  const allWorkoutsCompleted = scheduleDays.every(checkDayCompleted);
  ```
  - Note: Keeping `scheduleDays.every(checkDayCompleted)` preserves exact existing behavior when `scheduleDays` is empty. Using `progressMax = totalDays > 0 ? totalDays : 1` prevents HTML `<progress max="0">` from rendering an indeterminate bar when a week has 0 days.
- **Root container:** `<div className="view-container dashboard-screen">` (replaces `view-container p-2` so horizontal padding aligns cleanly with `.content-area`'s `2rem` gutter and vertical spacing is governed by `.dashboard-screen`'s `gap: 1.6rem`).
- **Program Hero Card:**
  ```tsx
  <section className="card plan-hero" aria-label="Program overview">
    <div className="plan-hero-header">
      <h1 className="plan-hero-title">{plan.programName}</h1>
      <span className="badge badge-amber">
        WK {currentWeek.weekNumber} / {plan.totalWeeks}
      </span>
    </div>
    {plan.description && (
      <p className="plan-hero-description">{plan.description}</p>
    )}
    <div className="plan-hero-progress">
      <div className="plan-hero-progress-row">
        <span className="plan-hero-progress-label">
          {completedDaysCount} OF {totalDays} DONE
        </span>
      </div>
      <progress
        value={completedDaysCount}
        max={progressMax}
        aria-label={`Week ${currentWeek.weekNumber} progress: ${completedDaysCount} of ${totalDays} workouts completed`}
        className="progress-bar"
      />
    </div>
  </section>
  ```
- **SyncStatusBanner:** Keep directly after the hero card; remove redundant `className="mt-4"` (parent `.dashboard-screen` provides uniform `1.6rem` gap).
- **Coach Logs Card** (rendered only when `currentWeek.coachNotes` is truthy):
  ```tsx
  {currentWeek.coachNotes && (
    <section className="card coach-logs-card">
      <div className="coach-logs-header">
        <Notebook className="text-primary shrink-0" size={20} aria-hidden="true" />
        <h2 className="coach-logs-title">Coach Logs</h2>
      </div>
      <p className="coach-logs-body">{currentWeek.coachNotes}</p>
    </section>
  )}
  ```
- **Schedule container:** `<div className="schedule-list">` wrapping `<Schedule ... />`.
- **Program Complete Card** (clean up non-existent `border-primary` and `mx-auto` classes while preserving exact `"PROGRAM COMPLETE"` text asserted by tests):
  ```tsx
  <div className="card dashboard-complete-card">
    <CheckCircle2 size={36} className="text-success" aria-hidden="true" />
    <h3 className="dashboard-complete-title">PROGRAM COMPLETE</h3>
    <p className="dashboard-complete-subtitle">
      SYSTEM STANDBY. RESET TO BEGIN NEW CYCLE.
    </p>
  </div>
  ```
- **Check-in Error & CTA** (when `!isProgramCompleted && isLastAvailableWeek`):
  - Error banner: `{checkinError && <div role="alert" className="alert-error">{checkinError}</div>}` (uses Phase 2 `.alert-error` + accessible alert role).
  - CTA Button:
    ```tsx
    <Button
      type="button"
      text={`Check-in & Generate Week ${currentWeek.weekNumber + 1}`}
      Icon={PlusCircle}
      iconSize={18}
      onClick={() => setShowCheckin(true)}
      className="btn-primary dashboard-checkin-cta"
      disabled={!allWorkoutsCompleted}
    />
    ```
    (Calm title case matches existing case-insensitive `/check-in & generate week 2/i` test regexes and satisfies the zero-shouting guardrail.)

### 4.2 `src/features/dashboard/WeekSelector.tsx`

- **Props:** Unchanged (`WeekSelectorProps`).
- **Markup:**
  ```tsx
  export default function WeekSelector({
    weeks,
    activeWeekIndex,
    onSelectWeek,
  }: WeekSelectorProps): ReactElement {
    return (
      <div className="week-selector" role="group" aria-label="Program weeks">
        {weeks.map((week, index) => {
          const isActive = activeWeekIndex === index;
          return (
            <Button
              key={`${week.weekNumber}-${index}`}
              type="button"
              onClick={() => onSelectWeek(index)}
              aria-pressed={isActive}
              className={isActive ? "week-tab week-tab-active" : "week-tab"}
              text={`Week ${week.weekNumber}`}
            />
          );
        })}
      </div>
    );
  }
  ```
- Removes the redundant `<div className="p-2 shrink-0 bg-...">` wrapper so the entire visual pill is the interactive `<button>` with `min-height: 4.4rem`.

### 4.3 `src/features/dashboard/Schedule.tsx`

- **Props:** Unchanged (`ScheduleProps`).
- **Markup:**
  ```tsx
  export default function Schedule({
    currentWeek,
    setDetails,
    onCompleted,
    onStartWorkout,
  }: ScheduleProps): ReactElement {
    return (
      <>
        {currentWeek.schedule.map((day, index) => {
          const done = onCompleted(day);
          return (
            <article
              key={`${day.dayName}-${index}`}
              className={
                done ? "card schedule-card schedule-card-done" : "card schedule-card"
              }
            >
              <div className="schedule-card-header">
                <div className="schedule-card-heading">
                  <div className="schedule-card-title-row">
                    <h3 className="schedule-day-name">{day.dayName}</h3>
                    {done && (
                      <span className="badge badge-success">Done</span>
                    )}
                  </div>
                  <span className="schedule-day-focus">{day.focus}</span>
                </div>
                <div className="schedule-card-actions">
                  {!done ? (
                    <>
                      <Button
                        type="button"
                        onClick={() => setDetails(index)}
                        Icon={Settings}
                        iconSize={18}
                        className="btn-icon"
                        aria-label={`View ${day.dayName} workout details`}
                      />
                      <Button
                        type="button"
                        onClick={() =>
                          onStartWorkout({
                            ...day,
                            weekNumber: currentWeek.weekNumber,
                          })
                        }
                        Icon={Play}
                        iconSize={18}
                        className="btn-icon btn-primary"
                        aria-label={`Start ${day.dayName} workout`}
                      />
                    </>
                  ) : (
                    <CheckCircle2
                      className="schedule-done-icon"
                      size={22}
                      aria-hidden="true"
                    />
                  )}
                </div>
              </div>
              <ul className="schedule-exercise-list">
                {day.exercises.map((exercise, exerciseIndex) => (
                  <li key={exerciseIndex} className="schedule-exercise-row">
                    <span className="schedule-exercise-index">
                      E{exerciseIndex + 1}
                    </span>
                    <span className="schedule-exercise-name">
                      {exercise.name}
                    </span>
                    <span className="schedule-exercise-prescription">
                      {exercise.sets}×{exercise.reps}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </>
    );
  }
  ```
- Note: Multiplication sign `×` (`\u00d7`) replaces ASCII `x` in `{exercise.sets}×{exercise.reps}`.
- Note: Whole-card `opacity-50` is removed; only `.schedule-exercise-list` inside `.schedule-card-done` is subtly muted (`opacity: 0.6`).

### 4.4 `src/features/workout/FeedbackModal.tsx`

- **Props:** Unchanged (`FeedbackModalProps`).
- **Imports:** Replace `TextInput` with `TextArea` (`../../components/ui/TextArea`) and import `MAX_TEXT_INPUT_LENGTH` (`../../shared/inputLimits`). Remove unused `useId` import since `TextArea` generates and links its own `id` and `aria-describedby` counter ID cleanly.
- **Event handler:** `handleChange = (e: ChangeEvent<HTMLTextAreaElement>): void => { setFeedback(e.target.value); };`.
- **Markup:**
  ```tsx
  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Check-in">
      <div className="feedback-modal-body">
        <p className="feedback-modal-intro">
          Week {weekNumber} status report. Share any injuries, fatigue, or
          feedback to tune next week.
        </p>
        <TextArea
          value={feedback}
          onChange={handleChange}
          label="Feedback"
          placeholder="e.g. Left shoulder felt tight on overhead press."
          rows={4}
          maxLength={MAX_TEXT_INPUT_LENGTH}
          showCounter
          disabled={isLoading}
        />
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={isLoading}
          aria-busy={isLoading}
          aria-label={isLoading ? "Submitting check-in" : undefined}
          className="btn-primary feedback-modal-submit"
          text={
            isLoading ? (
              <Loader2 className="animate-spin" size={20} aria-hidden="true" />
            ) : (
              "CHECK-IN"
            )
          }
        />
      </div>
    </Modal>
  );
  ```
- Note: `title="Check-in"`, `label="Feedback"`, `"Week {weekNumber} status report."` (matches `/WEEK 3 STATUS REPORT/i`), `"CHECK-IN"`, and `aria-label="Submitting check-in"` preserve all existing modal/button accessible names.

---

## 5. Design Tokens & CSS Specification (`styler` — `src/css/index.css`)

Add the following section to `src/css/index.css` **above** the bottom `@media (prefers-reduced-motion: reduce)` block, and add `.week-tab:active:not(:disabled)` to that reduced-motion transform-reset selector list. No changes to `src/css/utils.css` are needed; all tokens already exist in `:root`.

### Reused Phase 2 Primitives (Do Not Duplicate)
- `.card` (`--bg-card`, `1px solid var(--border-color)`, `--radius`, `padding: 2rem`)
- `.badge`, `.badge-amber` (`--primary-tint`, `--primary`), `.badge-success` (`--success-tint`, `--success`)
- `.progress-bar` (`height: 4px`, `--border-color` track, `--primary` fill, `--radius-pill`)
- `.btn-icon` (`--bg-elevated`, `1px solid var(--border-color)`, `4.4rem × 4.4rem`, `--radius-sm`)
- `.btn-icon.btn-primary` (`--primary` fill, `--text-dark` icon, `--radius-sm`)
- `.btn-primary` (`--primary`, `--text-dark`, `--radius`, `min-height: 4.4rem`)
- `.alert-error` (`--danger-tint`, `1px solid var(--danger-border)`, `--danger`)
- `.textarea-field`, `.field-label`, `.input`, `.textarea`, `.char-counter` (and `[data-near-limit="true"]`)

### New Component Rules (`src/css/index.css`)

```css
/*
 * Plan Dashboard & Weekly Check-in
 */
.dashboard-screen {
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
}

.plan-hero {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.plan-hero-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1.2rem;
}

.plan-hero-title {
  font-family: var(--font-display);
  font-size: 2.2rem;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.015em;
  color: var(--text-main);
  min-width: 0;
  flex: 1;
}

.plan-hero-header .badge {
  flex-shrink: 0;
  margin-top: 0.2rem;
}

.plan-hero-description {
  font-size: 1.4rem;
  font-weight: 400;
  line-height: 1.5;
  color: var(--text-muted);
}

.plan-hero-progress {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  padding-top: 0.4rem;
}

.plan-hero-progress-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.plan-hero-progress-label {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 1.1rem;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.week-selector {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  overflow-x: auto;
  padding: 0.3rem 0.2rem;
  margin: -0.3rem -0.2rem;
  scrollbar-width: none;
}

.week-selector::-webkit-scrollbar {
  display: none;
}

.week-tab {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 4.4rem;
  padding: 0.8rem 1.6rem;
  border-radius: var(--radius-pill);
  background-color: var(--bg-elevated);
  border: 1px solid var(--border-color);
  color: var(--text-muted);
  font-family: var(--font-family-main);
  font-size: 1.3rem;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease,
    transform 0.12s ease;
}

.week-tab:hover:not(:disabled) {
  color: var(--text-main);
  border-color: var(--text-muted);
}

.week-tab:active:not(:disabled) {
  transform: scale(0.985);
}

.week-tab-active {
  background-color: var(--primary);
  border-color: var(--primary);
  color: var(--text-dark);
}

.week-tab-active:hover:not(:disabled) {
  background-color: var(--primary-hover);
  border-color: var(--primary-hover);
  color: var(--text-dark);
}

.coach-logs-card {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.coach-logs-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding-bottom: 1.2rem;
  border-bottom: 1px solid var(--border-subtle);
}

.coach-logs-title {
  font-family: var(--font-display);
  font-size: 1.6rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--text-main);
}

.coach-logs-body {
  font-size: 1.4rem;
  font-weight: 400;
  line-height: 1.5;
  color: var(--text-secondary);
}

.schedule-list {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.schedule-card {
  display: flex;
  flex-direction: column;
}

.schedule-card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1.2rem;
  padding-bottom: 1.4rem;
  border-bottom: 1px solid var(--border-subtle);
}

.schedule-card-heading {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  min-width: 0;
  flex: 1;
}

.schedule-card-title-row {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  flex-wrap: wrap;
}

.schedule-day-name {
  font-family: var(--font-display);
  font-size: 1.8rem;
  font-weight: 600;
  line-height: 1.25;
  color: var(--text-main);
}

.schedule-day-focus {
  font-size: 1.3rem;
  font-weight: 500;
  line-height: 1.35;
  color: var(--text-muted);
}

.schedule-card-actions {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  flex-shrink: 0;
}

.schedule-done-icon {
  color: var(--success);
  flex-shrink: 0;
  margin-top: 0.2rem;
}

.schedule-exercise-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-top: 1.4rem;
}

.schedule-card-done .schedule-exercise-list {
  opacity: 0.6;
}

.schedule-exercise-row {
  display: flex;
  align-items: baseline;
  gap: 1rem;
}

.schedule-exercise-index {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 1.2rem;
  font-weight: 600;
  line-height: 1.4;
  color: var(--primary);
  min-width: 2.4rem;
  flex-shrink: 0;
}

.schedule-exercise-name {
  flex: 1;
  min-width: 0;
  font-size: 1.4rem;
  font-weight: 500;
  line-height: 1.4;
  color: var(--text-main);
}

.schedule-exercise-prescription {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  padding: 0.2rem 0.8rem;
  border-radius: var(--radius-pill);
  background-color: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: 1.2rem;
  font-weight: 500;
  line-height: 1.3;
  color: var(--text-secondary);
  white-space: nowrap;
}

.dashboard-complete-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.8rem;
}

.dashboard-complete-title {
  font-family: var(--font-display);
  font-size: 1.8rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--success);
}

.dashboard-complete-subtitle {
  font-size: 1.3rem;
  line-height: 1.5;
  color: var(--text-muted);
}

.dashboard-checkin-cta {
  width: 100%;
  min-height: 4.8rem;
  font-size: 1.5rem;
  font-weight: 600;
}

.feedback-modal-body {
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
}

.feedback-modal-intro {
  font-size: 1.4rem;
  font-weight: 400;
  line-height: 1.5;
  color: var(--text-muted);
}

.feedback-modal-submit {
  width: 100%;
  min-height: 4.8rem;
  font-size: 1.5rem;
  font-weight: 600;
  letter-spacing: 0.04em;
}
```

### Reduced-Motion Block Update (`src/css/index.css`)
Add `.week-tab:active:not(:disabled)` to the existing `@media (prefers-reduced-motion: reduce)` `transform: none;` rule at the bottom of `src/css/index.css`.

---

## 6. Test Impact Analysis & Mode Classification

### Mode Classification: **Targeted `tester` Required** (NOT Pure Cosmetic-Only Mode)
Per `REDESIGN_PLAN.md` Execution Notes ("Invoke `tester` **only** if an approved phase intentionally changes copy/ARIA asserted by existing tests (e.g., `[DONE]` → `Done` in `Schedule.test.tsx`) or needs a quick `maxLength` assertion"), Batch 4A **requires targeted `tester` work** for two reasons:
1. **Intentional copy/typography updates break existing assertions** in `Schedule.test.tsx` and `PlanDashboard.test.tsx`.
2. **New semantic elements & attributes** (`<progress>` + derived `X OF Y DONE` counter in `PlanDashboardContent`, and `<TextArea rows={4} maxLength={500} showCounter>` in `FeedbackModal`) warrant concise behavioral/attribute coverage (matching Phase 3's `ProfileSetupForm.test.tsx`).

**Never** add CSS class-name or computed-style tests.

### Exact Affected Existing Test Assertions

1. **`src/features/dashboard/Schedule.test.tsx`**
   - Line 52: `expect(screen.getByText("4x6-8")).toBeTruthy()` → `"4×6-8"`
   - Line 55: `expect(screen.getByText("3x8-10")).toBeTruthy()` → `"3×8-10"`
   - Line 60: `expect(screen.getByText("4x5")).toBeTruthy()` → `"4×5"`
   - Line 61: `expect(screen.queryByText("[DONE]")).toBeNull()` → `expect(screen.queryByText("Done")).toBeNull()`
   - Line 88 (test description) & Line 102: `expect(screen.getAllByText("[DONE]")).toHaveLength(1)` → `"Done"`

2. **`src/features/dashboard/PlanDashboard.test.tsx`**
   - Line 151: `expect(screen.getAllByText("[DONE]")).toHaveLength(expectedDone)` → `"Done"` (if adding a `0`-done row to `it.each`, use `queryAllByText("Done")`)
   - Lines 225, 233, 237, 248, 255, 262, 270, 290, 318, 346: `"WK 3/4"`, `"WK 1/4"`, `"WK 2/4"` → `"WK 3 / 4"`, `"WK 1 / 4"`, `"WK 2 / 4"`
   - **Targeted behavioral additions (lean, respecting ~300 LOC soft budget):**
     - Inside the existing completion `it.each` block (lines 145–153), also assert the derived completion counter (`${expectedDone} OF 2 DONE`) and native `<progress>` bar (`screen.getByRole<HTMLProgressElement>("progressbar")` has `tagName === "PROGRESS"`, `value === expectedDone`, `max === 2`), plus include a `0` completed workouts row (testing `0 OF 2 DONE`, `value === 0`, `max === 2`, and disabled CTA).
     - Verify `<progress>` and derived counter update accurately when switching between weeks with different completion counts, and handle an empty `schedule: []` safely (`0 OF 0 DONE`, `value === 0`, `max === 1`).

3. **`src/features/workout/FeedbackModal.test.tsx`**
   - Line 48: `within(dialog).getByLabelText<HTMLInputElement>("Feedback")` → `<HTMLTextAreaElement>`
   - **Targeted behavioral additions:**
     - Assert `tagName === "TEXTAREA"`, `rows === 4`, `maxLength === MAX_TEXT_INPUT_LENGTH` (`500`).
     - Assert initial counter `"0 / 500"` is wired to the textarea via `aria-describedby` and updates to `"24 / 500"` after entering `"Left shoulder felt tight"`.
     - Assert the `Feedback` textarea is disabled (`disabled === true`) while `isLoading` is `true`.

### Unaffected Assertions Verified Safe
- `PlanDashboard.test.tsx`: `"PROGRAM COMPLETE"`, `/check-in & generate week 2/i`, `/check-in & generate/i`, `"CHECK-IN"`, `"NO DATA FOUND"`, `"LOADING..."`, `"Week 1"`/`"Week 2"`/`"Week 3"` with `aria-pressed`, `SyncStatusBanner` (`role="status"` / `role="alert"` / `"Retry Sync"`), `DayDetailModal`, and `PausedWorkoutModal` all remain compatible.
- `FeedbackModal.test.tsx`: `dialog` name `"Check-in"`, `/WEEK 3 STATUS REPORT/i`, `"CHECK-IN"`, `"Submitting check-in"`, and `"Close modal"` all remain compatible.
- `Schedule.test.tsx`: `"View Monday workout details"`, `"View Wednesday workout details"`, `"Start Wednesday workout"`, `type="button"`, `"E1"`, `"E2"` all remain compatible.

---

## 7. Accessibility & Acceptance Criteria

### Accessibility Requirements
1. Program hero `<progress>` has a descriptive `aria-label` (`Week X progress: M of N workouts completed`), `value={completedDaysCount}`, and `max={totalDays > 0 ? totalDays : 1}`.
2. Week selector container has `role="group"` and `aria-label="Program weeks"`; each week tab is a real `<button type="button">` with `aria-pressed={isActive}`, `min-height: 4.4rem`, and visible `:focus-visible` outline unclipped by horizontal scroll.
3. Decorative icons (`Notebook`, `CheckCircle2`, `Loader2`) carry `aria-hidden="true"`.
4. Schedule icon-only buttons (`Settings`, `Play`) remain real `<button type="button">` controls with `4.4rem × 4.4rem` touch targets and descriptive `aria-label`s (`View ${day.dayName} workout details`, `Start ${day.dayName} workout`).
5. Schedule exercise lists use semantic `<ul>`/`<li>` markup.
6. `FeedbackModal` links the `<label>` (`"Feedback"`) to `<textarea>` and links the `{feedback.length} / 500` counter via `aria-describedby` (handled by `TextArea`), and disables both the textarea and submit button while `isLoading` is `true`.
7. Check-in submission errors render in `role="alert"` (`.alert-error`).

### Acceptance Criteria (Done When)
- [ ] Program Hero Header renders title, quiet amber `WK X / Y` badge, derived `X OF Y DONE` counter, optional description, and native `<progress className="progress-bar">` inside a single uniform `1px` matte `.card`.
- [ ] Week Selector renders horizontal pill tabs directly on `<Button>` (`--bg-elevated`/`--text-muted` inactive, solid matte `--primary`/`--text-dark` active) with `4.4rem` touch height and working `aria-pressed`.
- [ ] Coach Logs renders inside a uniform `1px` matte `.card` (no side accent rail) with amber `Notebook` icon, `--text-main` `Coach Logs` heading, and readable Inter `1.5` line-height body.
- [ ] Schedule Day Cards render uniform `1px` matte `.card`s (no side rails, no green card wash, no whole-card `opacity-50`); completed days show quiet emerald `Done` badge (`.badge-success`), emerald checkmark, and subtly muted exercise rows; active days show bordered `--bg-elevated` `Settings` icon button + matte amber `Play` icon button; exercise rows align monospace amber `E1`/`E2` prefixes, crisp names, and right-aligned `--bg-elevated` `{sets}×{reps}` pills.
- [ ] Weekly Check-in Modal uses `TextArea` (`rows={4}`, `maxLength={500}`, `showCounter`) displaying `{feedback.length} / 500` underneath and disables input while submitting.
- [ ] Zero inline `style={{ ... }}` attributes, zero glow effects, zero hardcoded hex/rgb values outside `:root`, and Capacitor iOS safe areas preserved at `390×844` and `375×667`.
- [ ] `npm run typecheck`, `npx eslint src api tests`, `npm test`, and `npm run build` all pass with exit code `0`.
