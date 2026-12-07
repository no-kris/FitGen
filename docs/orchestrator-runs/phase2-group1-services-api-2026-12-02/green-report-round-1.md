# Green Report (Round 1) — `phase2-group1-services-api-2026-12-02`

- Command: `npm test` (`vitest run` via `fitgen-dev-tools-tester` MCP `run_tests`)
- Exit code: `0`
- Summary: `50 passed (50)` test files; `931 passed (931)` tests (`0` failed)

## Frozen Test Hash Audit (`git hash-object`)

- `HOLD: src/services/api/httpRetry.test.ts` (`570e808379bca43ec262d1bc59983ad644132b89`)
- `HOLD: src/hooks/useAuth.test.js` (`2d62ababf3cb8995818bc189b47d2673fb9b2266`)
- `HOLD: src/features/auth/AuthModal.test.jsx` (`eba5c1fa9b2a12f25c4f51868acf700d204b0a48`)
- `HOLD: src/components/screens/ProfileScreen.test.jsx` (`ec7fdd60086960525e1eb54e25b764bdc8451c35`)
- `HOLD: src/services/api/callModel.test.js` (`43aa11b13f909573c8e802eb262026faa68bf38d`)
- `HOLD: src/shared/formatRetryWait.test.js` (`ae2fdd78967f2285285220331cd4f079e202b2cf`)
- `CHANGED: src/services/storage/activeWorkoutStore.test.js` (`fc6ab29fbe1b7b989da2494b14356673d06366cf` -> `82db175a7c8d29c6cb63becf79316e4dee120a45`) — human-authorized Stage 7 fix replacing jsdom `new URL(..., import.meta.url)` with `dirname(fileURLToPath(import.meta.url))` + `resolve(...)` so `node:fs` `existsSync` works under `// @vitest-environment jsdom`; re-frozen at `82db175a7c8d29c6cb63becf79316e4dee120a45`.
- `HOLD: src/services/firebase/authServices.test.js` (`6951b90ce77855c2ef6ff15247abbfe1be5e26f4`)
- `HOLD: src/services/firebase/firebaseHelper.test.js` (`30cda893d819a25a212f5d9288ab478c330b9461`)

## Added / Removed Test File Audit (`git status --short`)

- `added: none`
- `removed: none`
