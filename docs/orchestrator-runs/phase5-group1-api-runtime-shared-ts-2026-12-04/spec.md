# Phase 5 Group 1 Specification: Shared Helpers + API Runtime Infrastructure & Endpoints (`.ts`)

- **Run ID:** `phase5-group1-api-runtime-shared-ts-2026-12-04`
- **Plan Reference:** `MODULARIZATION_TS_PLAN.md` — Phase 5 ("Modularize & type `api/` + tighten TypeScript config")
- **Baseline:** Branch `iphone`, commit `1c865f550c4c53662b97938f6d27c10616775830` (clean working tree)
- **Behavioral Contract:** Zero runtime behavior changes, zero persisted Firestore/`localStorage` shape changes, zero HTTP wire-contract changes.

---

## 1. Phase 5 Grouping Plan

Phase 5 is executed in three sequential, independently shippable groups so each PR stays focused and easy to review:

| Group | Scope | Status |
| --- | --- | --- |
| **Group 1 (THIS RUN)** | Convert `src/shared/*.js` and thin `src/utils/` re-exports to `.ts`; modularize & convert `api/_rateLimit.js` and `api/_utils.js` into focused `.ts` modules; convert `api/_aiClient.js`, `api/_extractJsonFromText.js`, `api/generatePlan.js`, and `api/generateWeek.js` to `.ts`; migrate `tests/api/` and `src/shared/*.test.js` off native Node ESM `/* @vite-ignore */` `file://` imports to Vitest-transformed imports; add unit tests for newly extracted/untested modules. | **IN SCOPE** |
| **Group 2 (Deferred)** | Modularize & convert `api/_validatePlan.js` (428 LOC), `api/_requestValidation.js` (390 LOC), and `api/_prompts.js` (305 LOC) to `.ts`. *(In Group 1, these 3 files stay `.js`; only their `../src/shared/*.js` import specifiers are updated to extensionless `../src/shared/*` so they resolve the converted `src/shared/*.ts` files cleanly.)* | **OUT OF SCOPE** |
| **Group 3 (Deferred)** | Tighten `tsconfig.json` (`strict: true`, remove `allowJs: true` once production `src/` and `api/` have zero `.js`/`.jsx` files) and resolve strict-mode type findings. | **OUT OF SCOPE** |

---

## 2. Import-Specifier & Toolchain Compatibility Strategy

All Group 1 `.ts` modules, Group 2 `.js` modules importing `src/shared/`, and tests under `tests/api/` and `src/shared/` use **extensionless relative import specifiers** (e.g., `../src/shared/validation`, `./_utils`, `./_rateLimit`, `./_validatePlan`).

### Compatibility Matrix

| Importer → Target | Vitest 5 (`npm test`) | Vite 7 (`npm run build`) | TypeScript (`tsc --noEmit`, `moduleResolution: "bundler"`, `allowJs: true`) | ESLint (`npx eslint src api tests`) | Vercel Edge Functions (`runtime: "edge"`, esbuild) |
| --- | --- | --- | --- | --- | --- |
| `.ts` → `.ts` (extensionless) | Resolves via Vite `resolve.extensions` | Resolves via Vite `resolve.extensions` | Standard bundler resolution | Pass (no `import/extensions` rule) | esbuild resolves `.ts` automatically |
| `.ts` → Group 2 `.js` (extensionless, e.g. `./_validatePlan`) | Resolves `.js` via `resolve.extensions` | N/A (`src/` does not import `api/`) | Resolves `.js` via `allowJs: true` | Pass | esbuild resolves `.js` automatically |
| Group 2 `.js` → `src/shared/*.ts` (extensionless, e.g. `../src/shared/validation`) | **Requires extensionless** (Vite only remaps `.js` → `.ts` for TS importers, not `.js` importers) | N/A | Resolves `.ts` | Pass | esbuild resolves `.ts` from `.js` via extensionless specifiers |
| `tests/api/*.test.js` & `src/shared/*.test.js` → `.ts` / `.js` (static Vitest imports, extensionless) | **Requires removing `/* @vite-ignore */` + `file://` URLs and `.js` suffixes** so Vite transforms `.ts` modules and transitive `.ts` imports (including from Group 2 `api/_prompts.js`) | N/A | Pass | Pass | N/A (`tests/` never deployed) |

### Surgical Group 2 & Client Import Specifier Updates Required in Group 1

Only the import specifiers pointing at converted `src/shared/*.js` files are updated (no logic or modularization changes in Group 2 files):

1. `api/_validatePlan.js` lines 1–6:
   - `"../src/shared/validation.js"` → `"../src/shared/validation"`
   - `"../src/shared/parseSetsCount.js"` → `"../src/shared/parseSetsCount"`
   - `"../src/shared/parseRestSeconds.js"` → `"../src/shared/parseRestSeconds"`
2. `api/_requestValidation.js` lines 2–3:
   - `"../src/shared/validation.js"` → `"../src/shared/validation"`
   - `"../src/shared/normalizeProfileText.js"` → `"../src/shared/normalizeProfileText"`
   - *(Leave line 1 `"./_prompts.js"` unchanged in Group 1.)*
3. `api/_prompts.js` line 1:
   - `"../src/shared/normalizeProfileText.js"` → `"../src/shared/normalizeProfileText"`
4. `src/services/api/httpRetry.ts` line 1:
   - `"../../shared/formatRetryWait.js"` → `"../../shared/formatRetryWait"`

---

## 3. Endpoint Contracts, Status Codes, Headers & Rate Limits (Unchanged)

Both deployable Edge Functions retain `export const config = { runtime: "edge" };`, use Web Standard APIs only (no Node-only imports), stay wrapped in `withAuth()`, and return `createJsonResponse()`.

### 3.1 `POST /api/generatePlan` (`api/generatePlan.ts`)

- **Request Body:** `GeneratePlanRequest` (`src/types/api.ts`) — validated & normalized by `validateGeneratePlanBody(body)`.
- **Rate Limit Scope:** `"generatePlan"` — defaults `10` requests per `3600s` (`RATE_LIMIT_GENERATE_PLAN_MAX`, `RATE_LIMIT_GENERATE_PLAN_WINDOW_SEC`, `RATE_LIMIT_TIMEOUT_MS` default `3000ms`), Redis key `fitgen:rl:v1:generatePlan:<encodeURIComponent(uid.trim())>`.
- **Success (`200`):** `GeneratePlanResponse` (`{ plan: WorkoutPlan }`) + `corsHeaders` + `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.

### 3.2 `POST /api/generateWeek` (`api/generateWeek.ts`)

- **Request Body:** `GenerateWeekRequest` (`src/types/api.ts`) — validated & normalized by `validateGenerateWeekBody(body)`.
- **Rate Limit Scope:** `"generateWeek"` — defaults `20` requests per `3600s` (`RATE_LIMIT_GENERATE_WEEK_MAX`, `RATE_LIMIT_GENERATE_WEEK_WINDOW_SEC`, `RATE_LIMIT_TIMEOUT_MS` default `3000ms`), Redis key `fitgen:rl:v1:generateWeek:<encodeURIComponent(uid.trim())>`.
- **Success (`200`):** `GenerateWeekResponse` (`{ plan: NextWeekPlanResult }`) + `corsHeaders` + `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.

### 3.3 Shared Error Responses & Status Codes

All JSON error responses include `corsHeaders` and `Content-Type: application/json`:

| Stage | Status | Response Shape (`ApiErrorResponse`) | Extra Headers |
| --- | --- | --- | --- |
| Preflight | `200` | `null` body | `corsHeaders` |
| Method ≠ `POST` | `405` | `{ error: "Method not allowed" }` | — |
| Missing/blank Bearer token | `401` | `{ error: "Missing authorization header" }` | — |
| Invalid Firebase token | `401` | `{ error: "Unauthorized: Invalid token" }` | — |
| Anonymous account | `403` | `{ error: "Forbidden: Anonymous accounts are not allowed" }` | — |
| Disabled account | `403` | `{ error: "Forbidden: Account is disabled" }` | — |
| Malformed / non-object JSON | `400` | `{ error: "Invalid JSON body" }` | — |
| Body schema error | `400` | `{ error: "Invalid request payload", code: "INVALID_REQUEST", details: string[] }` | — |
| Rate limit exceeded | `429` | `{ error, code: "RATE_LIMIT_EXCEEDED", retryAfterSeconds, limit, windowSeconds }` | `X-RateLimit-*`, `Retry-After` |
| Rate limit unavailable (fail-closed) | `503` | `{ error, code: "RATE_LIMIT_UNAVAILABLE" }` | None (no `X-RateLimit-*`) |
| Missing AI env config | `500` | `{ error, code: "CONFIG_ERROR" }` | `X-RateLimit-*` |
| Upstream AI HTTP/network/envelope error | `502` | `{ error, code: "UPSTREAM_ERROR" \| "UPSTREAM_INVALID_RESPONSE" }` | `X-RateLimit-*` |
| Upstream AI timeout | `504` | `{ error, code: "UPSTREAM_TIMEOUT" }` | `X-RateLimit-*` |
| Unparseable AI text | `422` | `{ error: "AI response could not be parsed as valid JSON", code: "INVALID_AI_OUTPUT" }` | `X-RateLimit-*` |
| Plan validation failed | `422` | `{ error: "AI response failed plan validation", code: "PLAN_VALIDATION_FAILED", details: string[] }` | `X-RateLimit-*` |
| Unhandled server error | `500` | `{ error: errorMessage }` | — |

**Secret Hygiene Invariant:** Never log or return `PROVIDER_API_KEY`, `UPSTASH_REDIS_REST_TOKEN`, `UPSTASH_REDIS_REST_URL`, `VITE_FIREBASE_API_KEY`, raw invalid env values, raw upstream bodies, or user prompts.

---

## 4. Module Design & File Boundaries

All newly created or converted `.ts` files follow `.memory/knowledge/coding-standards.md` and `MODULARIZATION_TS_PLAN.md` Simplicity Guardrails: lightweight `interface` / `type` only, zero `any`, strict-ready `unknown` narrowing in `catch` blocks, Edge-safe Web APIs only, and <= ~200 LOC per file.

### 4.1 Shared Pure Helpers (`src/shared/*.ts`) & Thin Re-exports (`src/utils/*.ts`)

All `src/shared/*.ts` modules MUST remain **zero-import** (no `import` statements, no `process.env`, `import.meta.env`, `window`, `document`, `react`, or `firebase`) so Edge safety and existing source-hygiene tests stay intact.

| Action | Path | Exports & Type Signatures |
| --- | --- | --- |
| Convert (delete `.js`) | `src/shared/validation.ts` (~46 LOC) | `export type Weekday = "Monday" \| "Tuesday" \| "Wednesday" \| "Thursday" \| "Friday" \| "Saturday" \| "Sunday";`<br>`export function isPlainObject(value: unknown): value is Record<string, unknown>;`<br>`export function normalizeWeekday(value: unknown): Weekday \| null;` |
| Convert (delete `.js`) | `src/shared/parseSetsCount.ts` (~48 LOC) | `export const DEFAULT_SETS_COUNT = 3;`<br>`export function parseSetsCount(input: unknown): number;`<br>`export default parseSetsCount;` |
| Convert (delete `.js`) | `src/shared/parseRestSeconds.ts` (~86 LOC) | `export const DEFAULT_REST_SECONDS = 90;`<br>`export function parseStrictRestSeconds(input: unknown): number \| null;`<br>`export function parseRestSeconds(input: unknown): number;`<br>`export default parseRestSeconds;` |
| Convert (delete `.js`) | `src/shared/normalizeProfileText.ts` (~32 LOC) | `export function normalizeProfileText(value: unknown): string;`<br>`export default normalizeProfileText;` |
| Convert (delete `.js`) | `src/shared/formatRetryWait.ts` (~17 LOC) | `export function formatRetryWait(retryAfterSeconds: number): string;`<br>`export default formatRetryWait;` |
| Convert (delete `.js`) | `src/utils/parseSetsCount.ts` (5 LOC) | Re-exports `DEFAULT_SETS_COUNT`, `parseSetsCount`, `parseSetsCount as default` from `"../shared/parseSetsCount"` |
| Convert (delete `.js`) | `src/utils/parseRestSeconds.ts` (6 LOC) | Re-exports `DEFAULT_REST_SECONDS`, `parseStrictRestSeconds`, `parseRestSeconds`, `parseRestSeconds as default` from `"../shared/parseRestSeconds"` |
| Convert (delete `.js`) | `src/utils/normalizeProfileText.ts` (4 LOC) | Re-exports `normalizeProfileText`, `normalizeProfileText as default` from `"../shared/normalizeProfileText"` |

### 4.2 Rate Limit Split (`api/_rateLimitConfig.ts` + `api/_rateLimit.ts`)

Split `api/_rateLimit.js` (383 LOC) into two single-purpose `_`-prefixed modules (not deployed as Vercel endpoints) with a one-way dependency (`_rateLimit.ts` → `_rateLimitConfig.ts` → `_utils.ts` + `src/shared/formatRetryWait.ts`):

#### `api/_rateLimitConfig.ts` (~185 LOC — NEW)

Owns policy definitions, bounded integer env parsing, Redis key naming, `X-RateLimit-*` / `Retry-After` header formatting, and 429/503 JSON error response creation.

- **Exported Types:**
  ```ts
  export type RateLimitScope = "generatePlan" | "generateWeek";

  export interface RateLimitPolicy {
    readonly scope: RateLimitScope;
    readonly maxEnvVar: string;
    readonly windowSecEnvVar: string;
    readonly defaultMax: number;
    readonly defaultWindowSeconds: number;
  }

  export interface ResolvedRateLimitConfig {
    scope: RateLimitScope;
    limit: number;
    windowSeconds: number;
    timeoutMs: number;
  }

  export interface ParsePositiveIntEnvOptions {
    min?: number;
    max?: number;
    envName?: string;
  }

  export interface RateLimitAllowedResult {
    allowed: true;
    limit: number;
    remaining: number;
    count: number;
    windowSeconds: number;
    resetAtEpochSeconds: number;
  }

  export interface RateLimitExceededResult {
    allowed: false;
    status: 429;
    code: "RATE_LIMIT_EXCEEDED";
    limit: number;
    remaining: 0;
    count: number;
    windowSeconds: number;
    retryAfterSeconds: number;
    resetAtEpochSeconds: number;
  }

  export type RateLimitUnavailableReason =
    | "invalid_uid"
    | "invalid_scope"
    | "missing_config"
    | "invalid_config"
    | "network_error"
    | "timeout"
    | "upstream_http_error"
    | "invalid_json"
    | "invalid_response";

  export interface RateLimitUnavailableResult {
    allowed: false;
    status: 503;
    code: "RATE_LIMIT_UNAVAILABLE";
    reason: RateLimitUnavailableReason;
  }

  export type RateLimitResult =
    | RateLimitAllowedResult
    | RateLimitExceededResult
    | RateLimitUnavailableResult;

  export interface RateLimitHeaderInput {
    allowed: boolean;
    limit: number;
    remaining: number;
    resetAtEpochSeconds: number;
    retryAfterSeconds?: number;
  }
  ```
- **Exported Runtime Symbols:**
  - `formatRetryWait` (re-exported from `"../src/shared/formatRetryWait"`)
  - `RATE_LIMIT_KEY_PREFIX = "fitgen:rl:v1"`
  - `DEFAULT_RATE_LIMIT_TIMEOUT_MS = 3000`
  - `RATE_LIMIT_POLICIES` (deeply `Object.freeze`'d record of `generatePlan` & `generateWeek` policies)
  - `parsePositiveIntEnv(rawValue: unknown, fallback: number, options?: ParsePositiveIntEnvOptions): number`
  - `resolveRateLimitConfig(scope: unknown, env?: Record<string, string | undefined>): ResolvedRateLimitConfig | null`
  - `buildRateLimitKey(scope: string, uid: string): string`
  - `buildRateLimitHeaders(result: RateLimitHeaderInput): Record<string, string>`
  - `createRateLimitErrorResponse(result: RateLimitExceededResult | RateLimitUnavailableResult): Response`

#### `api/_rateLimit.ts` (~195 LOC — replaces `api/_rateLimit.js`)

Owns the Upstash Redis REST `EVAL` script, AbortController timeout handling, fail-closed response parsing, and facade re-exports of every symbol from `./_rateLimitConfig` so existing callers (`generatePlan`, `generateWeek`, tests) keep an identical public surface.

- **Re-exports:** All runtime exports and type exports from `"./_rateLimitConfig"`.
- **Exported Types:**
  ```ts
  export interface CheckRateLimitOptions {
    fetchImpl?: typeof fetch;
    env?: Record<string, string | undefined>;
    now?: () => number;
  }
  ```
- **Exported Runtime Symbols:**
  - `RATE_LIMIT_LUA_SCRIPT: string` (identical atomic `GET`/`INCR`/`PTTL`/`PEXPIRE` script)
  - `checkRateLimit(uid: unknown, scope: unknown, options?: CheckRateLimitOptions): Promise<RateLimitResult>`
- **Delete:** `api/_rateLimit.js`.

### 4.3 Auth & HTTP Middleware Split (`api/_firebaseAuth.ts` + `api/_utils.ts`)

Split `api/_utils.js` (277 LOC) into two single-purpose `_`-prefixed modules with a one-way dependency (`_utils.ts` → `_firebaseAuth.ts`):

#### `api/_firebaseAuth.ts` (~185 LOC — NEW)

Owns Edge-safe base64url JWT payload decoding (`atob`, `Uint8Array`, `TextDecoder`) and Firebase `accounts:lookup` verification with active non-anonymous enforcement.

- **Exported Types:**
  ```ts
  export interface AuthenticatedUser {
    uid: string;
    email: string | null;
    signInProvider: string;
  }

  export interface FirebaseAuthSuccess extends AuthenticatedUser {
    valid: true;
  }

  export type FirebaseAuthErrorCode =
    | "INVALID_TOKEN"
    | "ANONYMOUS_NOT_ALLOWED"
    | "USER_DISABLED";

  export interface FirebaseAuthFailure {
    valid: false;
    status: 401 | 403;
    code: FirebaseAuthErrorCode;
    error: string;
  }

  export type FirebaseAuthResult = FirebaseAuthSuccess | FirebaseAuthFailure;
  ```
- **Exported Runtime Symbols:**
  - `decodeJwtPayload(token: unknown): Record<string, unknown> | null`
  - `verifyFirebaseToken(token: unknown): Promise<FirebaseAuthResult>`

#### `api/_utils.ts` (~115 LOC — replaces `api/_utils.js`)

Owns CORS headers, JSON `Response` factory, `withAuth` middleware, and re-exports `decodeJwtPayload`, `verifyFirebaseToken`, and auth types from `./_firebaseAuth` to preserve 100% of existing `api/_utils` exports.

- **Re-exports:** `decodeJwtPayload`, `verifyFirebaseToken`, and all auth types from `"./_firebaseAuth"`.
- **Exported Types:**
  ```ts
  export type AuthedRouteHandler = (
    body: Record<string, unknown>,
    auth: AuthenticatedUser
  ) => Promise<Response> | Response;

  export type EdgeRequestHandler = (req: Request) => Promise<Response>;
  ```
- **Exported Runtime Symbols:**
  - `corsHeaders: Record<string, string>` (exact 4 CORS headers, including `Access-Control-Expose-Headers`)
  - `createJsonResponse(body: unknown, status: number, extraHeaders?: Record<string, string>): Response` *(retains runtime non-array plain-object guard on `extraHeaders`)*
  - `withAuth(handler: AuthedRouteHandler): EdgeRequestHandler`
- **Delete:** `api/_utils.js`.

### 4.4 AI Client, JSON Extractor & Edge Endpoints

| Action | Path | Key Types & Exports |
| --- | --- | --- |
| Convert (delete `.js`) | `api/_aiClient.ts` (~165 LOC) | Imports `type { ApiErrorCode } from "../src/types/api"`.<br>Exports `AIProviderErrorOptions`, `CallAIProviderOptions`, `AIProviderError` (`status: number`, `code: ApiErrorCode \| string`), `callAIProvider(prompt: string, options?: CallAIProviderOptions): Promise<string>`.<br>Internal interfaces `ChatCompletionChoice` / `ChatCompletionResponse` for safe `response.json()` narrowing. |
| Convert (delete `.js`) | `api/_extractJsonFromText.ts` (~130 LOC) | Exports `type JsonContainer = Record<string, unknown> \| unknown[]`, `extractJsonFromText(text: unknown): JsonContainer \| null`, `export default extractJsonFromText`. |
| Convert (delete `.js`) | `api/generatePlan.ts` (~95 LOC) | Imports `type { ApiErrorResponse, GeneratePlanRequest, GeneratePlanResponse } from "../src/types/api"` and `type { WorkoutPlan } from "../src/types/plan"`.<br>Imports `./_utils`, `./_requestValidation`, `./_rateLimit`, `./_prompts`, `./_aiClient`, `./_extractJsonFromText`, `./_validatePlan` (all extensionless).<br>Narrows `reqCheck.data as GeneratePlanRequest` and `planCheck.plan as WorkoutPlan` until Group 2 converts `_requestValidation.js` and `_validatePlan.js` (whose JSDoc currently types them as `Object`).<br>Exports `export const config = { runtime: "edge" };` and `export default withAuth(...)`. |
| Convert (delete `.js`) | `api/generateWeek.ts` (~105 LOC) | Imports `type { ApiErrorResponse, GenerateWeekRequest, GenerateWeekResponse } from "../src/types/api"` and `type { NextWeekPlanResult } from "../src/types/plan"`.<br>Extensionless imports; narrows `reqCheck.data as GenerateWeekRequest` and `planCheck.plan as NextWeekPlanResult` until Group 2.<br>Exports `export const config = { runtime: "edge" };` and `export default withAuth(...)`. |

---

## 5. Acceptance Criteria

1. **Shared & Utils Migration:** `src/shared/{validation,parseSetsCount,parseRestSeconds,normalizeProfileText,formatRetryWait}.ts` and `src/utils/{parseSetsCount,parseRestSeconds,normalizeProfileText}.ts` exist, all replaced `.js` files are removed, `src/shared/*.ts` remain zero-import and Edge-safe, and consumer references across `src/utils/`, `src/services/api/httpRetry.ts`, `api/_prompts.js`, and `api/_rateLimit.ts` point to identical shared function references.
2. **Rate Limit Modularization:** `api/_rateLimitConfig.ts` and `api/_rateLimit.ts` exist (each <= ~200 LOC), `api/_rateLimit.js` is removed, and `api/_rateLimit.ts` preserves all existing exports (`RATE_LIMIT_KEY_PREFIX`, `DEFAULT_RATE_LIMIT_TIMEOUT_MS`, `RATE_LIMIT_POLICIES`, `RATE_LIMIT_LUA_SCRIPT`, `formatRetryWait`, `parsePositiveIntEnv`, `resolveRateLimitConfig`, `buildRateLimitKey`, `buildRateLimitHeaders`, `createRateLimitErrorResponse`, `checkRateLimit`).
3. **Auth & Utils Modularization:** `api/_firebaseAuth.ts` and `api/_utils.ts` exist (each <= ~200 LOC), `api/_utils.js` is removed, and `api/_utils.ts` preserves all existing exports (`corsHeaders`, `createJsonResponse`, `decodeJwtPayload`, `verifyFirebaseToken`, `withAuth`).
4. **AI Client, Extractor & Endpoints:** `api/_aiClient.ts`, `api/_extractJsonFromText.ts`, `api/generatePlan.ts`, and `api/generateWeek.ts` exist, their `.js` predecessors are removed, both endpoints export `config = { runtime: "edge" }`, and all HTTP status codes, JSON error payloads, rate-limit headers, CORS headers, and secret-hygiene guarantees are unchanged.
5. **Group 2 Interoperability:** `api/_validatePlan.js`, `api/_requestValidation.js`, and `api/_prompts.js` remain `.js` (only `../src/shared/*.js` specifiers changed to extensionless `../src/shared/*`), and work seamlessly alongside Group 1 `.ts` modules under Vitest, `tsc --noEmit`, ESLint, and Vite build.
6. **Edge & Vercel Hygiene:** No non-`_` helper files and no `*.test.*` files exist inside `api/`; no Node-only modules are imported anywhere in `api/` or `src/shared/`.
7. **Quality Gates:** `npm test`, `npx eslint src api tests`, `npm run typecheck`, and `npm run build` all exit `0`.

---

## 6. Testing & Red-Phase Plan (For `tester`)

`tester` runs in **Stage 3 (BEFORE `implementer`)**, updates/creates all test files below, freezes test hashes, and runs `npm test` to produce a clean, meaningful **red proof** (non-zero exit). Those exact frozen test files MUST pass untouched in **Stage 7** after `implementer` finishes.

### 6.1 Existing Test Files to Update

All `/* @vite-ignore */` `new URL(..., import.meta.url).href` dynamic native-ESM imports and hardcoded `.js` specifiers MUST be replaced with Vitest-transformed extensionless static imports:

| Test File | Required Changes | Red-Phase Trigger (Stage 3) |
| --- | --- | --- |
| `tests/api/_rateLimit.test.js` | Replace `../../api/_utils.js` and `import(/* @vite-ignore */ rateLimitUrl)` with static imports from `"../../api/_utils"` and `"../../api/_rateLimit"`. Add `existsSync` assertions verifying `api/_rateLimit.ts` & `api/_rateLimitConfig.ts` exist and `api/_rateLimit.js` is removed. | Fails on `_rateLimit.ts` / `_rateLimitConfig.ts` existence assertion. |
| `tests/api/_utils.test.js` | Replace `../../api/_utils.js` with `"../../api/_utils"`. Keep `api/debug.js` absent check; add `existsSync` assertions verifying `api/_utils.ts` & `api/_firebaseAuth.ts` exist and `api/_utils.js` is removed. | Fails on `_utils.ts` / `_firebaseAuth.ts` existence assertion. |
| `tests/api/_extractJsonFromText.test.js` | Replace `../../api/_extractJsonFromText.js` with `"../../api/_extractJsonFromText"`. Add `existsSync` assertions verifying `api/_extractJsonFromText.ts` exists and `.js` is removed. | Fails on `_extractJsonFromText.ts` existence assertion. |
| `tests/api/generatePlan.test.js` | Replace `../../api/_utils.js` and `import(/* @vite-ignore */ endpointUrl)` with static imports from `"../../api/_utils"` and `"../../api/generatePlan"`. Keep `api/callModel.js` absent check; assert `api/generatePlan.ts` exists and `api/generatePlan.js` is removed. | Fails on `generatePlan.ts` existence assertion. |
| `tests/api/generateWeek.test.js` | Replace `../../api/_utils.js` and `import(/* @vite-ignore */ endpointUrl)` with static imports from `"../../api/_utils"` and `"../../api/generateWeek"`. Assert `api/generateWeek.ts` exists and `api/generateWeek.js` is removed. | Fails on `generateWeek.ts` existence assertion. |
| `tests/api/_prompts.test.js` | Replace `import(/* @vite-ignore */ promptsUrl)` with static import `import * as promptsModule from "../../api/_prompts";`. *(Do NOT assert `_prompts.ts` — stays `.js` in Group 1.)* | Passes in Stage 3 & Stage 7 (prevents native-ESM breakage once `src/shared/normalizeProfileText.ts` replaces `.js`). |
| `tests/api/_validatePlan.test.js` | Replace `../../api/_validatePlan.js` with `"../../api/_validatePlan"`. *(Stays `.js` in Group 1.)* | Passes in Stage 3 & Stage 7. |
| `src/shared/validation.test.js` | Replace `import(/* @vite-ignore */ validationUrl)` with static import `import { isPlainObject, normalizeWeekday } from "./validation";`. Add `existsSync` assertions verifying `src/shared/validation.ts` exists and `.js` is removed. | Fails on `validation.ts` existence assertion. |
| `src/shared/formatRetryWait.test.js` | Replace `tryImport` (`import(/* @vite-ignore */ url)`) with static Vitest imports for `src/shared/*`, `src/utils/*`, and `api/*` (all extensionless). Update zero-import/Edge-safety `sharedFiles` list to `./*.ts` (`validation.ts`, `parseSetsCount.ts`, `parseRestSeconds.ts`, `normalizeProfileText.ts`, `formatRetryWait.ts`); assert replaced `.js` files in `src/shared/` and `src/utils/{parseSetsCount,parseRestSeconds,normalizeProfileText}.js` are removed while their `.ts` files exist; update `consumerChecks` to check `../../api/_rateLimit.ts` and `../../api/_rateLimitConfig.ts` (keeping Group 2 `../../api/{_validatePlan,_requestValidation,_prompts}.js` as `.js`). | Fails on `src/shared/*.ts`, `src/utils/*.ts`, and `_rateLimit.ts` / `_rateLimitConfig.ts` source checks. |

*(No edits required in `src/utils/{parseSetsCount,parseRestSeconds,normalizeProfileText}.test.js` — they already use Vitest-transformed extensionless dynamic imports.)*

### 6.2 New Unit Test Files to Create under `tests/api/`

Follow the red-phase-safe dynamic-import pattern already established in `src/services/api/httpRetry.test.ts` (`existsSync` check on the target `.ts` file + `await import(MODULE_PATH)` with an extensionless relative constant and NO `/* @vite-ignore */`) so Stage 3 fails cleanly with clear assertion errors rather than file-collection crashes, and Stage 7 passes untouched with strict typing and clean ESLint:

1. **`tests/api/_rateLimitConfig.test.ts`** (~150 LOC, target <= 250 LOC):
   - Loads `"../../api/_rateLimitConfig"` when `api/_rateLimitConfig.ts` exists.
   - Verifies constants (`RATE_LIMIT_KEY_PREFIX`, `DEFAULT_RATE_LIMIT_TIMEOUT_MS`, deeply frozen `RATE_LIMIT_POLICIES`).
   - Tests `parsePositiveIntEnv` (defaults on unset/blank, valid bounds, invalid values + sanitized `console.warn` never echoing raw value).
   - Tests `resolveRateLimitConfig` (defaults & env overrides for `generatePlan` and `generateWeek`; `null` for unknown/prototype/non-string scopes).
   - Tests `buildRateLimitKey` (trim + `encodeURIComponent`), `buildRateLimitHeaders` (allowed vs 429 `Retry-After`), `createRateLimitErrorResponse` (429 with CORS + rate-limit headers + formatted wait text; 503 with CORS and no rate-limit headers), and `formatRetryWait` reference identity with `src/shared/formatRetryWait`.

2. **`tests/api/_firebaseAuth.test.ts`** (~160 LOC, target <= 250 LOC):
   - Loads `"../../api/_firebaseAuth"` when `api/_firebaseAuth.ts` exists.
   - Tests `decodeJwtPayload` (standard, UTF-8, unpadded base64url; malformed/whitespace/non-object JSON returns `null`).
   - Tests `verifyFirebaseToken` (missing `VITE_FIREBASE_API_KEY` throws before fetch; malformed/anonymous/missing-provider rejected pre-fetch; password/OAuth/email-only `accounts:lookup` success; 400/empty/bad-JSON/missing-or-mismatched-`localId` → 401 `INVALID_TOKEN`; 5xx → throws retryable error; disabled → 403 `USER_DISABLED`; provider-less/anonymous lookup → 403 `ANONYMOUS_NOT_ALLOWED`).
   - Verifies `api/_utils` re-exports identical `decodeJwtPayload` and `verifyFirebaseToken` function references.

3. **`tests/api/_aiClient.test.ts`** (~160 LOC, target <= 250 LOC):
   - Loads `"../../api/_aiClient"` when `api/_aiClient.ts` exists, and asserts `api/_aiClient.js` is removed.
   - Tests `AIProviderError` defaults (`502`, `"UPSTREAM_ERROR"`) and explicit options.
   - Tests missing `PROVIDER_API_KEY` / `API_URL` / `MODEL` throws `500 CONFIG_ERROR` with 0 fetch calls.
   - Tests primary model success (string content and non-string content → `""`).
   - Tests deduplicated fallback chain (`MODEL`, `MODEL_FALLBACK_1`, `MODEL_FALLBACK_2`) across HTTP non-2xx, network error, non-JSON body, and invalid `choices` envelope; verifies recovery on fallback and exhaustion error.
   - Tests timeout (`AbortError` / fake timers) throws `504 UPSTREAM_TIMEOUT` immediately without invoking fallback models and clears timers (`vi.getTimerCount() === 0`).
   - Verifies secret hygiene: thrown messages and `console.warn` output never contain `PROVIDER_API_KEY`, prompt text, or raw upstream response bodies.
