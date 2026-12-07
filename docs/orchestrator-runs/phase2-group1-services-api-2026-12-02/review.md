# Review Report (Round 1) — `phase2-group1-services-api-2026-12-02`

## Verdict: PASS

All acceptance criteria (AC-1 through AC-7), coding standards, contract invariants, and diff-scope boundaries are satisfied with zero blocking defects.

---

## Acceptance Criteria Checklist

| AC | Requirement | Status | Verification Evidence |
|---|---|---|---|
| **AC-1** | Leaf services migrated (`activeWorkoutStore.ts`, `authServices.ts`, `firebaseHelper.ts`), `.js` counterparts deleted, exports/guards/error messages/`localStorage` keys preserved 1:1 | **PASS** | All three `.ts` files created with exact exported contracts (`STORAGE_KEYS`, `activeWorkoutStore`, `authService` 7 methods, `auth`, `db`); `.js` files deleted (`git status --short`); exact runtime guards, error strings, and `fitgen:active:v1` / `fitgen-active` keys verified line-by-line against deleted `.js` sources. |
| **AC-2** | EmailJS welcome-email removed (`emailService.js` deleted, no `emailService.ts`, `@emailjs/browser` removed from `package.json` & `package-lock.json`, `useAuth.js` updated); `ProfileScreen.jsx` "Report Issue" untouched | **PASS** | `src/services/api/emailService.js` deleted; no `emailService.ts`; `@emailjs/browser` removed cleanly from `package.json` (`-1` line) and `package-lock.json` (`-10` lines); `src/hooks/useAuth.js` removes import/call and updates signup toast to `"Account successfully created!"`; `src/components/screens/ProfileScreen.jsx` untouched (`handleReport` `mailto:${import.meta.env.VITE_DEV_EMAIL}` verified at lines 89–96). |
| **AC-3** | `callModel` split into `httpRetry.ts` + `callModel.ts`; `callModel.js` removed; compatibility re-exports preserved | **PASS** | `src/services/api/callModel.js` deleted; retry/backoff/`ApiError`/error parsing live in `src/services/api/httpRetry.ts` and endpoint resolution/auth guard/envelope validation/AI calls live in `src/services/api/callModel.ts`; `callModel.ts` re-exports `ApiError`, `parseRetryAfterSeconds`, `isRetryableStatus`, `isRetryableResponse`, `type ApiErrorInit`, plus `resolveEndpointUrl`, `requestAiEndpoint`, `requestInitialPlan`, `requestNextWeekPlan`, and default export `requestAiEndpoint`. *(See non-blocking note on formatted line count below.)* |
| **AC-4** | Single source of truth for `formatRetryWait` & zero prompt/JSON-extraction leakage | **PASS** | `src/services/api/httpRetry.ts:1` imports `{ formatRetryWait } from "../../shared/formatRetryWait.js"` with no duplicated helper; neither `httpRetry.ts` nor `callModel.ts` contains prompt text or JSON-extraction logic (also enforced by `callModel.test.js` and `formatRetryWait.test.js`). |
| **AC-5** | Zero persisted data-shape or HTTP API contract regressions | **PASS** | Persisted `localStorage` (`ActiveWorkoutDraft`, `fitgen:active:v1`, `fitgen-active`) and Firestore initialization (`persistentLocalCache` + `persistentMultipleTabManager`) unchanged; `/api/generatePlan` and `/api/generateWeek` request/response/error/retry semantics (3 attempts, exponential backoff, retry `422`/`5xx`/network/timeout, fast-fail `4xx` & `503 RATE_LIMIT_UNAVAILABLE`) match `callModel.js` 1:1; `generateInitialPlan.ts`, `generateNextWeekPlan.ts`, and `getUserToken.ts` remain 100% compatible with zero edits. |
| **AC-6** | Lightweight TS hygiene: zero `any` in new `.ts` files; domain types imported from `src/types/` | **PASS** | Zero `any` occurrences across all 5 new `.ts` modules and `httpRetry.test.ts`; `activeWorkoutStore.ts`, `httpRetry.ts`, and `callModel.ts` import domain/API types from `../../types`; plain `interface` / `type` definitions used throughout. |
| **AC-7** | Quality gates green (`npm test`, `npx eslint src api tests`, `npm run typecheck`, `npm run build`) | **PASS** | Confirmed in `verification.md`: `eslint` exit 0, `typecheck` exit 0, `npm test` exit 0 (`50/50` files, `931/931` tests), `vite build` exit 0 (`1778` modules transformed, `4.33s`). |

---

## Coding Standards & Boundary Audit

- **Styling / React:** No UI components or CSS files were modified; zero inline styles introduced.
- **Storage:** `localStorage` is accessed solely inside `src/services/storage/activeWorkoutStore.ts` with versioned `STORAGE_KEYS` and `try/catch` guards.
- **Firebase / Auth:** `firebaseHelper.ts` preserves Capacitor-safe `[indexedDBLocalPersistence, browserLocalPersistence]` auth persistence and persistent multi-tab Firestore cache (never `getFirestore`); `authServices.ts` exposes strictly the 7 email-auth methods; zero un-awaited Firestore writes.
- **API Boundary:** Client reads only `import.meta.env.VITE_*`; all model traffic remains routed through `src/services/api/callModel.ts`; no server-only env vars leak into `src/`.
- **Test Integrity & Process Audit:**
  - Stage 3 `red-proof.md` recorded 8 failing test files (`39 failed | 892 passed`) and 9 frozen SHA-1 hashes.
  - Stage 7 `green-report-round-1.md` confirmed `50/50` test files (`931/931` tests) passing with 8/9 hashes holding verbatim and 1/9 (`src/services/storage/activeWorkoutStore.test.js`) updated under explicit human authorization (logged in `log.md`) to replace cross-realm jsdom `new URL(..., import.meta.url)` with `dirname(fileURLToPath(import.meta.url))` + `resolve(...)` and re-frozen at `82db175a7c8d29c6cb63becf79316e4dee120a45`.
  - Stage 5 replacement deletions of the 5 `.js` files were executed by the human as logged in `log.md`.
- **Diff Scope (`git status --short` & `git diff --stat`):**
  - 16 tracked files changed (`70 insertions(+), 581 deletions(-)`): `package.json`, `package-lock.json`, `src/hooks/useAuth.js`, 5 deleted `.js` services, and 8 spec-approved test file updates.
  - 6 new untracked code/test files: `activeWorkoutStore.ts`, `firebaseHelper.ts`, `authServices.ts`, `httpRetry.ts`, `callModel.ts`, `httpRetry.test.ts` (plus run artifacts under `docs/orchestrator-runs/phase2-group1-services-api-2026-12-02/`).
  - Out-of-scope files (`AGENTS.md`, `.memory/*`, `MODULARIZATION_TS_PLAN.md`, `src/components/screens/ProfileScreen.jsx`, `src/services/firebase/firestoreServices.js`, `src/context/*`, `src/utils/*`, `src/types/*`, `src/shared/*`, `api/*`) are completely untouched.

---

## Findings

### Blocking Findings
None.

### Non-Blocking Notes
1. **Formatted line count on `httpRetry.ts` (224 LOC) and `callModel.ts` (176 LOC) vs `~160 LOC` approximate target in AC-3:** Both modules implement strictly the functions, interfaces, and re-exports defined in Spec Sections 3.5–3.6 with zero extraneous logic or duplication; the extra lines come purely from TypeScript interface/type declarations, blank lines, and multi-line argument formatting matching the repository's 2-space style. Acceptable as-is.
2. **Post-run follow-up items (already tracked in Spec Section 4.4–4.5, out of scope for this run):**
   - Update prose references from `callModel.js` -> `callModel.ts` and remove `EmailJS` / `emailService.js` notes in `AGENTS.md`, `.memory/knowledge/coding-standards.md`, `.memory/knowledge/testing.md`, and `MODULARIZATION_TS_PLAN.md` in a separate docs follow-up commit.
   - Remove unused `VITE_EMAILJS_SERVICE_ID`, `VITE_EMAILJS_TEMPLATE_ID`, and `VITE_EMAILJS_PUBLIC_KEY` from local untracked `.env` and Vercel project settings (keeping `VITE_DEV_EMAIL` for "Report Issue").
