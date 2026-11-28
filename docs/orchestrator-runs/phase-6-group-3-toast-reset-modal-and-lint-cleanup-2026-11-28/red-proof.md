# Red Proof — Phase 6 Group 3 (`phase-6-group-3-toast-reset-modal-and-lint-cleanup-2026-11-28`)

## Command & Exit Code

- **Command:** `npm test` (via `fitgen-dev-tools-tester` `run_tests`)
- **Exit code:** `1`

## Summary

- **Test Files:** `6 failed | 37 passed (43)`
- **Tests:** `37 failed | 753 passed (790)`
- **Untouched Regression Lock:** `src/components/screens/ProfileScreen.test.jsx` (`19 passed`, unmodified)

## Failing Test Files

- `failed: src/components/ui/Toast.test.jsx (16 failed)`
- `failed: src/components/ui/ToastProvider.test.jsx (7 failed)`
- `failed: src/features/profile/ResetProgramModal.test.jsx (5 failed)`
- `failed: src/hooks/useAuth.test.js (2 failed)`
- `failed: src/features/auth/AuthModal.test.jsx (6 failed)`
- `failed: src/App.test.jsx (1 failed)`

Every failure is a clean Vitest `AssertionError` written for the approved spec (`AC-1` through `AC-5`): missing new modules (`Toast.jsx`, `ToastProvider.jsx`, `ToastContext.js`, `ResetProgramModal.jsx`) and unimplemented `showToast` / optional `setShowAuth` behavior in `useAuth.js`. Zero syntax errors, import errors, or unrelated regressions.

## Frozen Test Hashes

```text
frozen:
f74f965662b43a7381e851c9b3584c43e3809b92  src/components/ui/Toast.test.jsx
05ced4d33f9aaeeb9cccf0be26d33c6a03a35881  src/components/ui/ToastProvider.test.jsx
eb0ba4f17762ae05bb93fd8915e42244d6f5bad2  src/features/profile/ResetProgramModal.test.jsx
511858171456f94d0e63fa7571fa756d750166c3  src/hooks/useAuth.test.js
1a51692bec5f0e553f919d2ded1cc7bf6a2cc842  src/features/auth/AuthModal.test.jsx
bb6ae2bbe8ec87ede8ea65d8f0b1411f822a2f0c  src/App.test.jsx
```
