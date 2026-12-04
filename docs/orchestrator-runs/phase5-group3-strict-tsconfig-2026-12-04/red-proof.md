# Red Proof — `phase5-group3-strict-tsconfig-2026-12-04`

- **Command:** `npm test` (via `fitgen-dev-tools-tester` MCP `run_tests`)
- **Exit code:** `1`
- **Test Files:** `2 failed | 67 passed (69)`
- **Tests:** `4 failed | 1067 passed (1071)`

## Failing Test Files

failed: tests/tsconfig.strict.test.ts (2 failed)
failed: src/utils/generateNextWeekPlan.test.js (2 failed)

### Failure Verification (All Clean Assertions Against Spec)

1. `tests/tsconfig.strict.test.ts` — `enables strict mode in tsconfig.json`: `AssertionError: expected false to be true` (baseline `tsconfig.json` has `"strict": false`).
2. `tests/tsconfig.strict.test.ts` — `disables or omits allowJs and checkJs in tsconfig.json`: `AssertionError: expected true to be falsy` (baseline `tsconfig.json` has `"allowJs": true`).
3. `src/utils/generateNextWeekPlan.test.js` — `normalizes null profile to valid empty required fields and omits duration`: `AssertionError` (`goal`, `level`, `equipment`, `selectedDays` were `undefined` instead of `""` / `[]`).
4. `src/utils/generateNextWeekPlan.test.js` — `normalizes undefined profile to valid empty required fields and omits duration`: `AssertionError` (`goal`, `level`, `equipment`, `selectedDays` were `undefined` instead of `""` / `[]`).

All 67 other test files (including updated `src/features/workout/ActiveWorkout.test.tsx` [14/14] and `src/hooks/useWorkout.test.tsx` [14/14]) passed.

## Frozen Test File Hashes

frozen:
| Path | SHA-1 (`git hash-object`) |
|---|---|
| `tests/tsconfig.strict.test.ts` | `c84ffab8dc3467a8cfb9ab9da1ece480fafadeab` |
| `src/utils/generateNextWeekPlan.test.js` | `dac98ced957126b140a35b619507bbe94dba848a` |
| `src/features/workout/ActiveWorkout.test.tsx` | `1a1132547e67cb074cae07151c3d743792a9f2b2` |
| `src/hooks/useWorkout.test.tsx` | `685eeebcc70488b3785907d3a4843d4b1a633284` |
