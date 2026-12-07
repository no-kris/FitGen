# Red Proof — `phase2-group1-services-api-2026-12-02`

- Command: `npm test` (`vitest run` via `fitgen-dev-tools-tester` MCP `run_tests`)
- Exit code: `1`
- Summary: `8 failed | 42 passed (50)` test files; `39 failed | 892 passed (931)` tests

## Failing Test Files

- `failed: src/services/api/httpRetry.test.ts (31 failed)`
- `failed: src/hooks/useAuth.test.js (2 failed)`
- `failed: src/features/auth/AuthModal.test.jsx (1 failed)`
- `failed: src/services/api/callModel.test.js (1 failed)`
- `failed: src/shared/formatRetryWait.test.js (1 failed)`
- `failed: src/services/storage/activeWorkoutStore.test.js (1 failed)`
- `failed: src/services/firebase/authServices.test.js (1 failed)`
- `failed: src/services/firebase/firebaseHelper.test.js (1 failed)`

All 39 failures are clean spec assertions (missing `.ts` modules `httpRetry.ts`, `callModel.ts`, `activeWorkoutStore.ts`, `authServices.ts`, `firebaseHelper.ts`; remaining `emailService.js` and old signup toast wording `"Account successfully created! Welcome email sent."`). Zero syntax, import, or unrelated errors. `src/components/screens/ProfileScreen.test.jsx` had its obsolete `emailService` mock removed and passed (19/19).

## Frozen Test Hashes (`git hash-object`)

`frozen:`

| Test File | SHA-1 Hash |
|---|---|
| `src/services/api/httpRetry.test.ts` | `570e808379bca43ec262d1bc59983ad644132b89` |
| `src/hooks/useAuth.test.js` | `2d62ababf3cb8995818bc189b47d2673fb9b2266` |
| `src/features/auth/AuthModal.test.jsx` | `eba5c1fa9b2a12f25c4f51868acf700d204b0a48` |
| `src/components/screens/ProfileScreen.test.jsx` | `ec7fdd60086960525e1eb54e25b764bdc8451c35` |
| `src/services/api/callModel.test.js` | `43aa11b13f909573c8e802eb262026faa68bf38d` |
| `src/shared/formatRetryWait.test.js` | `ae2fdd78967f2285285220331cd4f079e202b2cf` |
| `src/services/storage/activeWorkoutStore.test.js` | `fc6ab29fbe1b7b989da2494b14356673d06366cf` |
| `src/services/firebase/authServices.test.js` | `6951b90ce77855c2ef6ff15247abbfe1be5e26f4` |
| `src/services/firebase/firebaseHelper.test.js` | `30cda893d819a25a212f5d9288ab478c330b9461` |
