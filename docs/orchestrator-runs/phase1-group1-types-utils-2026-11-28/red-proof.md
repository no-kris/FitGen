# Stage 3 Red Proof — Phase 1, Group 1

- **Run ID:** `phase1-group1-types-utils-2026-11-28`
- **Spec:** `docs/orchestrator-runs/phase1-group1-types-utils-2026-11-28/spec.md`
- **Command:** `npm test` (via MCP `fitgen-dev-tools-tester:run_tests`)
- **Exit code:** `1`

## Summary

- **Test Files:** 5 failed | 41 passed (46 total)
- **Tests:** 11 failed | 803 passed (814 total)
- **Failure classification:** Every failure is a clean `AssertionError` for unimplemented spec artifacts (`src/types/*.ts` creation/purity and `.js` → `.ts` migration of the 4 utilities). Zero syntax errors, zero import errors, zero unrelated failures.

## Failing Test Files

```text
failed: src/types/types.test.ts (7 failed)
failed: src/utils/formatTimer.test.ts (1 failed)
failed: src/utils/getUserToken.test.ts (1 failed)
failed: src/utils/generateInitialPlan.test.js (1 failed)
failed: src/utils/generateNextWeekPlan.test.js (1 failed)
```

## Frozen Test Hashes

```text
frozen:
3b5e32bedf832abd31039e8e2b0fd7968e173c74  src/types/types.test.ts
ecfedb3add42e34930cab4fefa38269e958e9148  src/utils/formatTimer.test.ts
df800c11de9fcb909678f937b99a8604fc2db8ab  src/utils/getUserToken.test.ts
a738ea2212c6eb96b218b54e31c45302f6deb713  src/utils/generateInitialPlan.test.js
bda8e7198400fb3b8e6b80b05d383061ea7c92c1  src/utils/generateNextWeekPlan.test.js
```
