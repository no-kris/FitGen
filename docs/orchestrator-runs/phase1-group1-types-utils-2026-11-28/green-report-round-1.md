# Stage 7 Green Report (Round 1) — Phase 1, Group 1

- **Run ID:** `phase1-group1-types-utils-2026-11-28`
- **Spec:** `docs/orchestrator-runs/phase1-group1-types-utils-2026-11-28/spec.md`
- **Command:** `npm test` (via MCP `fitgen-dev-tools-tester:run_tests`)
- **Exit code:** `0`

## Summary

- **Test Files:** 46 passed (46 total) | 0 failed
- **Tests:** 814 passed (814 total) | 0 failed

## Frozen Test Hash Audit

Compared against the orchestrator-recorded amended frozen hash table (including the human-authorized Option B `TS2554` amendment for `src/types/types.test.ts`; Stage 3 original hash `3b5e32bedf832abd31039e8e2b0fd7968e173c74`):

```text
HOLD: src/types/types.test.ts  (bc30743909006194061d5aa1502db2a48ad1f977 — matches human-authorized Option B amendment)
HOLD: src/utils/formatTimer.test.ts  (ecfedb3add42e34930cab4fefa38269e958e9148)
HOLD: src/utils/getUserToken.test.ts  (df800c11de9fcb909678f937b99a8604fc2db8ab)
HOLD: src/utils/generateInitialPlan.test.js  (a738ea2212c6eb96b218b54e31c45302f6deb713)
HOLD: src/utils/generateNextWeekPlan.test.js  (bda8e7198400fb3b8e6b80b05d383061ea7c92c1)
```

## Added / Removed Test File Audit

Audited via MCP `fitgen-dev-tools-tester:git_status_diff` (`mode: "status"`):

```text
added: none
removed: none
```
