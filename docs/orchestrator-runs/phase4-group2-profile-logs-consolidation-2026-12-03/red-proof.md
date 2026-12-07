# Stage 3 Red Proof — Phase 4 Group 2 (Profile & Logs Consolidation)

## Command & Exit Code
- Command: `npm test` (`vitest run` via `fitgen-dev-tools-tester` MCP `run_tests`)
- Exit code: `1`

## Summary
- Test Files: 6 failed | 52 passed (58)
- Tests: 3 failed | 946 passed (949)

## Failing Test Files
- `failed: src/features/profile/ProfileScreen.test.tsx (1 suite failed — missing ./ProfileScreen)`
- `failed: src/features/profile/ReportIssueModal.test.tsx (1 suite failed — missing ./ReportIssueModal)`
- `failed: src/features/profile/ResetProgramModal.test.tsx (1 failed — legacy ResetProgramModal.jsx does not adopt SyncStatusBanner whitespace-error fallback)`
- `failed: src/features/logs/LogsScreen.test.tsx (1 suite failed — missing ./LogsScreen)`
- `failed: src/views.test.js (1 suite failed — missing ./features/logs/LogsScreen)`
- `failed: src/App.test.jsx (2 failed — src/views.js still imports legacy components/screens/* instead of mocked features/*)`

## Frozen Test Files

```text
frozen:
af5892c27e4b19a749954bf3d91d1a049e599a65  src/features/profile/ProfileScreen.test.tsx
7d8ffd8d05aabb8d995744ed37553fadd4ad30a3  src/features/profile/ReportIssueModal.test.tsx
f1cdeed7567294c8b18aa450e341d59ff1795c55  src/features/profile/ResetProgramModal.test.tsx
ac707dc6a9c6d70931c41f335771a8d8f58da9b1  src/features/logs/LogsScreen.test.tsx
b3d2e79ed1a826e7290d57e0db8549f801a2c660  src/views.test.js
08da19d9ea7204c810a81f6c72fbbeea75b5e82b  src/App.test.jsx
```

## Notes
- Legacy Stage 3 test files confirmed deleted via `git status --short`:
  - `src/components/screens/ProfileScreen.test.jsx`
  - `src/components/screens/LogsScreen.test.jsx`
  - `src/features/profile/ResetProgramModal.test.jsx`
- **Repository `.gitignore` finding:** `.gitignore` line 2 currently contains bare `logs` (instead of `/logs`), which causes Git to ignore `src/features/logs/` (both `LogsScreen.test.tsx` and the upcoming `LogsScreen.tsx`) in `git status`. Vitest and `git hash-object` process `src/features/logs/LogsScreen.test.tsx` normally, but `.gitignore` should be updated to `/logs` before committing or running Stage 8/10 git diff audits.
