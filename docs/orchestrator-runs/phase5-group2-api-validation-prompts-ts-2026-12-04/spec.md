# Phase 5 Group 2 Specification: Modularize & Convert `api/` Validation and Prompt Modules to TypeScript

- **Run ID:** `phase5-group2-api-validation-prompts-ts-2026-12-04`
- **Plan Reference:** `MODULARIZATION_TS_PLAN.md` — Phase 5 ("Modularize & type `api/` + tighten TypeScript config")
- **Baseline:** Branch `iphone`, commit `7f9c4e6f32143903da5a6c0d27c029d213dedc33` (clean working tree)
- **Behavioral Contract:** Zero runtime behavior changes, zero persisted Firestore/`localStorage` shape changes, zero HTTP wire-contract changes, zero prompt-text changes.

---

## 1. Scope & Out-of-Scope Boundaries

| Item | Scope |
| --- | --- |
| Modularize & convert `api/_prompts.js` (305 LOC) → `api/_promptFormatters.ts` + `api/_prompts.ts` | **IN SCOPE** |
| Modularize & convert `api/_validatePlan.js` (428 LOC) → `api/_validatePlanOptions.ts` + `api/_validatePlanWeek.ts` + `api/_validatePlan.ts` | **IN SCOPE** |
| Modularize & convert `api/_requestValidation.js` (390 LOC) → `api/_requestFieldValidators.ts` + `api/_validateGenerateWeekBody.ts` + `api/_requestValidation.ts` | **IN SCOPE** |
| Remove temporary Group 1 `as` casts in `api/generatePlan.ts` and `api/generateWeek.ts` once typed validators land | **IN SCOPE** |
| Update existing `tests/api/*` & `src/shared/formatRetryWait.test.js` assertions and add unit tests for split modules under `tests/api/` | **IN SCOPE** |
| Tighten `tsconfig.json` (`strict: true`, remove `allowJs: true`) | **OUT OF SCOPE (Group 3)** |
| Modify `src/types/*`, `src/shared/*`, or Group 1 `api/` runtime modules (`_rateLimit*`, `_utils`, `_firebaseAuth`, `_aiClient`, `_extractJsonFromText`) | **OUT OF SCOPE** |

---

## 2. Endpoint Contracts, Error Shapes & Rate Limits (Unchanged)

Both deployable Edge Functions (`api/generatePlan.ts`, `api/generateWeek.ts`) retain `export const config = { runtime: "edge" };`, stay wrapped in `withAuth()`, use Web Standard APIs only, and preserve all HTTP status codes, JSON error shapes, CORS headers, rate-limit headers, and secret-hygiene guarantees identically:

| Endpoint | Method | Rate Limit Scope (Defaults) | Validation / Prompt Wiring |
| --- | --- | --- | --- |
| `/api/generatePlan` | `POST` | `"generatePlan"` (`10` req / `3600s`, fail-closed `503`) | `validateGeneratePlanBody` → `buildInitialPlanPrompt` → `validatePlan(..., { mode: "initial", selectedDays, expectedWeekNumber: 1, expectedTotalWeeks: weeks })` |
| `/api/generateWeek` | `POST` | `"generateWeek"` (`20` req / `3600s`, fail-closed `503`) | `validateGenerateWeekBody` → `buildNextWeekPrompt` → `validatePlan(..., { mode: "week", selectedDays, expectedWeekNumber: lastWeek.weekNumber + 1 })` |

Error responses tied to Group 2 validators remain identical:
- **Request validation failure (`400`):** `{ error: "Invalid request payload", code: "INVALID_REQUEST", details: string[] }` (no rate-limit headers; fails before Upstash/AI calls).
- **Plan validation failure (`422`):** `{ error: "AI response failed plan validation", code: "PLAN_VALIDATION_FAILED", details: string[] }` (includes `X-RateLimit-*` headers).

---

## 3. Conventions & TypeScript Discipline

1. **Extensionless relative imports:** Follow Group 1's strategy everywhere in `api/` and `tests/` (e.g., `../src/shared/validation`, `./_promptFormatters`, `./_validatePlanOptions`). Never write `.js` or `.ts` extensions in relative imports.
2. **Vercel Edge hygiene:** Every internal helper under `api/` MUST start with `_` so Vercel never deploys it as a route. Use Web Standard APIs only — zero Node-only imports (`node:*`, `fs`, `path`, `crypto`, `Buffer`) in `api/`.
3. **Strict-ready lightweight TS:** Plain `interface` and `type` only, zero `any`, explicit `import type` / `export type` (required by `isolatedModules: true`), clean `unknown` narrowing without non-null `!` or unsafe casts so Group 3 (`strict: true`, removing `allowJs: true`) passes with zero rework.
4. **File-size discipline:** Every resulting `.ts` module stays single-purpose and <= ~190 LOC.

---

## 4. File Inventory & Dependency Graph

### 4.1 Exact Production Files

| Action | Path | Target LOC | Single Responsibility |
| --- | --- | --- | --- |
| Create | `api/_promptFormatters.ts` | ~115 | Profile/duration/workout formatting & goal/equipment instructions |
| Convert (delete `.js`) | `api/_prompts.ts` | ~185 | Single-source JSON schema snippet (`buildPlanSchemaSnippet`), prompt templates (`buildInitialPlanPrompt`, `buildNextWeekPrompt`), and facade re-exports from `_promptFormatters` |
| Create | `api/_validatePlanOptions.ts` | ~110 | `validatePlan` option validation (`mode`, `selectedDays`, `expectedWeekNumber`, `expectedTotalWeeks`) + small shared primitives (`parsePositiveInt`, `sanitizeOptionalString`) |
| Create | `api/_validatePlanWeek.ts` | ~175 | Exercise, schedule day, and week validation/sanitization (`validateExercise`, `validateWeek`) |
| Convert (delete `.js`) | `api/_validatePlan.ts` | ~135 | Top-level `validatePlan` orchestrator (initial vs week mode, bare-week support, `totalWeeks` resolution) + typed overloads and default export |
| Create | `api/_requestFieldValidators.ts` | ~145 | Reusable field-level request validators (`validateRequiredString`, `validateSelectedDays`, `validateDuration`, `validateWeeks`, strict/lenient profile text, optional trimmed string) and `ValidationResult<T>` |
| Create | `api/_validateGenerateWeekBody.ts` | ~180 | `POST /api/generateWeek` request payload schema validation & normalization (`validateGenerateWeekBody`) |
| Convert (delete `.js`) | `api/_requestValidation.ts` | ~85 | `POST /api/generatePlan` request payload validation (`validateGeneratePlanBody`) + facade re-export of `validateGenerateWeekBody` and shared types |
| Modify | `api/generatePlan.ts` | ~85 | Remove Group 1 temporary `as GeneratePlanRequest` / `as WorkoutPlan` casts and unused `WorkoutPlan` import |
| Modify | `api/generateWeek.ts` | ~92 | Remove Group 1 temporary `as GenerateWeekRequest` / `as NextWeekPlanResult` casts and unused `GenerateWeekRequest` / `NextWeekPlanResult` imports |
| Delete | `api/_prompts.js`, `api/_validatePlan.js`, `api/_requestValidation.js` | — | Replaced by `.ts` equivalents |

### 4.2 One-Way Acyclic Dependency Graph

```text
src/shared/{validation,parseSetsCount,parseRestSeconds,normalizeProfileText}.ts  (zero imports)
src/types/{api,plan,profile}.ts                                                  (types only)

api/_promptFormatters.ts          -> src/shared/{normalizeProfileText,validation}, src/types/api
api/_prompts.ts                   -> ./_promptFormatters, src/types/{api,profile}

api/_validatePlanOptions.ts       -> src/shared/validation
api/_validatePlanWeek.ts          -> ./_validatePlanOptions, src/shared/{validation,parseSetsCount,parseRestSeconds}, src/types/plan
api/_validatePlan.ts              -> ./_validatePlanOptions, ./_validatePlanWeek, src/shared/validation, src/types/plan

api/_requestFieldValidators.ts    -> src/shared/{validation,normalizeProfileText}
api/_validateGenerateWeekBody.ts  -> ./_requestFieldValidators, ./_promptFormatters, src/shared/validation, src/types/api
api/_requestValidation.ts         -> ./_requestFieldValidators, ./_validateGenerateWeekBody, src/shared/validation, src/types/api

api/generatePlan.ts               -> ./_utils, ./_requestValidation, ./_rateLimit, ./_prompts, ./_aiClient, ./_extractJsonFromText, ./_validatePlan
api/generateWeek.ts               -> ./_utils, ./_requestValidation, ./_rateLimit, ./_prompts, ./_aiClient, ./_extractJsonFromText, ./_validatePlan
```

Note: Request validation (`_validateGenerateWeekBody.ts`) now imports `resolveDurationMinutes` directly from `./_promptFormatters` instead of `./_prompts`, eliminating unnecessary coupling to prompt templates.

---

## 5. Module Specifications, Types & Signatures

### 5.1 Prompts Split

#### `api/_promptFormatters.ts` (NEW, ~115 LOC)

Imports `normalizeProfileText` from `"../src/shared/normalizeProfileText"`, `isPlainObject` from `"../src/shared/validation"`, and `type { GenerateWeekLastWeekSummary }` from `"../src/types/api"`.

- **Re-exports:**
  - `export { normalizeProfileText };`
- **Exported Constants:**
  - `export const DEFAULT_DURATION_MINUTES = 60;`
  - `export const NO_RECENT_WORKOUTS_TEXT = "No logs recorded yet (assume standard progression).";`
- **Exported Functions:**
  - `export function resolveDurationMinutes(rawDuration: unknown): number`
    - Parses finite `number` or non-blank `string`, rounds via `Math.round(parsed)`, returns `rounded` when `> 0`, otherwise `DEFAULT_DURATION_MINUTES` (`60`).
  - `export function formatRecentWorkouts(recentWorkouts: unknown): string`
    - Returns `NO_RECENT_WORKOUTS_TEXT` when not a non-empty array or when no entries pass `isPlainObject`.
    - Takes `.slice(-10)` before filtering plain objects.
    - Reads `focus` from `log.focus` (non-blank trimmed string), falling back to legacy nested `isPlainObject(log.workout) && log.workout.focus`, else `"Workout"`.
    - Counts `Array.isArray(log.logs) ? log.logs.length : 0`.
    - Computes `Math.floor(rawDurationSec / 60)` when `typeof log.duration === "number" && Number.isFinite(log.duration) && log.duration > 0`, else `0`.
    - Joins `${focus}: ${exerciseCount} exercises completed. Duration: ${durationMinutes} minutes.` with `"\n"`.
  - `export function formatPreviousWeekSummary(lastWeek: GenerateWeekLastWeekSummary): string`
    - Returns `JSON.stringify(lastWeek.schedule.map((d) => ({ day: d.dayName, focus: d.focus, exercises: d.exercises.map((e) => e.name) })))`.
  - `export function getEquipmentInstruction(equipment: string): string`
    - Exact case/whitespace-insensitive switch for `"full gym"`, `"home gym (basic equipment)"`, `"bodyweight"`, and default fallback verbatim from `api/_prompts.js`.
  - `export function getGoalInstruction(goal: string): string`
    - Exact case/whitespace-insensitive switch for `"build muscle"`, `"lose weight"`, `"gain strength"`, and default fallback verbatim from `api/_prompts.js`.

#### `api/_prompts.ts` (REPLACES `api/_prompts.js`, ~185 LOC)

Imports from `"./_promptFormatters"`, `type { GenerateWeekLastWeekSummary }` from `"../src/types/api"`, and `type { ProfileTextInput }` from `"../src/types/profile"`.

- **Re-exports (preserving 100% of existing public surface):**
  - `export { DEFAULT_DURATION_MINUTES, formatRecentWorkouts, normalizeProfileText, resolveDurationMinutes } from "./_promptFormatters";`
- **Exported Types:**
  ```ts
  export interface PlanSchemaSnippetOptions {
    mode?: "initial" | "week";
    weekNumber?: number;
    totalWeeks?: number;
  }

  export interface InitialPlanPromptProfile {
    goal?: string;
    level?: string;
    selectedDays?: string[];
    equipment?: string;
    duration?: number | string;
    weeks?: number;
    exclusions?: ProfileTextInput;
    priorities?: ProfileTextInput;
  }

  export interface NextWeekPromptProfile {
    goal?: string;
    level?: string;
    equipment?: string;
    selectedDays?: string[];
    duration?: number | string;
    exclusions?: ProfileTextInput;
    priorities?: ProfileTextInput;
  }

  export interface NextWeekPromptParams {
    profile?: NextWeekPromptProfile | null;
    programName?: string;
    lastWeek: GenerateWeekLastWeekSummary;
    recentWorkouts?: readonly unknown[];
    feedback?: string;
  }
  ```
- **Exported Functions:**
  - `export function buildPlanSchemaSnippet(options?: PlanSchemaSnippetOptions): string`
    - Single source of truth for the JSON plan schema snippet (retains exact defaults `mode = "initial"`, `weekNumber = 1`, `totalWeeks` included only when `isInitial && totalWeeks !== undefined`, formatted with `JSON.stringify(schema, null, 2)`).
  - `export function buildInitialPlanPrompt(profile: InitialPlanPromptProfile): string`
    - Exact fallback defaults (`goal: "general fitness"`, `level: "beginner"`, `equipment: "bodyweight"`) and verbatim prompt template text.
  - `export function buildNextWeekPrompt(params: NextWeekPromptParams): string`
    - Exact fallback defaults (`goal: "general fitness"`, `level: "intermediate"`, `equipment: "bodyweight"`, `programName: "their training program"`, `feedback: "None"`), delegates previous week & recent workout formatting to `_promptFormatters`, and preserves prompt template text verbatim.

---

### 5.2 Plan Validation Split

#### `api/_validatePlanOptions.ts` (NEW, ~110 LOC)

Imports `isPlainObject`, `normalizeWeekday`, and `type { Weekday }` from `"../src/shared/validation"`.

- **Exported Types:**
  ```ts
  export type PlanValidationMode = "initial" | "week";

  export interface ValidatePlanOptions {
    mode?: PlanValidationMode;
    selectedDays?: string[];
    expectedWeekNumber?: number;
    expectedTotalWeeks?: number;
  }

  export type ValidatePlanOptionsResult =
    | { ok: false; errors: string[] }
    | {
        ok: true;
        mode: PlanValidationMode;
        selectedDaysSet: Set<Weekday> | null;
        expectedWeekNumber: number | undefined;
        expectedTotalWeeks: number | undefined;
      };
  ```
- **Exported Functions:**
  - `export function parsePositiveInt(value: unknown): number | null`
    - Accepts safe integers `>= 1` or trimmed `/^\d+$/` strings resolving to safe integers `>= 1`; otherwise `null`.
  - `export function sanitizeOptionalString(value: unknown): string`
    - Returns `typeof value === "string" ? value.trim() : ""`.
  - `export function validatePlanOptions(options: unknown): ValidatePlanOptionsResult`
    - Fails immediately with `["options: must be a plain object"]` when `options !== undefined && !isPlainObject(options)`.
    - Collects all option errors in a single pass with exact messages:
      - `'mode: must be "initial" or "week"'`
      - `"selectedDays: must be a non-empty array of valid weekday names"`
      - `` `selectedDays[${idx}]: must be a valid weekday name` ``
      - `"expectedWeekNumber: must be a positive integer (>= 1)"`
      - `"expectedTotalWeeks: must be a positive integer (>= 1)"`
    - Uses `typeof val !== "number" || !Number.isInteger(val) || val < 1` for strict-TS narrowing without casts.

#### `api/_validatePlanWeek.ts` (NEW, ~175 LOC)

Imports `isPlainObject`, `normalizeWeekday`, `type { Weekday }` from `"../src/shared/validation"`; `parseSetsCount` from `"../src/shared/parseSetsCount"`; `DEFAULT_REST_SECONDS`, `parseStrictRestSeconds` from `"../src/shared/parseRestSeconds"`; `sanitizeOptionalString` from `"./_validatePlanOptions"`; and `type { Exercise, PlanDay, PlanWeek }` from `"../src/types/plan"`.

- **Exported Types:**
  ```ts
  export interface SanitizedExercise extends Exercise {
    sets: number;
    restSeconds: number;
    notes: string;
    alternatives: string[];
  }

  export interface SanitizedPlanDay extends PlanDay {
    dayNumber: number;
    exercises: SanitizedExercise[];
  }

  export interface SanitizedPlanWeek extends PlanWeek {
    description: string;
    coachNotes: string;
    schedule: SanitizedPlanDay[];
  }

  export interface WeekValidationContext {
    selectedDaysSet: Set<Weekday> | null;
    expectedWeekNumber: number | undefined;
  }
  ```
- **Internal Helpers:**
  - `sanitizeRestSeconds(exercise: Record<string, unknown>): number` — prefers `parseStrictRestSeconds(exercise.restSeconds)`, then `parseStrictRestSeconds(exercise.rest)`, else `DEFAULT_REST_SECONDS`.
  - `sanitizeAlternatives(rawAlternatives: unknown, exerciseName: string): string[]` — trims non-empty strings, filters out duplicates and matches against `exerciseName` (case-insensitive), preserves first-seen casing.
  - `hasValidUniqueDayNumbers(rawSchedule: unknown[]): boolean` — verifies every item is a plain object with unique positive integer `dayNumber`.
- **Exported Functions:**
  - `export function validateExercise(rawExercise: unknown, path: string, errors: string[]): SanitizedExercise | null`
    - Validates plain object, required trimmed `name`, required non-empty trimmed string or finite positive number `reps` (stringified), delegates `sets` to `parseSetsCount` and rest to `sanitizeRestSeconds` (`rest: "${restSeconds}s"`), sanitizes `notes` and `alternatives`. Exact error messages preserved.
  - `export function validateWeek(rawWeek: unknown, weekIndex: number, context: WeekValidationContext, errors: string[]): SanitizedPlanWeek | null`
    - Validates plain object, positive integer `weekNumber` (and optional `expectedWeekNumber` match), non-empty `schedule` array, per-day plain object, `dayName` normalization via `normalizeWeekday`, `selectedDaysSet` membership (`!canonicalDay || !context.selectedDaysSet.has(canonicalDay)` for strict `Set<Weekday>` typing with identical semantics), case-insensitive duplicate day rejection, required `focus`, non-empty `exercises` array, and `dayNumber` preservation vs `dayIndex + 1` re-indexing. Exact error messages preserved.

#### `api/_validatePlan.ts` (REPLACES `api/_validatePlan.js`, ~135 LOC)

Imports `isPlainObject` from `"../src/shared/validation"`, `type { NextWeekPlanResult, WorkoutPlan }` from `"../src/types/plan"`, `parsePositiveInt`, `sanitizeOptionalString`, `validatePlanOptions`, `type { PlanValidationMode, ValidatePlanOptions }` from `"./_validatePlanOptions"`, and `validateWeek`, `type { SanitizedExercise, SanitizedPlanDay, SanitizedPlanWeek }` from `"./_validatePlanWeek"`.

- **Exported Types:**
  ```ts
  export type {
    PlanValidationMode,
    ValidatePlanOptions,
  } from "./_validatePlanOptions";
  export type {
    SanitizedExercise,
    SanitizedPlanDay,
    SanitizedPlanWeek,
  } from "./_validatePlanWeek";

  export interface ValidatedInitialPlan extends WorkoutPlan {
    description: string;
    weeks: SanitizedPlanWeek[];
  }

  export interface ValidatedWeekPlan extends NextWeekPlanResult {
    weeks: SanitizedPlanWeek[];
  }

  export interface ValidatePlanFailure {
    ok: false;
    errors: string[];
  }

  export interface ValidateInitialPlanSuccess {
    ok: true;
    plan: ValidatedInitialPlan;
  }

  export interface ValidateWeekPlanSuccess {
    ok: true;
    plan: ValidatedWeekPlan;
  }

  export type ValidatePlanResult =
    | ValidateInitialPlanSuccess
    | ValidateWeekPlanSuccess
    | ValidatePlanFailure;
  ```
- **Exported Functions (named + default export):**
  ```ts
  export function validatePlan(
    rawPlan: unknown,
    options: ValidatePlanOptions & { mode: "week" }
  ): ValidateWeekPlanSuccess | ValidatePlanFailure;
  export function validatePlan(
    rawPlan: unknown,
    options?: ValidatePlanOptions & { mode?: "initial" }
  ): ValidateInitialPlanSuccess | ValidatePlanFailure;
  export function validatePlan(
    rawPlan: unknown,
    options?: ValidatePlanOptions
  ): ValidatePlanResult;
  export function validatePlan(
    rawPlan: unknown,
    options: unknown = {}
  ): ValidatePlanResult
  ```
  - `export default validatePlan;`
  - Preserves exact behavior: option check first, plain-object check, initial vs week mode (including bare-week `rawPlan.schedule !== undefined`), multi-error collection across weeks, `totalWeeks` precedence (`expectedTotalWeeks ?? parsePositiveInt(rawPlan.totalWeeks) ?? sanitizedWeeks.length`), omission of blank/absent `programName`/`description` and `totalWeeks` in week mode, zero `undefined` values, pure/non-mutating/idempotent/silent on console.

---

### 5.3 Request Validation Split

#### `api/_requestFieldValidators.ts` (NEW, ~145 LOC)

Imports `normalizeWeekday`, `type { Weekday }` from `"../src/shared/validation"` and `normalizeProfileText` from `"../src/shared/normalizeProfileText"`.

- **Exported Types:**
  ```ts
  export type ValidationResult<T> =
    | { ok: true; data: T }
    | { ok: false; errors: string[] };
  ```
- **Exported Functions:**
  - `export function validateRequiredString(value: unknown, fieldPath: string, maxLength: number, errors: string[]): string`
  - `export function validateOptionalTrimmedString(value: unknown, fieldPath: string, maxLength: number, errors: string[]): string`
    - When `value === undefined || value === null`, returns `""`.
    - When `typeof value !== "string" || value.length > maxLength`, pushes `` `${fieldPath}: must be a string of at most ${maxLength} characters` `` and returns `""`.
    - Otherwise returns `value.trim()`.
  - `export function validateSelectedDays(value: unknown, fieldPath: string, errors: string[]): Weekday[]`
    - Enforces array length `1..7`, normalizes via `normalizeWeekday`, deduplicates while preserving first-seen order.
  - `export function validateDuration(value: unknown, errors: string[]): number`
    - Accepts finite number or `/^\s*\d+(?:\.\d+)?\s*$/` string, rounds via `Math.round`, enforces `10..240`.
  - `export function validateWeeks(value: unknown, errors: string[]): number`
    - Accepts safe integer or `/^\s*\d+\s*$/` string, enforces `1..52`.
  - `export function validateStrictOptionalProfileText(value: unknown, fieldPath: string, errors: string[]): string`
    - Null/undefined → `"None"`; string (<= 500 chars) → `normalizeProfileText(value)`; array (<= 20 items, each string <= 100 chars) → `normalizeProfileText(value)` (or `"None"` if any item invalid); other types → error.
  - `export function validateLenientOptionalProfileText(value: unknown, fieldPath: string, errors: string[]): string`
    - Rejects string `> 500` chars; otherwise returns `normalizeProfileText(value)`.

#### `api/_validateGenerateWeekBody.ts` (NEW, ~180 LOC)

Imports `isPlainObject`, `type { Weekday }` from `"../src/shared/validation"`; `type { GenerateWeekDaySummary, GenerateWeekExerciseSummary, GenerateWeekLastWeekSummary, GenerateWeekProfilePayload }` from `"../src/types/api"`; `resolveDurationMinutes` from `"./_promptFormatters"`; and `validateLenientOptionalProfileText`, `validateOptionalTrimmedString`, `validateRequiredString`, `validateSelectedDays`, `type { ValidationResult }` from `"./_requestFieldValidators"`.

- **Exported Types:**
  ```ts
  export interface NormalizedGenerateWeekProfile extends GenerateWeekProfilePayload {
    selectedDays: Weekday[];
    duration: number;
  }

  export interface NormalizedGenerateWeekBody {
    profile: NormalizedGenerateWeekProfile;
    programName: string;
    lastWeek: GenerateWeekLastWeekSummary;
    recentWorkouts: Record<string, unknown>[];
    feedback: string;
  }
  ```
- **Internal Helpers (clean decomposition within the file):**
  - `validateWeekProfile(rawProfile: unknown, errors: string[]): NormalizedGenerateWeekProfile | null`
  - `validateLastWeek(rawLastWeek: unknown, errors: string[]): GenerateWeekLastWeekSummary | null`
  - `validateRecentWorkouts(rawWorkouts: unknown, errors: string[]): Record<string, unknown>[]`
- **Exported Function:**
  - `export function validateGenerateWeekBody(body: unknown): ValidationResult<NormalizedGenerateWeekBody>`
    - Exact validation rules and error messages from `api/_requestValidation.js` lines 193–390 (`profile`, `programName` <= 200, `lastWeek` with `weekNumber` 1..100, `schedule` 1..7, `exercises` 1..30, optional `dayNumber` when `typeof rawDay.dayNumber === "number" && Number.isSafeInteger(rawDay.dayNumber)`, `recentWorkouts` <= 50 plain objects, `feedback` <= 1000).
    - Narrows cleanly on `if (errors.length > 0 || normalizedProfile === null || normalizedLastWeek === null) return { ok: false, errors };`.

#### `api/_requestValidation.ts` (REPLACES `api/_requestValidation.js`, ~85 LOC)

Imports `isPlainObject`, `type { Weekday }` from `"../src/shared/validation"`, `type { GeneratePlanRequest }` from `"../src/types/api"`, field validators + `type { ValidationResult }` from `"./_requestFieldValidators"`, and `validateGenerateWeekBody` + types from `"./_validateGenerateWeekBody"`.

- **Re-exports (preserving 100% of existing public surface):**
  - `export { validateGenerateWeekBody } from "./_validateGenerateWeekBody";`
  - `export type { ValidationResult } from "./_requestFieldValidators";`
  - `export type { NormalizedGenerateWeekBody, NormalizedGenerateWeekProfile } from "./_validateGenerateWeekBody";`
- **Exported Types:**
  ```ts
  export interface NormalizedGeneratePlanBody extends GeneratePlanRequest {
    selectedDays: Weekday[];
  }
  ```
- **Exported Function:**
  - `export function validateGeneratePlanBody(body: unknown): ValidationResult<NormalizedGeneratePlanBody>`
    - Exact validation rules and error messages from `api/_requestValidation.js` lines 135–185 (`goal` 100, `level` 100, `equipment` 150, `selectedDays`, `duration`, `weeks`, strict `exclusions`, strict `priorities`).

---

### 5.4 Endpoint Cast Cleanup (`api/generatePlan.ts` & `api/generateWeek.ts`)

- **`api/generatePlan.ts`:**
  - Remove `import type { WorkoutPlan } from "../src/types/plan";` (no longer needed directly; `GeneratePlanResponse` already types `plan: WorkoutPlan`).
  - Replace `const requestData = reqCheck.data as GeneratePlanRequest;` with `const requestData: GeneratePlanRequest = reqCheck.data;`.
  - Replace `plan: planCheck.plan as WorkoutPlan,` with `plan: planCheck.plan,`.
- **`api/generateWeek.ts`:**
  - Remove unused `GenerateWeekRequest` and `NextWeekPlanResult` type imports.
  - Replace `const { profile, programName, lastWeek, recentWorkouts, feedback } = reqCheck.data as GenerateWeekRequest;` with `const { profile, programName, lastWeek, recentWorkouts, feedback } = reqCheck.data;`.
  - Replace `plan: planCheck.plan as NextWeekPlanResult,` with `plan: planCheck.plan,`.

---

## 6. Acceptance Criteria

1. **Prompts Split:** `api/_promptFormatters.ts` and `api/_prompts.ts` exist (each <= ~190 LOC), `api/_prompts.js` is removed, `api/_prompts.ts` preserves all existing exports (`DEFAULT_DURATION_MINUTES`, `normalizeProfileText`, `resolveDurationMinutes`, `formatRecentWorkouts`, `buildPlanSchemaSnippet`, `buildInitialPlanPrompt`, `buildNextWeekPrompt`), `normalizeProfileText` shares reference identity with `src/shared/normalizeProfileText`, and generated prompt text is verbatim identical.
2. **Plan Validation Split:** `api/_validatePlanOptions.ts`, `api/_validatePlanWeek.ts`, and `api/_validatePlan.ts` exist (each <= ~185 LOC), `api/_validatePlan.js` is removed, `api/_validatePlan.ts` exports `validatePlan` as both named and default export, delegates weekday/sets/rest parsing to `src/shared/*`, and preserves all validation rules, error messages, sanitization, immutability, idempotency, and zero-`undefined` guarantees.
3. **Request Validation Split:** `api/_requestFieldValidators.ts`, `api/_validateGenerateWeekBody.ts`, and `api/_requestValidation.ts` exist (each <= ~185 LOC), `api/_requestValidation.js` is removed, `api/_requestValidation.ts` exports `validateGeneratePlanBody` and `validateGenerateWeekBody` (same reference as `_validateGenerateWeekBody`), and preserves all validation rules, normalization, and error messages.
4. **Zero JS Remaining in `api/` & Clean Endpoint Typing:** No `.js` files remain under `api/`; `api/generatePlan.ts` and `api/generateWeek.ts` have zero temporary `as` assertions for request/plan validation results; `tsconfig.json` is untouched (Group 3 remains deferred).
5. **Edge, Vercel & Type Hygiene:** All helper modules in `api/` are `_`-prefixed, zero `*.test.*` files exist in `api/`, zero Node-only imports exist in `api/` or `src/shared/`, zero `any` types exist in new/converted `.ts` files, and all relative imports are extensionless.
6. **Quality Gates:** `npm test`, `npx eslint src api tests`, `npm run typecheck`, and `npm run build` all exit `0`.

---

## 7. Red-Gate-Ready Test Plan (For `tester`)

`tester` runs in **Stage 3 (BEFORE `implementer`)**, updates/creates all test files below, freezes test hashes, and runs `npm test` to produce a clean, meaningful **red proof** (non-zero exit with assertion failures — never file-collection/transform crashes). Those exact frozen test files MUST pass untouched in **Stage 7** after `implementer` finishes.

### 7.1 Existing Test Files to Update

| Test File | Required Updates | Red-Phase Trigger (Stage 3) |
| --- | --- | --- |
| `tests/api/_prompts.test.js` | Add `import { existsSync } from "node:fs";` and a test asserting `api/_prompts.ts` & `api/_promptFormatters.ts` exist and `api/_prompts.js` is removed. Keep existing static import `import * as promptsModule from "../../api/_prompts";` and all behavioral assertions intact. | Fails on `_prompts.ts` / `_promptFormatters.ts` existence assertion. |
| `tests/api/_validatePlan.test.js` | Add `import { existsSync } from "node:fs";` and a test asserting `api/_validatePlan.ts`, `api/_validatePlanOptions.ts`, and `api/_validatePlanWeek.ts` exist and `api/_validatePlan.js` is removed. Keep existing static import and all behavioral assertions intact. | Fails on `_validatePlan.ts` / `_validatePlanOptions.ts` / `_validatePlanWeek.ts` existence assertion. |
| `src/shared/formatRetryWait.test.js` | Update `consumerChecks` entries from `.js` to `.ts` and include every new Group 2 sibling module (`../../api/_validatePlan.ts`, `../../api/_validatePlanOptions.ts`, `../../api/_validatePlanWeek.ts`, `../../api/_requestValidation.ts`, `../../api/_requestFieldValidators.ts`, `../../api/_validateGenerateWeekBody.ts`, `../../api/_prompts.ts`, `../../api/_promptFormatters.ts`) so no duplicate weekday/sets/rest/profile-text helpers exist anywhere in `api/`. Assert the 3 replaced `.js` files (`../../api/_validatePlan.js`, `../../api/_requestValidation.js`, `../../api/_prompts.js`) are removed. | Fails on `.ts` source existence & `.js` removal checks. |

### 7.2 New Unit Test Files to Create under `tests/api/`

Follow the exact red-phase-safe dynamic-import pattern from `tests/api/_rateLimitConfig.test.ts` for newly created Stage 4 modules (`existsSync(new URL("../../api/_<mod>.ts", import.meta.url))` + `await import(MODULE_PATH)` using an extensionless relative string constant, NO `/* @vite-ignore */`, and lightweight local module interfaces with zero `any`). Static imports may be used only for modules that already exist in Stage 3 (`../../api/_prompts`, `../../api/_validatePlan`, `../../api/_requestValidation`, `../../src/shared/*`).

1. **`tests/api/_promptFormatters.test.ts`** (~130 LOC, target <= 200 LOC):
   - Dynamically loads `"../../api/_promptFormatters"` when `api/_promptFormatters.ts` exists.
   - Verifies `DEFAULT_DURATION_MINUTES === 60`, `NO_RECENT_WORKOUTS_TEXT`, and function reference identity for `normalizeProfileText` (vs `src/shared/normalizeProfileText` and `api/_prompts`), `resolveDurationMinutes` (vs `api/_prompts`), and `formatRecentWorkouts` (vs `api/_prompts`).
   - Tests `resolveDurationMinutes` across valid numbers/strings/rounding and invalid/non-positive/non-numeric inputs (`-> 60`).
   - Tests `formatRecentWorkouts` across empty/null/non-object arrays, flat + legacy nested `{ workout: { focus } }` shapes, negative/missing duration (`-> 0 minutes`), and last-10 truncation.
   - Tests `formatPreviousWeekSummary` JSON output shape (`[{ day, focus, exercises }]`).
   - Tests `getEquipmentInstruction` and `getGoalInstruction` across all 3 canonical case/whitespace-insensitive options plus custom fallback strings.

2. **`tests/api/_validatePlanHelpers.test.ts`** (~150 LOC, target <= 220 LOC):
   - Dynamically loads `"../../api/_validatePlanOptions"` and `"../../api/_validatePlanWeek"` when their `.ts` files exist.
   - **`_validatePlanOptions`:** tests `parsePositiveInt` (integers, trimmed integer strings, rejects `0`/negatives/floats/non-digits), `sanitizeOptionalString`, and `validatePlanOptions` (default `mode: "initial"`, `mode: "week"`, canonical `Set<Weekday>` normalization, non-object options immediate failure, invalid mode/selectedDays/prototype keys/`expectedWeekNumber`/`expectedTotalWeeks`, single-pass multi-error collection).
   - **`_validatePlanWeek`:** tests `validateExercise` (non-object returns `null`, missing name/reps, numeric reps stringification, `sets` via shared `parseSetsCount`, `restSeconds` precedence over `rest` and default `90s`, case-insensitive deduplicated `alternatives` excluding exercise name) and `validateWeek` (non-object returns `null`, invalid/mismatched `weekNumber`, empty schedule, `selectedDaysSet` enforcement, duplicate day detection, required `focus`, empty `exercises`, `dayNumber` preservation vs `1..n` re-indexing).

3. **`tests/api/_requestValidation.test.ts`** (~200 LOC, target <= 260 LOC):
   - Asserts `api/_requestValidation.ts`, `api/_requestFieldValidators.ts`, and `api/_validateGenerateWeekBody.ts` exist and `api/_requestValidation.js` is removed.
   - Dynamically loads `"../../api/_requestFieldValidators"` and `"../../api/_validateGenerateWeekBody"`, and statically imports `"../../api/_requestValidation"`.
   - Verifies `api/_requestValidation.validateGenerateWeekBody === _validateGenerateWeekBody.validateGenerateWeekBody`.
   - **`_requestFieldValidators`:** tests `validateRequiredString`, `validateOptionalTrimmedString`, `validateSelectedDays` (canonicalization, dedupe, 1..7 bounds, prototype keys), `validateDuration` (rounding, numeric strings, 10..240 bounds, rejects booleans/non-numeric), `validateWeeks` (1..52 integers & integer strings, rejects floats), `validateStrictOptionalProfileText` (null/undefined, 500-char limit, array <= 20, item <= 100, rejects invalid types), and `validateLenientOptionalProfileText` (500-char string cap, tolerant normalization).
   - **`validateGeneratePlanBody`:** tests valid normalization (trimmed strings, canonical deduped weekdays, string duration/weeks, array exclusions/priorities), non-object body rejection, and single-pass multi-error collection.
   - **`validateGenerateWeekBody`:** tests valid normalization (resolved duration with 60m fallback, optional `dayNumber` preserved only for safe integers, trimmed `programName`/`feedback`, lenient profile text, omitted optional fields), non-object body rejection, bounds enforcement (`lastWeek.weekNumber` 1..100, `schedule` 1..7, `exercises` 1..30, `recentWorkouts` <= 50 plain objects, `programName` <= 200, `feedback` <= 1000), and single-pass multi-error collection.
