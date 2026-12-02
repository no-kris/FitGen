# Spec: Phase 1, Group 2 — Deduplicate Shared Pure Helpers (`src/` & `api/`)

## 1. Summary & Scope

### Objective
Eliminate the 6 pure helper implementations currently duplicated between `src/` and `api/` (and across `api/` modules) by extracting them into a single, Edge-safe, zero-dependency shared layer under `src/shared/`, with **zero behavioral, persisted data-shape, or API contract regressions**:

1. `isPlainObject` — currently duplicated in `api/_validatePlan.js` and `api/_requestValidation.js`
2. `normalizeWeekday` — currently duplicated in `api/_validatePlan.js` and `api/_requestValidation.js`
3. `parseSetsCount` — currently duplicated between `src/utils/parseSetsCount.js` and `api/_validatePlan.js` (`sanitizeSetsCount`)
4. `parseRestSeconds` / `parseStrictRestSeconds` — currently duplicated between `src/utils/parseRestSeconds.js` and `api/_validatePlan.js`
5. `normalizeProfileText` — currently duplicated between `src/utils/normalizeProfileText.js` and `api/_prompts.js`
6. `formatRetryWait` — currently duplicated between `api/_rateLimit.js` and `src/services/api/callModel.js`

### Explicit Non-Goals (Out of Scope)
- **No data-shape or API contract changes:** Firestore (`users/{uid}`, `users/{uid}/workouts/{id}`), `localStorage` (`fitgen:active:v1`), and `/api/generatePlan` + `/api/generateWeek` request/response payloads remain byte-for-byte compatible.
- **Phase 1 Group 1 & Group 3 are out of scope:** `src/types/` and `src/utils/{formatTimer,getUserToken,generateInitialPlan,generateNextWeekPlan}.ts` are already in place and must not be modified.
- **Phase 5 `api/` TypeScript conversion and modularization are out of scope:** `api/*.js` files stay `.js`, and other helpers inside `api/_validatePlan.js`, `api/_requestValidation.js`, `api/_prompts.js`, `api/_rateLimit.js`, and `api/_utils.js` (e.g., `resolveDurationMinutes`, inline object checks in `_utils.js` / `_rateLimit.js` / `_prompts.js`) are not refactored in this group.
- **No build/tooling/MCP config churn:** `tsconfig.json`, `eslint.config.js`, `vitest.config.js`, `vite.config.js`, `package.json`, and `mcp/devToolsMcpServer.js` remain untouched.
- **No UI, hook, or styling changes:** Existing `src/` consumers keep their current imports untouched via thin re-exports in `src/utils/`.

---

## 2. Current Duplication Audit & Behavioral Parity Analysis

Every pair of duplicated helpers was inspected line by line. Five of the six helpers are already character-for-character identical in behavior; **one (`parseRestSeconds` vs `parseStrictRestSeconds`) has a critical fallback difference that MUST be preserved**.

| # | Helper | Current Copies | Parity Result | Behavioral Preservation Strategy |
|---|---|---|---|---|
| 1 | `isPlainObject` | `api/_validatePlan.js:37–39`<br>`api/_requestValidation.js:27–29` | **100% identical** (`value !== null && typeof value === "object" && !Array.isArray(value)`) | Single shared `isPlainObject(value)` in `src/shared/validation.js`. Keep exact check (do **not** tighten prototype check to `Object.prototype`, so `Object.create(null)` and cross-realm objects remain accepted). |
| 2 | `normalizeWeekday` | `api/_validatePlan.js:4–23, 41–47`<br>`api/_requestValidation.js:3–22, 31–37` | **100% identical** (19-key `WEEKDAY_MAP`, `trim().replace(/\.$/, "").toLowerCase()`, `Object.hasOwn` lookup) | Single shared `normalizeWeekday(value)` in `src/shared/validation.js`. Preserves prototype safety (`"constructor"`, `"__proto__"`, `"toString"` -> `null`), single trailing-dot stripping (`"mon."` -> `"Monday"`, `"mon.."` -> `null`), and non-string -> `null`. |
| 3 | `parseSetsCount` | `src/utils/parseSetsCount.js:1–42`<br>`api/_validatePlan.js:1, 25–27, 63–96` (`sanitizeSetsCount`) | **100% identical** (`DEFAULT_SETS_COUNT = 3`, identical `RANGE_PATTERN` & `SINGLE_PATTERN`, `Math.floor`, range takes `Math.max`, fallback `3`) | Single shared `parseSetsCount(input)` + `DEFAULT_SETS_COUNT = 3` in `src/shared/parseSetsCount.js`. `api/_validatePlan.js` calls `parseSetsCount(rawExercise.sets)` directly; `src/utils/parseSetsCount.js` re-exports it. |
| 4 | `parseRestSeconds` / `parseStrictRestSeconds` | `src/utils/parseRestSeconds.js:1–66`<br>`api/_validatePlan.js:2, 29–35, 98–165` | **Subtle fallback difference (CRITICAL):** Identical parsing regexes (`COMPOUND`, `CLOCK`, `RANGE`, `SINGLE`), unit multiplier (`m*` -> `60`, else `1`), `Math.round`, and range-max math. **Difference:** `src/utils/parseRestSeconds.js` returns `90` (`DEFAULT_REST_SECONDS`) on invalid/non-positive input, whereas `api/_validatePlan.js`'s `parseStrictRestSeconds` returns `null` so `sanitizeRestSeconds(exercise)` can try `exercise.restSeconds` first, fall through to `exercise.rest` if `restSeconds` is absent/invalid (e.g., `{ restSeconds: "N/A", rest: "2-3m" }` -> `180`), and only default to `90` if both fail. | Export `DEFAULT_REST_SECONDS = 90`, `parseStrictRestSeconds(input)` (`number \| null`), and `parseRestSeconds(input)` (`parseStrictRestSeconds(input) ?? DEFAULT_REST_SECONDS`) from `src/shared/parseRestSeconds.js`. Do **not** add an optional 2nd `fallback` parameter to `parseRestSeconds` (avoids `.map(parseRestSeconds)` footguns). `api/_validatePlan.js` keeps its 5-line `sanitizeRestSeconds(exercise)` using `parseStrictRestSeconds` + `DEFAULT_REST_SECONDS`. |
| 5 | `normalizeProfileText` | `src/utils/normalizeProfileText.js:1–25`<br>`api/_prompts.js:3, 7–34` | **100% identical** (trims string, maps empty / case-insensitive `"none"` to `"None"`, filters/trims/joins legacy string arrays with `", "`, never mutates input arrays, non-string/non-array -> `"None"`) | Single shared `normalizeProfileText(value)` in `src/shared/normalizeProfileText.js`. `src/utils/normalizeProfileText.js` re-exports it as default & named export; `api/_prompts.js` imports and re-exports `normalizeProfileText` (preserving `tests/api/_prompts.test.js` contract); `api/_requestValidation.js` imports directly from `../src/shared/normalizeProfileText.js`. |
| 6 | `formatRetryWait` | `api/_rateLimit.js:159–167`<br>`src/services/api/callModel.js:64–72` | **100% identical** (`< 60` -> `"1 second"` or `${n} seconds`; `>= 60` -> `Math.ceil(n / 60)` -> `"1 minute"` or `${m} minutes`) | Single shared `formatRetryWait(retryAfterSeconds)` in `src/shared/formatRetryWait.js`. `api/_rateLimit.js` imports and re-exports `formatRetryWait` (preserving `tests/api/_rateLimit.test.js` contract); `src/services/api/callModel.js` imports it directly. |

---

## 3. Runtime, Tooling & Vercel/Node ESM Compatibility Decision

### Decision 1: Location — `src/shared/` (NOT top-level `shared/`)
Placing the canonical shared modules in `src/shared/` mirrors Phase 1 Group 1's `src/types/` decision and guarantees full compatibility across every check without modifying any config or MCP server:

- **ESLint (`npx eslint src api tests` & MCP `run_lint`):** `mcp/devToolsMcpServer.js` (`run_lint` target `src_api`), `AGENTS.md`, `.memory/knowledge/coding-standards.md`, and `.memory/knowledge/testing.md` all run `npx eslint src api tests`. A top-level `shared/` directory would be **silently skipped** by Stage 8 lint unless the MCP server and repo rules were modified; `src/shared/` is linted automatically.
- **TypeScript (`npm run typecheck`):** `tsconfig.json` has `"include": ["src", "api", "tests"]`. `src/shared/` is included automatically with zero `tsconfig.json` changes.
- **Vitest (`npm test`):** `vitest.config.js` includes `"src/**/*.test.{js,jsx,ts,tsx}"`. Colocated unit tests in `src/shared/*.test.js` are discovered automatically with zero `vitest.config.js` changes.
- **Architectural boundary:** Separating `src/shared/` from `src/utils/` establishes a clear invariant: `src/utils/` contains browser/Firebase-bound utilities (`getUserToken.ts`, `generateInitialPlan.ts`, `generateNextWeekPlan.ts`), whereas **`src/shared/` contains strictly pure ES2022, zero-dependency, Edge-safe `.js` helpers** safe for both browser and Vercel Edge Runtime.

### Decision 2: File Extension — `.js` with JSDoc Types (NOT `.ts`)
Shared modules imported by `api/*.js` **MUST be `.js` files on disk** and **MUST be imported with explicit `.js` extensions from `api/*.js`**:

1. **Native Node.js ESM loader (`"type": "module"` + `/* @vite-ignore */` in `tests/api/`):**
   - `package.json` declares `"type": "module"`.
   - Four API test suites (`tests/api/generatePlan.test.js`, `tests/api/generateWeek.test.js`, `tests/api/_prompts.test.js`, `tests/api/_rateLimit.test.js`) load `api/*.js` via `await import(/* @vite-ignore */ new URL("../../api/...", import.meta.url).href)`.
   - `/* @vite-ignore */` with a `file://` URL bypasses Vite's transform pipeline and executes through **Node's native ESM resolver** for the entry file and every transitive static import.
   - Native Node ESM rejects extensionless relative imports (`ERR_MODULE_NOT_FOUND`), rejects `.js` specifiers pointing to `.ts` files on disk, and fails on `.ts` files unless experimental type-stripping is enabled (and `tsconfig.json` does not enable `allowImportingTsExtensions`, so `.ts` files cannot import `.ts` extensions either).
   - Real `.js` files on disk imported with explicit `.js` extensions resolve natively in Node ESM across all Node versions.
2. **Vercel Edge Runtime (`export const config = { runtime: "edge" }`):**
   - Both `api/generatePlan.js` and `api/generateWeek.js` run on Vercel's Edge Runtime, whose esbuild bundler resolves and bundles relative `../src/shared/*.js` imports cleanly as long as those modules use only standard ECMAScript APIs (no Node built-ins, no React/DOM, no `import.meta.env`, no `process.env`).
3. **Vite Frontend Build (`npm run build`) & Vitest (`npm test`):**
   - Vite bundles `.js` modules under `src/shared/` identically for client builds and Vitest tests.
4. **TypeScript (`npm run typecheck` with `allowJs: true`):**
   - `tsconfig.json` has `"allowJs": true` and `"moduleResolution": "bundler"`.
   - Adding clean JSDoc `@param` / `@returns` annotations on `src/shared/*.js` gives `.ts` consumers (`src/utils/generateInitialPlan.ts`, `src/utils/generateNextWeekPlan.ts`, and future Phases 2–5 `.ts` files) full static type inference (e.g., `(value: unknown) => string`, `(input: unknown) => number`, `(input: unknown) => number | null`, `(value: unknown) => value is Record<string, unknown>`) without any `.ts` runtime incompatibility.
   - When Phase 5 migrates `api/` to `.ts`, `src/shared/*.js` can be renamed to `.ts` in one mechanical step.

### Import Path Rules
- **From `api/*.js`:** Always use explicit `.js` extensions (e.g., `import { isPlainObject, normalizeWeekday } from "../src/shared/validation.js";`).
- **From `src/utils/*.js` re-exports & `src/services/api/callModel.js`:** Use explicit `.js` extensions for consistency (`../shared/parseRestSeconds.js`, `../../shared/formatRetryWait.js`); both Vite and TypeScript (`moduleResolution: "bundler"`) resolve them identically.
- **No external imports inside `src/shared/*.js`:** Every file in `src/shared/` must have zero imports (pure ES2022 only).

---

## 4. Exact Files to Create / Modify

### A. New Files to Create (`src/shared/`)

#### 1. `src/shared/validation.js`
- **Exports:**
  - `export function isPlainObject(value)`
    - JSDoc: `@param {unknown} value`, `@returns {value is Record<string, unknown>}`
    - Implementation: `return value !== null && typeof value === "object" && !Array.isArray(value);`
  - `export function normalizeWeekday(value)`
    - JSDoc: `@param {unknown} value`, `@returns {"Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday" | null}`
    - Internal `WEEKDAY_MAP` (`Object.freeze({ mon: "Monday", monday: "Monday", tue: "Tuesday", tues: "Tuesday", tuesday: "Tuesday", wed: "Wednesday", weds: "Wednesday", wednesday: "Wednesday", thu: "Thursday", thur: "Thursday", thurs: "Thursday", thursday: "Thursday", fri: "Friday", friday: "Friday", sat: "Saturday", saturday: "Saturday", sun: "Sunday", sunday: "Sunday" })`).
    - Implementation:
      ```js
      if (typeof value !== "string") {
        return null;
      }
      const key = value.trim().replace(/\.$/, "").toLowerCase();
      return Object.hasOwn(WEEKDAY_MAP, key) ? WEEKDAY_MAP[key] : null;
      ```

#### 2. `src/shared/parseSetsCount.js`
- **Exports:**
  - `export const DEFAULT_SETS_COUNT = 3;`
  - `export function parseSetsCount(input)`
    - JSDoc: `@param {unknown} input`, `@returns {number}`
    - Exact implementation from `src/utils/parseSetsCount.js` (`RANGE_PATTERN`, `SINGLE_PATTERN`, finite positive number floored `>= 1`, trimmed lowercase string range/single matching taking `Math.floor(Math.max(a, b))` for ranges, fallback `DEFAULT_SETS_COUNT = 3`).
  - `export default parseSetsCount;`

#### 3. `src/shared/parseRestSeconds.js`
- **Exports:**
  - `export const DEFAULT_REST_SECONDS = 90;`
  - `export function parseStrictRestSeconds(input)`
    - JSDoc: `@param {unknown} input`, `@returns {number | null}`
    - Exact implementation from `api/_validatePlan.js:98–153` (`COMPOUND_PATTERN`, `CLOCK_PATTERN`, `RANGE_PATTERN`, `SINGLE_PATTERN`, `unitMultiplier`, finite positive number rounded `> 0`, compound `min + sec`, clock `M:SS` with `SS` in `00..59`, range taking `Math.round(Math.max(lowSeconds, highSeconds))` with unit inheritance across bounds, single value; returns `null` when invalid or rounded `<= 0`).
  - `export function parseRestSeconds(input)`
    - JSDoc: `@param {unknown} input`, `@returns {number}`
    - Implementation: `return parseStrictRestSeconds(input) ?? DEFAULT_REST_SECONDS;`
  - `export default parseRestSeconds;`

#### 4. `src/shared/normalizeProfileText.js`
- **Exports:**
  - `export function normalizeProfileText(value)`
    - JSDoc: `@param {unknown} value`, `@returns {string}`
    - Exact implementation from `src/utils/normalizeProfileText.js` (`DEFAULT_EMPTY_VALUE = "None"`, `isEmptyOrNone`, string trimming, non-mutating legacy array filtering/trimming/joining with `", "`, fallback `"None"`).
  - `export default normalizeProfileText;`

#### 5. `src/shared/formatRetryWait.js`
- **Exports:**
  - `export function formatRetryWait(retryAfterSeconds)`
    - JSDoc: `@param {number} retryAfterSeconds`, `@returns {string}`
    - Exact implementation from `api/_rateLimit.js:159–167`:
      ```js
      if (retryAfterSeconds < 60) {
        return retryAfterSeconds === 1
          ? "1 second"
          : `${retryAfterSeconds} seconds`;
      }
      const mins = Math.ceil(retryAfterSeconds / 60);
      return mins === 1 ? "1 minute" : `${mins} minutes`;
      ```
  - `export default formatRetryWait;`

---

### B. Existing Files to Modify

#### 1. `src/utils/parseSetsCount.js` (thin re-export)
Replace entire file body with:
```js
export {
  DEFAULT_SETS_COUNT,
  parseSetsCount,
  parseSetsCount as default,
} from "../shared/parseSetsCount.js";
```
Preserves default export for `src/hooks/useWorkout.js`, `src/features/workout/ActiveWorkout.jsx`, and `src/utils/parseSetsCount.test.js`.

#### 2. `src/utils/parseRestSeconds.js` (thin re-export)
Replace entire file body with:
```js
export {
  DEFAULT_REST_SECONDS,
  parseStrictRestSeconds,
  parseRestSeconds,
  parseRestSeconds as default,
} from "../shared/parseRestSeconds.js";
```
Preserves default export for `src/features/workout/WorkoutCard.jsx`, `src/features/workout/RestTimer.jsx`, and `src/utils/parseRestSeconds.test.js`.

#### 3. `src/utils/normalizeProfileText.js` (thin re-export)
Replace entire file body with:
```js
export {
  normalizeProfileText,
  normalizeProfileText as default,
} from "../shared/normalizeProfileText.js";
```
Preserves default export and inferred `(value: unknown) => string` type for `src/utils/generateInitialPlan.ts`, `src/utils/generateNextWeekPlan.ts`, `src/components/screens/ProfileScreen.jsx`, and `src/utils/normalizeProfileText.test.js`.

#### 4. `api/_validatePlan.js`
- **Add imports at top:**
  ```js
  import { isPlainObject, normalizeWeekday } from "../src/shared/validation.js";
  import { parseSetsCount } from "../src/shared/parseSetsCount.js";
  import {
    DEFAULT_REST_SECONDS,
    parseStrictRestSeconds,
  } from "../src/shared/parseRestSeconds.js";
  ```
- **Remove duplicated constants and functions (leave zero dead code):**
  - `DEFAULT_SETS_COUNT`
  - `DEFAULT_REST_SECONDS`
  - `WEEKDAY_MAP`
  - `SETS_RANGE_PATTERN`, `SETS_SINGLE_PATTERN`
  - `REST_COMPOUND_PATTERN`, `REST_CLOCK_PATTERN`, `REST_RANGE_PATTERN`, `REST_SINGLE_PATTERN`
  - `isPlainObject`
  - `normalizeWeekday`
  - `sanitizeSetsCount`
  - `restUnitMultiplier`
  - `parseStrictRestSeconds`
- **Update call sites:**
  - In `validateExercise`: change `const sets = sanitizeSetsCount(rawExercise.sets);` to `const sets = parseSetsCount(rawExercise.sets);`.
  - Keep `sanitizeRestSeconds(exercise)` calling `parseStrictRestSeconds(exercise.restSeconds) ?? parseStrictRestSeconds(exercise.rest) ?? DEFAULT_REST_SECONDS`.
- **Keep exports unchanged:** named `validatePlan` and `export default validatePlan`.

#### 5. `api/_requestValidation.js`
- **Update imports at top:**
  ```js
  import { resolveDurationMinutes } from "./_prompts.js";
  import { isPlainObject, normalizeWeekday } from "../src/shared/validation.js";
  import { normalizeProfileText } from "../src/shared/normalizeProfileText.js";
  ```
- **Remove duplicated constants and functions:**
  - `WEEKDAY_MAP`
  - `isPlainObject`
  - `normalizeWeekday`
- **Keep exports unchanged:** `validateGeneratePlanBody`, `validateGenerateWeekBody`.

#### 6. `api/_prompts.js`
- **Add import and preserve public named re-export:**
  ```js
  import { normalizeProfileText } from "../src/shared/normalizeProfileText.js";
  export { normalizeProfileText };
  ```
- **Remove duplicated constants and functions:**
  - `DEFAULT_EMPTY_VALUE`
  - `isEmptyOrNone`
  - local `normalizeProfileText` definition
- **Keep all other exports unchanged:** `DEFAULT_DURATION_MINUTES`, `resolveDurationMinutes`, `formatRecentWorkouts`, `buildPlanSchemaSnippet`, `buildInitialPlanPrompt`, `buildNextWeekPrompt`.

#### 7. `api/_rateLimit.js`
- **Add import and preserve public named re-export:**
  ```js
  import { formatRetryWait } from "../src/shared/formatRetryWait.js";
  export { formatRetryWait };
  ```
- **Remove duplicated function:**
  - local `formatRetryWait` definition
- **Keep all other exports unchanged:** `RATE_LIMIT_KEY_PREFIX`, `DEFAULT_RATE_LIMIT_TIMEOUT_MS`, `RATE_LIMIT_POLICIES`, `RATE_LIMIT_LUA_SCRIPT`, `parsePositiveIntEnv`, `resolveRateLimitConfig`, `buildRateLimitKey`, `buildRateLimitHeaders`, `createRateLimitErrorResponse`, `checkRateLimit`.

#### 8. `src/services/api/callModel.js`
- **Add import at top:**
  ```js
  import { formatRetryWait } from "../../shared/formatRetryWait.js";
  ```
- **Remove duplicated function:**
  - local `formatRetryWait` definition (lines 64–72)
- **Keep all exports unchanged:** `ApiError`, `parseRetryAfterSeconds`, `isRetryableStatus`, `isRetryableResponse`, `resolveEndpointUrl`, `requestAiEndpoint`, `requestInitialPlan`, `requestNextWeekPlan`, `export default requestAiEndpoint`.

---

## 5. Acceptance Criteria & Test Plan

### Acceptance Criteria

- **AC-1 (`isPlainObject` & `normalizeWeekday`):** `src/shared/validation.js` exports `isPlainObject` and `normalizeWeekday`. `isPlainObject` returns `true` for `{}` / `{ a: 1 }` / `Object.create(null)` and `false` for `null`, `undefined`, arrays, primitives, and functions. `normalizeWeekday` maps all 19 canonical names and abbreviations (case-insensitive, whitespace-trimmed, single trailing `.` allowed) to `"Monday".."Sunday"` and returns `null` for double-dot (`"mon.."`), unknown strings, prototype keys (`"constructor"`, `"__proto__"`, `"toString"`), and non-strings.
- **AC-2 (`parseStrictRestSeconds` & `parseRestSeconds`):** `src/shared/parseRestSeconds.js` exports `DEFAULT_REST_SECONDS` (`90`), `parseStrictRestSeconds`, `parseRestSeconds`, and default `parseRestSeconds`. `parseStrictRestSeconds` returns a positive integer for valid numbers/strings (units, decimals, ranges, mixed-unit/reversed ranges, compound `1m 30s`, clock `M:SS`) and returns `null` (not `90`) for invalid, zero, negative, non-finite, or sub-0.5 values. `parseRestSeconds` returns `parseStrictRestSeconds(input) ?? 90`. `api/_validatePlan.js` preserves `restSeconds`-over-`rest` fallthrough (e.g. `{ restSeconds: "N/A", rest: "2-3m" }` -> `restSeconds: 180, rest: "180s"`).
- **AC-3 (`parseSetsCount`):** `src/shared/parseSetsCount.js` exports `DEFAULT_SETS_COUNT` (`3`), `parseSetsCount`, and default `parseSetsCount` with exact parity to existing client and server behavior.
- **AC-4 (`normalizeProfileText`):** `src/shared/normalizeProfileText.js` exports `normalizeProfileText` and default `normalizeProfileText` with exact parity across strings, empty/case-insensitive `"none"`, non-mutating legacy string arrays, and invalid/nullish types.
- **AC-5 (`formatRetryWait`):** `src/shared/formatRetryWait.js` exports `formatRetryWait` and default `formatRetryWait`, returning `"1 second"` for `1`, `"<n> seconds"` for `< 60` (`n !== 1`), `"1 minute"` for `60`, and `"<ceil(n/60)> minutes"` for `> 60`.
- **AC-6 (Single source of truth & preserved public exports):**
  - `src/utils/parseRestSeconds.js`, `src/utils/parseSetsCount.js`, and `src/utils/normalizeProfileText.js` re-export the exact same function references (`===`) from `src/shared/`.
  - `api/_prompts.js` re-exports the exact same `normalizeProfileText` reference (`===`), and `api/_rateLimit.js` re-exports the exact same `formatRetryWait` reference (`===`).
  - `api/_validatePlan.js`, `api/_requestValidation.js`, `api/_prompts.js`, `api/_rateLimit.js`, and `src/services/api/callModel.js` contain no local duplicated definitions of these 6 helpers or their dead constants (`WEEKDAY_MAP`, `SETS_RANGE_PATTERN`, `REST_COMPOUND_PATTERN`, `isEmptyOrNone`, etc.).
- **AC-7 (Edge & Native Node ESM compatibility):**
  - All 5 `src/shared/*.js` modules contain zero `import` statements and zero references to `process.env`, `import.meta.env`, `window`, `document`, `react`, or `firebase`.
  - Dynamic native Node ESM imports (`await import(/* @vite-ignore */ fileUrl)`) of `api/generatePlan.js`, `api/generateWeek.js`, `api/_validatePlan.js`, `api/_requestValidation.js`, `api/_prompts.js`, and `api/_rateLimit.js` succeed without error.
- **AC-8 (Verification gates):** All four exit gates pass with exit code 0 and zero regressions:
  - `npx eslint src api tests`
  - `npm run typecheck`
  - `npm test`
  - `npm run build`

### Lean Test Plan for `tester` (Red Proof)

Keep existing test suites (`src/utils/{parseRestSeconds,parseSetsCount,normalizeProfileText}.test.js`, `src/services/api/callModel.test.js`, `tests/api/{_validatePlan,_prompts,_rateLimit,generatePlan,generateWeek}.test.js`) **untouched** as the regression suite, and add **3 compact, colocated pure-node test files** under `src/shared/` (each well under the 300 LOC soft cap, using `it.each(...)`):

1. **`src/shared/validation.test.js`** (~70 LOC, covers AC-1, AC-6, AC-7):
   - `isPlainObject`: table of truthy cases (`{}`, `{ a: 1 }`, `Object.create(null)`) and falsy cases (`null`, `undefined`, `[]`, `""`, `0`, `true`, `() => {}`).
   - `normalizeWeekday`: table of all 19 aliases (including mixed casing, surrounding whitespace, single trailing dot `" mon. "`) -> canonical `"Monday".."Sunday"`, plus invalid cases (`"mon.."`, `"Funday"`, `""`, `"   "`, `"constructor"`, `"__proto__"`, `"toString"`, `null`, `undefined`, `42`, `{}`).
2. **`src/shared/parseRestSeconds.test.js`** (~65 LOC, covers AC-2, AC-6):
   - Asserts `DEFAULT_REST_SECONDS === 90`.
   - `parseStrictRestSeconds`: table of valid inputs (`60`, `45.6`, `"60s"`, `"2m"`, `"1.5m"`, `"2-3m"`, `"90s-2m"`, `"2m-90s"`, `"1m 30s"`, `"1:30"`) -> expected positive integer, AND table of invalid/non-positive inputs (`0`, `-30`, `0.4`, `NaN`, `Infinity`, `""`, `"0s"`, `"0.4s"`, `"0-0s"`, `"0m 0s"`, `"0:00"`, `"1:60"`, `"N/A"`, `"2h"`, `null`, `undefined`, `true`, `{}`) -> **`null`** (strictly distinct from `90`).
   - `parseRestSeconds`: asserts valid values match `parseStrictRestSeconds`, invalid values fall back to `90`, and `src/utils/parseRestSeconds.js` default export `===` `src/shared/parseRestSeconds.js` export.
3. **`src/shared/formatRetryWait.test.js`** (~65 LOC, covers AC-5, AC-6, AC-7):
   - `formatRetryWait`: `it.each` table covering `[1, "1 second"]`, `[2, "2 seconds"]`, `[45, "45 seconds"]`, `[59, "59 seconds"]`, `[60, "1 minute"]`, `[61, "2 minutes"]`, `[90, "2 minutes"]`, `[120, "2 minutes"]`, `[1843, "31 minutes"]`.
   - Single-source & Edge-safety parity test (compact block):
     - Reference equality (`===`) between `src/shared/*` and re-exports in `src/utils/parseSetsCount.js`, `src/utils/normalizeProfileText.js`, `api/_prompts.js` (`normalizeProfileText`), and `api/_rateLimit.js` (`formatRetryWait`) — loading `api/_prompts.js` and `api/_rateLimit.js` via `/* @vite-ignore */` `file://` URL to prove native Node ESM compatibility.
     - Source hygiene assertion confirming `src/shared/*.js` have zero external imports / env / DOM globals, and that `api/_validatePlan.js`, `api/_requestValidation.js`, `api/_prompts.js`, `api/_rateLimit.js`, and `src/services/api/callModel.js` no longer define local duplicates (`WEEKDAY_MAP`, `function isPlainObject`, `function normalizeWeekday`, `function sanitizeSetsCount`, `function parseStrictRestSeconds`, `function formatRetryWait`, `function isEmptyOrNone`).
