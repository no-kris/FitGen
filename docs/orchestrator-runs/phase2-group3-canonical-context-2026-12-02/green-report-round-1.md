# Green Report (Round 1) — `phase2-group3-canonical-context-2026-12-02`

## Test Run Summary

- **Command:** `npm test` (via `fitgen-dev-tools-tester` `run_tests`)
- **Exit code:** `0`
- **Test Files:** `51 passed (51)`
- **Tests:** `939 passed (939)`

## Frozen Test Integrity Audit

- `AMENDED (human-authorized jsdom URL fix): src/context/AuthContext.test.tsx` (`146c1ce6732ebc8c4fa7b52965c94a5a34db1996` -> `0d7c15d7c0eef4dcb4344e2019bb27d41227427e`)
- `AMENDED (human-authorized jsdom URL fix): src/context/DataContext.test.tsx` (`bc51d19ee09b08ee34261ef1a72ce0eaa2fefd9b` -> `de65b79365b42e58f30ddb314c5f45556bdb55a1`)
- `AMENDED (human-authorized jsdom URL fix): src/context/ToastContext.test.tsx` (`22f6b31b4c8388e02edacad6e189c93d7e76e093` -> `6c4d9fefc55021aa99ca8ba58a11e3fde0538730`)
- `HOLD: src/App.test.jsx` (`89458f7cd2f801b054c2ce0fa0784c3e524d02fc`)
- `HOLD: src/components/screens/LogsScreen.test.jsx` (`34dc7d05032bbedd863128f1c68464cfb2d6f8ad`)
- `HOLD: src/components/screens/ProfileScreen.test.jsx` (`0f08431915b1eec84d7bcb627f690d2ff13a853d`)
- `HOLD: src/components/ui/ToastProvider.test.jsx` (`5600f20747ac6b0334eed49ced6d8059ff1d99d2`)
- `HOLD: src/features/dashboard/PlanDashboard.test.jsx` (`c3b6c5dc33ed4936fdbd405605f124ea53b7f366`)
- `HOLD: src/features/onboarding/ProfileSetupForm.test.jsx` (`09a261c789dfde22bef6d1f0593a5ddbb7d58888`)
- `HOLD: src/features/workout/ActiveWorkout.test.jsx` (`4b1d5d1c4373113c55985883bbfec8ca9866a21d`)
- `HOLD: src/hooks/useUserData.test.jsx` (`40c49a1e439b4bde060fc18029de746b950152f3`)
- `HOLD: src/hooks/useWorkout.test.jsx` (`f7c6de05879fa6382bb4785cd1f0d79421d11db4`)

### Amendment Details

In `src/context/AuthContext.test.tsx`, `src/context/DataContext.test.tsx`, and `src/context/ToastContext.test.tsx`, `existsSync(new URL("./<Name>.{ts,js}", import.meta.url))` failed under `// @vitest-environment jsdom` because jsdom replaces global `URL` with its own implementation not recognized by `node:fs`. Per explicit human authorization, those 3 calls were replaced with `existsSync(resolve(dirname(fileURLToPath(import.meta.url)), "<Name>.{ts,js}"))` via `node:path` + `node:url`, preserving the exact `.ts` exists (`true`) and `.js` absent (`false`) assertions without weakening any checks.

## Added / Removed Test File Audit (Post-Stage-3)

- `added: none`
- `removed: none`
