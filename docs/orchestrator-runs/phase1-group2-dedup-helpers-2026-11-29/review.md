# Code Review — `phase1-group2-dedup-helpers-2026-11-29` (Round 1)

- **Stage:** Stage 10 (`reviewer`, Round 1)
- **Verdict:** **PASS**
- **Reviewed against:**
  - `.memory/knowledge/coding-standards.md`
  - `docs/orchestrator-runs/phase1-group2-dedup-helpers-2026-11-29/spec.md`
  - `docs/orchestrator-runs/phase1-group2-dedup-helpers-2026-11-29/red-proof.md`
  - `docs/orchestrator-runs/phase1-group2-dedup-helpers-2026-11-29/green-report-round-1.md`
  - `docs/orchestrator-runs/phase1-group2-dedup-helpers-2026-11-29/verification.md`
- **Git inspection tool:** `fitgen-dev-tools-reviewer` MCP (`git_status_diff` modes `status`, `diff_stat`, `diff`)

---

## 1. Diff & Scope Audit

`git status --short` and `git diff --stat` confirm strictly scoped changes with zero unrelated reformatting, renames, or config/tooling churn:

- **Modified tracked files (8):** `8 files changed, 34 insertions(+), 363 deletions(-)`
  - `api/_prompts.js`
  - `api/_rateLimit.js`
  - `api/_requestValidation.js`
  - `api/_validatePlan.js`
  - `src/services/api/callModel.js`
  - `src/utils/normalizeProfileText.js`
  - `src/utils/parseRestSeconds.js`
  - `src/utils/parseSetsCount.js`
- **New production files (`src/shared/`, 5):**
  - `src/shared/validation.js`
  - `src/shared/parseSetsCount.js`
  - `src/shared/parseRestSeconds.js`
  - `src/shared/normalizeProfileText.js`
  - `src/shared/formatRetryWait.js`
- **New colocated test files (`src/shared/`, 3):**
  - `src/shared/validation.test.js` (84 LOC)
  - `src/shared/parseRestSeconds.test.js` (100 LOC)
  - `src/shared/formatRetryWait.test.js` (180 LOC)
- **Out-of-scope protections honored:** No edits to `src/types/`, `src/utils/*.ts`, `tsconfig.json`, `eslint.config.js`, `vitest.config.js`, `vite.config.js`, `package.json`, `mcp/devToolsMcpServer.js`, UI/CSS, hooks, or existing test suites.

---

## 2. Acceptance Criteria Verification

| AC | Requirement | Status | Notes |
| --- | --- | --- | --- |
| **AC-1** | `isPlainObject` & `normalizeWeekday` in `src/shared/validation.js` | PASS | Exact `value !== null && typeof value === "object" && !Array.isArray(value)` check (accepts `Object.create(null)`). `WEEKDAY_MAP` is `Object.freeze(...)` with all 18 canonical/abbreviated weekday keys from `api/_validatePlan.js` and `api/_requestValidation.js` (matching Section 4A.1 verbatim), prototype-safe `Object.hasOwn` lookup, single trailing-dot strip, and clean JSDoc type predicate/union annotations. |
| **AC-2** | `parseStrictRestSeconds` & `parseRestSeconds` in `src/shared/parseRestSeconds.js` | PASS | Exports `DEFAULT_REST_SECONDS = 90`, `parseStrictRestSeconds` (`number \| null`), `parseRestSeconds` (`parseStrictRestSeconds(input) ?? DEFAULT_REST_SECONDS`, single-arg without fallback footgun), and default export. `api/_validatePlan.js` keeps `sanitizeRestSeconds` falling through from `exercise.restSeconds` to `exercise.rest` before defaulting to `90`. |
| **AC-3** | `parseSetsCount` in `src/shared/parseSetsCount.js` | PASS | Exports `DEFAULT_SETS_COUNT = 3`, `parseSetsCount`, and default export with byte-for-byte behavioral parity; `api/_validatePlan.js` calls `parseSetsCount(rawExercise.sets)` directly. |
| **AC-4** | `normalizeProfileText` in `src/shared/normalizeProfileText.js` | PASS | Exports named and default `normalizeProfileText`; non-mutating legacy array handling and `"None"` fallback preserved identically. |
| **AC-5** | `formatRetryWait` in `src/shared/formatRetryWait.js` | PASS | Exports named and default `formatRetryWait` with exact `< 60` seconds / `>= 60` `Math.ceil(n / 60)` minutes logic. |
| **AC-6** | Single source of truth & preserved public exports | PASS | `src/utils/{parseSetsCount,parseRestSeconds,normalizeProfileText}.js` are thin re-exports; `api/_prompts.js` re-exports `normalizeProfileText`; `api/_rateLimit.js` re-exports `formatRetryWait`; `api/_requestValidation.js` imports directly from `src/shared/`; all duplicated helper bodies and dead constants (`WEEKDAY_MAP`, `SETS_*_PATTERN`, `REST_*_PATTERN`, `DEFAULT_EMPTY_VALUE`, `isEmptyOrNone`, etc.) are removed from all 5 consumers. |
| **AC-7** | Edge & Native Node ESM compatibility | PASS | All 5 `src/shared/*.js` modules have zero imports and zero env/DOM/React/Firebase/Node-builtin references. All relative imports from `api/*.js` and `src/` use explicit `.js` extensions; native Node ESM dynamic imports (`/* @vite-ignore */`) succeed across all 6 `api/*.js` modules. |
| **AC-8** | Verification gates & frozen test integrity | PASS | Stage 8 `verification.md` verified exit code `0` for `npx eslint src api tests`, `npm run typecheck`, `npm test` (49/49 files, 896/896 tests), and `npm run build` (1798 modules). All 3 frozen SHA-1 hashes match Stage 4 `red-proof.md` and Stage 7 `green-report-round-1.md` byte-for-byte. |

---

## 3. Coding Standards & Contract Compliance

- **Formatting & style:** 2-space indentation, double quotes, semicolons, trailing commas in multi-line literals, clean JSDoc annotations for TypeScript `allowJs: true` inference.
- **No forbidden patterns:** Zero inline styles, zero direct `localStorage` access, zero Firestore writes, zero `process.env` / `import.meta.env` usage in `src/shared/`, zero model provider calls outside `callModel.js`.
- **Data shapes & API contracts:** Persisted Firestore/localStorage shapes and `/api/generatePlan` + `/api/generateWeek` request/response contracts are completely unchanged.
- **Test quality:** The 3 new test files are compact (84–180 LOC), table-driven (`it.each`), cover behavioral parity, strict-vs-default fallback semantics, reference identity (`===`), native Node ESM loading, Edge-safety hygiene, and consumer deduplication hygiene.

---

## 4. Findings

- **Blocking findings:** None.
- **Non-blocking observations (informational only):**
  - `spec.md` prose referred to "19-key `WEEKDAY_MAP`" while Section 4A.1 explicitly listed the 18 keys originally present in both `api/_validatePlan.js` and `api/_requestValidation.js`. `src/shared/validation.js` and `src/shared/validation.test.js` faithfully preserve all 18 original keys with zero behavioral drift.
  - Pre-existing inline object checks in `api/_prompts.js` (`formatRecentWorkouts`) and `api/_rateLimit.js` (`checkRateLimit`) were intentionally left untouched per `spec.md` Section 1 ("Explicit Non-Goals").

---

## 5. Verdict

**PASS** — Ready to report to human for commit/finalization approval.
