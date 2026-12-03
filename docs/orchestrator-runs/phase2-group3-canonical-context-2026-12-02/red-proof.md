# Red Proof — `phase2-group3-canonical-context-2026-12-02`

## Test Run Summary

- **Command:** `npm test` (via `fitgen-dev-tools-tester` `run_tests`)
- **Exit code:** `1`
- **Test Files:** `8 failed | 43 passed (51)`
- **Tests:** `39 failed | 900 passed (939)`

## Failing Test Files

- `failed: src/App.test.jsx (1 failed)` — `DataContext` still exposes 21 keys including `isSynced`, `syncError`, and `userData` instead of the 18 canonical keys.
- `failed: src/components/screens/ProfileScreen.test.jsx (19 failed)` — `ProfileScreen.jsx` still reads legacy `userData.profile` / `isSynced` / `syncError` instead of canonical `profile` / `status` / `error`.
- `failed: src/context/AuthContext.test.tsx (1 failed)` — `src/context/AuthContext.ts` does not exist yet (`AuthContext.js` still present).
- `failed: src/context/DataContext.test.tsx (1 failed)` — `src/context/DataContext.ts` does not exist yet (`DataContext.js` still present).
- `failed: src/context/ToastContext.test.tsx (1 failed)` — `src/context/ToastContext.ts` does not exist yet (`ToastContext.js` still present).
- `failed: src/features/dashboard/PlanDashboard.test.jsx (13 failed)` — `PlanDashboard.jsx` still destructures `userData` (`plan`, `history`) and reads legacy `isSynced` / `syncError`.
- `failed: src/features/onboarding/ProfileSetupForm.test.jsx (2 failed)` — `ProfileSetupForm.jsx` still reads legacy `isSynced` / `syncError` instead of canonical `status` / `error`.
- `failed: src/hooks/useUserData.test.jsx (1 failed)` — `useUserData()` still returns 14 keys including `isSynced` and `syncError` instead of the 12 canonical keys.

## Deleted Legacy Test Files

- `deleted: src/context/AuthContext.test.jsx` (replaced by `src/context/AuthContext.test.tsx`)
- `deleted: src/context/DataContext.test.jsx` (replaced by `src/context/DataContext.test.tsx`)

## Frozen Test Hashes

`frozen:`

| File | SHA-1 (`git hash-object`) |
| --- | --- |
| `src/context/AuthContext.test.tsx` | `146c1ce6732ebc8c4fa7b52965c94a5a34db1996` |
| `src/context/DataContext.test.tsx` | `bc51d19ee09b08ee34261ef1a72ce0eaa2fefd9b` |
| `src/context/ToastContext.test.tsx` | `22f6b31b4c8388e02edacad6e189c93d7e76e093` |
| `src/App.test.jsx` | `89458f7cd2f801b054c2ce0fa0784c3e524d02fc` |
| `src/components/screens/LogsScreen.test.jsx` | `34dc7d05032bbedd863128f1c68464cfb2d6f8ad` |
| `src/components/screens/ProfileScreen.test.jsx` | `0f08431915b1eec84d7bcb627f690d2ff13a853d` |
| `src/components/ui/ToastProvider.test.jsx` | `5600f20747ac6b0334eed49ced6d8059ff1d99d2` |
| `src/features/dashboard/PlanDashboard.test.jsx` | `c3b6c5dc33ed4936fdbd405605f124ea53b7f366` |
| `src/features/onboarding/ProfileSetupForm.test.jsx` | `09a261c789dfde22bef6d1f0593a5ddbb7d58888` |
| `src/features/workout/ActiveWorkout.test.jsx` | `4b1d5d1c4373113c55985883bbfec8ca9866a21d` |
| `src/hooks/useUserData.test.jsx` | `40c49a1e439b4bde060fc18029de746b950152f3` |
| `src/hooks/useWorkout.test.jsx` | `f7c6de05879fa6382bb4785cd1f0d79421d11db4` |
