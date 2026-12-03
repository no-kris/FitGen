# Red Proof — Phase 3 Group 2 Active Workout & `useWorkout` TypeScript Refactor

- **Run ID:** `phase3-group2-active-workout-2026-12-03`
- **Command:** `npm test` (via `fitgen-dev-tools-tester` `run_tests`)
- **Exit Code:** `1`

## Summary

- **Test Files:** 4 failed | 49 passed (53 total)
- **Tests:** 18 failed | 943 passed (961 total)
- **Deleted Legacy Test Files:**
  - `src/hooks/useWorkout.test.jsx`
  - `src/features/workout/ActiveWorkout.test.jsx`
  - `src/features/workout/WorkoutCard.test.jsx`
  - `src/features/workout/RestTimer.test.jsx`

## Failing Test Files

failed: src/hooks/useWorkout.test.tsx (3 failed)
failed: src/features/workout/ActiveWorkout.test.tsx (4 failed)
failed: src/features/workout/WorkoutCard.test.tsx (8 failed)
failed: src/features/workout/RestTimer.test.tsx (3 failed)

## Failure Breakdown (Legitimate Spec Assertions Against Baseline `.js`/`.jsx`)

- `src/hooks/useWorkout.test.tsx` (3 failed / 11 passed): baseline `useWorkout.js` does not expose `handleSaveWorkoutDraft`, `handlePauseWorkout`, or `handleDiscardActiveWorkout`.
- `src/features/workout/ActiveWorkout.test.tsx` (4 failed / 10 passed): baseline `ActiveWorkout.jsx` throws when `activeWorkout` is `null`, does not clear `activeWorkout` or halt auto-save on Discard, and baseline set inputs/controls lack accessible labels.
- `src/features/workout/WorkoutCard.test.tsx` (8 failed / 0 passed): baseline `WorkoutCard.jsx` expects legacy `setLogs` prop and lacks accessible labels / `aria-pressed` on set controls.
- `src/features/workout/RestTimer.test.tsx` (3 failed / 7 passed): baseline `RestTimer.jsx` lacks `role="dialog"` / `aria-modal` / `aria-label="Rest timer"`, tears down and restarts `KeepAwake` when `onRestComplete` changes identity, and crashes if `KeepAwake` throws.

## Frozen Test Hashes

frozen:
| Path | SHA-1 (`git hash-object`) |
| --- | --- |
| `src/hooks/useWorkout.test.tsx` | `e47bfb1fe0e68d2c1052635b19a357c4e39bcdb4` |
| `src/features/workout/ActiveWorkout.test.tsx` | `41e0e2d4a091e2d502e5ae62f26cda6ac72f1829` |
| `src/features/workout/WorkoutCard.test.tsx` | `029002c2c1929dafd5f04515f63468c154fde63f` |
| `src/features/workout/RestTimer.test.tsx` | `c65ff53f63ec936d8054fa753fdf173d1f83081d` |
