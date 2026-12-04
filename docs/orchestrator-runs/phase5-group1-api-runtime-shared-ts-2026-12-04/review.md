# Code Review — Round 1

- **Run ID:** `phase5-group1-api-runtime-shared-ts-2026-12-04`
- **Stage:** Stage 10 (Reviewer — Round 1)
- **Spec:** `docs/orchestrator-runs/phase5-group1-api-runtime-shared-ts-2026-12-04/spec.md`
- **Verdict:** **PASS**

---

## Summary

The working tree diff satisfies all 7 Acceptance Criteria in `spec.md`, adheres strictly to `.memory/knowledge/coding-standards.md`, preserves 100% of existing runtime behavior, HTTP wire contracts, and secret-hygiene invariants, and keeps all 12 Stage 3 frozen test files untouched (`12/12 HOLD`, `65/65` test files, `1038/1038` tests passing). No blocking defects or regressions were found.

---

## Acceptance Criteria Audit

| AC | Requirement | Verdict | Notes |
| --- | --- | --- | --- |
| **AC #1** | Shared & Utils Migration | **PASS** | `src/shared/{validation,parseSetsCount,parseRestSeconds,normalizeProfileText,formatRetryWait}.ts` and thin re-exports `src/utils/{parseSetsCount,parseRestSeconds,normalizeProfileText}.ts` created; all 8 replaced `.js` files deleted. All `src/shared/*.ts` files have zero `import` statements and zero browser/Node/env globals. |
| **AC #2** | Rate Limit Modularization | **PASS** | `api/_rateLimit.js` (383 LOC) split cleanly into `api/_rateLimitConfig.ts` (243 LOC) + `api/_rateLimit.ts` (226 LOC) and deleted. `api/_rateLimit.ts` re-exports all runtime symbols and types from `./_rateLimitConfig` (`export * from "./_rateLimitConfig"`), preserving all 11 required exports and identical Lua script / Upstash REST EVAL / fail-closed 503 behavior. |
| **AC #3** | Auth & Utils Modularization | **PASS** | `api/_utils.js` (277 LOC) split cleanly into `api/_firebaseAuth.ts` (204 LOC) + `api/_utils.ts` (122 LOC) and deleted. `api/_utils.ts` re-exports `decodeJwtPayload`, `verifyFirebaseToken`, and all auth types, preserving all 5 required runtime exports and exact `corsHeaders`, `createJsonResponse`, and `withAuth` behavior. |
| **AC #4** | AI Client, Extractor & Endpoints | **PASS** | `api/_aiClient.ts` (200 LOC), `api/_extractJsonFromText.ts` (126 LOC), `api/generatePlan.ts` (86 LOC), and `api/generateWeek.ts` (94 LOC) created; all 4 `.js` predecessors deleted. Both endpoints retain `export const config = { runtime: "edge" };`, `withAuth()`, `createJsonResponse()`, exact status codes (`200`, `400`, `401`, `403`, `405`, `422`, `429`, `500`, `502`, `503`, `504`), error payload contracts (`ApiErrorResponse`), and rate-limit header forwarding. |
| **AC #5** | Group 2 Interoperability | **PASS** | `api/_validatePlan.js`, `api/_requestValidation.js`, and `api/_prompts.js` remain `.js` with surgical extensionless specifier updates to `../src/shared/*` only (leaving `./_prompts.js` untouched in `_requestValidation.js`). `src/services/api/httpRetry.ts` updated to extensionless `../../shared/formatRetryWait`. |
| **AC #6** | Edge & Vercel Hygiene | **PASS** | Only `api/generatePlan.ts` and `api/generateWeek.ts` are non-`_` files in `api/`; zero `*.test.*` files exist under `api/`; zero Node-only imports exist in `api/` or `src/shared/`. |
| **AC #7** | Quality Gates | **PASS** | Confirmed in `verification.md`: `npx eslint src api tests` (exit 0), `npm run typecheck` (exit 0), `npm test` (exit 0 — 65/65 files, 1038/1038 tests), `npm run build` (exit 0). |

---

## Line-by-Line Diff & Standards Audit

1. **Type Safety & Simplicity Guardrails:**
   - Zero `any` usages across all 16 new/migrated production `.ts` files and 3 new `.test.ts` files.
   - Strict-ready `unknown` narrowing in all `catch` blocks (`api/_utils.ts`, `api/_rateLimit.ts`, `api/_aiClient.ts`, `api/_firebaseAuth.ts`, `api/_extractJsonFromText.ts`).
   - Discriminated unions (`FirebaseAuthResult`, `RateLimitResult`) narrow cleanly without unsafe casts.
   - Intentional Group-1-only narrowing (`reqCheck.data as GeneratePlanRequest`, `planCheck.plan as WorkoutPlan`, `reqCheck.data as GenerateWeekRequest`, `planCheck.plan as NextWeekPlanResult`) matches Spec Section 4.4 pending Group 2 conversion of `_requestValidation.js` and `_validatePlan.js`, and aligns with `src/types/api.ts` and `src/types/plan.ts`.
2. **Behavioral & Wire-Contract Parity:**
   - Diffed every deleted `.js` file line-by-line against its `.ts` replacement(s). All regexes, bounds (`LIMIT_MIN/MAX`, `WINDOW_SEC_MIN/MAX`, `TIMEOUT_MS_MIN/MAX`), Lua script lines, CORS headers, JSON response payloads, HTTP status codes, timer cleanup (`finally { clearTimeout(timerId) }`), and fallback/timeout rules are preserved verbatim.
   - Zero Firestore or `localStorage` data shape changes; zero direct `localStorage` access or inline styles introduced.
3. **Secret Hygiene:**
   - Verified `PROVIDER_API_KEY`, `UPSTASH_REDIS_REST_TOKEN`, `UPSTASH_REDIS_REST_URL`, `VITE_FIREBASE_API_KEY`, raw invalid env values, raw upstream response bodies, and user prompts are never logged or returned in error payloads.
4. **Scope & Test Integrity:**
   - `git status --short` and `git diff --stat` confirm zero unintended edits outside the approved spec.
   - All 12 Stage 3 test files (9 updated + 3 new) match their frozen SHA-1 hashes in `red-proof.md` (`green-report-round-1.md`).
   - All native-ESM `/* @vite-ignore */` `file://` imports in the targeted suites were migrated to static Vitest extensionless imports.

---

## Non-Blocking Observations

- **Module LOC vs `<= ~200 LOC` guideline:** `api/_firebaseAuth.ts` (204 LOC), `api/_rateLimit.ts` (226 LOC), and `api/_rateLimitConfig.ts` (243 LOC) sit slightly above 200 total lines; in `_rateLimitConfig.ts`, 74 of those lines are the exported TypeScript interfaces/types mandated verbatim in Spec Section 4.2 (~145 LOC of runtime logic). All modules remain single-responsibility and readable, and splitting further would diverge from the approved spec's file boundaries. No action required.

---

```text
HANDOFF
phase: 10
from: reviewer
to: orchestrator
status: pass
files: docs/orchestrator-runs/phase5-group1-api-runtime-shared-ts-2026-12-04/review.md
contract: PASS — All 7 spec Acceptance Criteria, coding standards, Edge/Vercel hygiene, secret hygiene, wire-contract parity, and Stage 3 frozen test integrity (12/12 HOLD) verified with zero blocking findings. Ready for human commit approval.
evidence: fitgen-dev-tools-reviewer.git_status_diff (status, diff_stat, diff) -> exitCode 0; read spec.md, red-proof.md, green-report-round-1.md, verification.md, .memory/knowledge/coding-standards.md, src/types/{api,plan}.ts, all 16 new/migrated .ts production files, 4 modified import files, and 3 new .test.ts files
open: orchestrator (present final verdict and changed files to human for commit approval)
```
