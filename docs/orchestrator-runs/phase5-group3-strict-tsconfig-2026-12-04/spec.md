# Phase 5 Group 3 Specification: Strict `tsconfig.json`, Strict-Mode Diagnostics & Plan Completion

- **Run ID:** `phase5-group3-strict-tsconfig-2026-12-04`
- **Baseline:** branch `iphone`, commit `3a6eeedc96c8eacd23657811776971dcf2ca9eca`
- **Plan Reference:** `MODULARIZATION_TS_PLAN.md` — Phase 5 (Group 3, final group)
- **Styling / CSS Changes:** **None** (Stage 6 `styler` is not required).
- **Persisted Data Shape Changes:** **None** (Firestore `users/{uid}`, `users/{uid}/workouts/{id}`, and `localStorage` `fitgen:active:v1` remain unchanged).

---

## 1. Summary & Scope

Groups 1 and 2 of Phase 5 converted all remaining `src/` and `api/` production modules to `.ts`/`.tsx` (zero production `.js`/`.jsx` files remain; 20 `*.test.js` suites remain under `src/` and `tests/api/`).

Group 3 locks in strict TypeScript checking across the repository:
1. Tighten `tsconfig.json` to enable `"strict": true` and remove `"allowJs": true` and `"checkJs": false`.
2. Fix all 6 strict-mode TypeScript diagnostics reported by `npx tsc -p tsconfig.json --noEmit --strict --allowJs false --checkJs false` (4 in `src/utils/generateNextWeekPlan.ts`, 1 in `src/features/workout/ActiveWorkout.test.tsx`, 1 in `src/hooks/useWorkout.test.tsx`).
3. Add lean Red-phase Vitest tests verifying strict `tsconfig.json` invariants, zero `.js`/`.jsx` production files in `src/` and `api/`, and `generateNextWeekPlan` null/undefined profile defaults.
4. Update `MODULARIZATION_TS_PLAN.md` to mark Phase 5 `Done` and check off completed Phase 5 checklist items.

---

## 2. Explicit Role Ownership Split

To respect subagent edit boundaries and Stage 4 test-hash freezing:

| Stage / Role | Permitted Files | Responsibilities |
|---|---|---|
| **Stage 3 (`tester`)** | `src/features/workout/ActiveWorkout.test.tsx`, `src/hooks/useWorkout.test.tsx`, `src/utils/generateNextWeekPlan.test.js`, `tests/tsconfig.strict.test.ts` (new) | 1. Fix the 2 strict-mode type errors in `ActiveWorkout.test.tsx` and `useWorkout.test.tsx`.<br>2. Add the Red-phase contract suite `tests/tsconfig.strict.test.ts` and the null/undefined profile edge-case test in `src/utils/generateNextWeekPlan.test.js` (must fail against baseline and pass after Stage 5). |
| **Stage 5 (`implementer`)** | `tsconfig.json`, `src/utils/generateNextWeekPlan.ts`, `MODULARIZATION_TS_PLAN.md` | 1. Tighten `tsconfig.json`.<br>2. Fix the 4 strict-mode diagnostics in `src/utils/generateNextWeekPlan.ts`.<br>3. Update `MODULARIZATION_TS_PLAN.md`.<br>4. Touch **zero** test files. |
| **Stage 6 (`styler`)** | *(skipped)* | No CSS or styling changes in this run. |

---

## 3. Detailed Design

### 3.1 `tsconfig.json` Tightening (`implementer`)

#### Current config
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "allowJs": true,
    "checkJs": false,
    "strict": false,
    "noEmit": true,
    "isolatedModules": true,
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "types": ["vite/client", "node"]
  },
  "include": ["src", "api", "tests"],
  "exclude": ["dist", "ios", "android", "node_modules"]
}
```

#### Target config
- Set `"strict": true`.
- Remove `"allowJs": true` and `"checkJs": false` (so `allowJs` defaults to `false`).
- Keep `"include": ["src", "api", "tests"]`, `"exclude": ["dist", "ios", "android", "node_modules"]`, and all other compiler options unchanged.

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noEmit": true,
    "isolatedModules": true,
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "types": ["vite/client", "node"]
  },
  "include": ["src", "api", "tests"],
  "exclude": ["dist", "ios", "android", "node_modules"]
}
```

#### Tooling interaction analysis
- **`npm run typecheck` (`tsc --noEmit`):** Typechecks all `.ts` and `.tsx` files across `src/`, `api/`, and `tests/` (including all `.test.ts`/`.test.tsx` suites) under `strict: true` with `allowJs` disabled. The 20 remaining `*.test.js` suites under `src/` and `tests/api/` are automatically omitted by `tsc` when `allowJs` is off (and verified to have zero imports from `.ts`/`.tsx` files). Any future accidental `.js`/`.jsx` import from `.ts`/`.tsx` fails `tsc` with `TS7016`.
- **`npm test` (`vitest run`):** `vitest.config.js` includes `**/*.test.{js,jsx,ts,tsx}` across `src/`, `api/`, `tests/`, `mcp/`, `scripts/`, so both existing `*.test.js` suites and `.test.ts`/`.test.tsx` suites run cleanly.
- **`npx eslint src api tests`:** `eslint.config.js` uses separate flat-config blocks for `**/*.{js,jsx}` and `**/*.{ts,tsx}` with non-type-aware `tseslint.configs.recommended`; unaffected by `tsconfig.json` tightening.
- **`npm run build` (`vite build`):** Vite bundles `src/` via `vite.config.js`; unaffected.

---

### 3.2 Production Strict-Mode Fixes (`implementer`)

#### Diagnostic Group A: `src/utils/generateNextWeekPlan.ts` (4 errors, lines 26–29)
- **Diagnostics:**
  - Line 26: `TS2322` — `goal: profile?.goal` (`string | undefined` not assignable to `GenerateWeekProfilePayload["goal"]: string`)
  - Line 27: `TS2322` — `level: profile?.level` (`string | undefined` not assignable to `GenerateWeekProfilePayload["level"]: string`)
  - Line 28: `TS2322` — `equipment: profile?.equipment` (`string | undefined` not assignable to `GenerateWeekProfilePayload["equipment"]: string`)
  - Line 29: `TS2322` — `selectedDays: profile?.selectedDays` (`string[] | undefined` not assignable to `GenerateWeekProfilePayload["selectedDays"]: string[]`)
- **Root cause:** `generateNextWeekPlan` accepts `profile: UserProfile | null | undefined` (matching `DataContextValue["profile"]: UserProfile | null`), while `GenerateWeekProfilePayload` in `src/types/api.ts` correctly requires non-optional `goal: string`, `level: string`, `equipment: string`, and `selectedDays: string[]` (shared with `api/_validateGenerateWeekBody.ts`).
- **Contract / Fix:**
  - Do **NOT** weaken `GenerateWeekProfilePayload` in `src/types/api.ts` and do **NOT** use type casts (`as`) or non-null assertions (`!`).
  - Keep `generateNextWeekPlan`'s public function signature unchanged:
    ```ts
    const generateNextWeekPlan = async (
      profile: UserProfile | null | undefined,
      plan: WorkoutPlan | null | undefined,
      history?: WorkoutLogEntry[] | null,
      feedback?: string | null
    ): Promise<NextWeekPlanResult>
    ```
  - Normalize nullable profile fields consistently with lines 36, 52, and 53 (`programName`, `recentWorkouts`, `feedback`) when constructing `payload.profile`:
    ```ts
    profile: {
      goal: profile?.goal ?? "",
      level: profile?.level ?? "",
      equipment: profile?.equipment ?? "",
      selectedDays: Array.isArray(profile?.selectedDays)
        ? profile.selectedDays
        : [],
      ...(profile?.duration !== undefined
        ? { duration: profile.duration }
        : {}),
      exclusions: normalizeProfileText(profile?.exclusions),
      priorities: normalizeProfileText(profile?.priorities),
    },
    ```
- **Edge cases & behavioral guarantees:**
  - Valid `UserProfile`: output is 100% identical to baseline (`goal`, `level`, `equipment`, `selectedDays` pass through unchanged; `duration` included iff `!== undefined`; `exclusions` and `priorities` normalized via `normalizeProfileText`).
  - `profile` is `null` or `undefined` (or missing any of the 4 fields): produces `{ goal: "", level: "", equipment: "", selectedDays: [], exclusions: "None", priorities: "None" }` (no `undefined` values for required `GenerateWeekProfilePayload` fields, and `duration` key omitted). Server validation (`api/_validateGenerateWeekBody.ts`) still rejects empty strings / empty `selectedDays` with `400 INVALID_REQUEST`.
  - Missing/empty `plan` or `plan.weeks`: continues throwing `"Cannot generate next week without an existing plan"` before fetching token or calling `requestNextWeekPlan`.

---

### 3.3 Test-File Strict-Mode Fixes (`tester`)

Under `strict: true` (`strictFunctionTypes: true`), function parameters are contravariant. `DataContextValue["addWorkout"]` in `src/context/DataContext.ts` has signature:
```ts
(workoutPayload: WorkoutLogPayload | RawWorkoutInput) => Promise<WorkoutLogEntry>
```
Two test helpers currently type their mock `addWorkout` parameter narrowly as `(payload: WorkoutLogPayload)`, causing `TS2322` when assigned to `DataContextValue`.

#### Diagnostic Group B: `src/features/workout/ActiveWorkout.test.tsx` (1 error, line 106)
- Import `type { RawWorkoutInput } from "../../services/firebase/firestoreServices"`.
- Update `RenderOverrides["addWorkout"]` from `(payload: WorkoutLogPayload) => Promise<WorkoutLogEntry>` to `DataContextValue["addWorkout"]`.
- Update `renderActiveWorkout` lines 81–86:
  ```ts
  const addWorkoutImpl: DataContextValue["addWorkout"] =
    overrides.addWorkout ?? vi.fn(async () => makeSavedEntry("workout-default"));
  const addWorkout = vi.fn(
    async (
      payload: WorkoutLogPayload | RawWorkoutInput
    ): Promise<WorkoutLogEntry> => {
      const saved = await addWorkoutImpl(payload);
      workoutsState = [...workoutsState, saved];
      return saved;
    }
  );
  ```
- Keep all existing test assertions and behaviors identical; introduce no `any` or unsafe casts.

#### Diagnostic Group C: `src/hooks/useWorkout.test.tsx` (1 error, line 126)
- Import `type { RawWorkoutInput } from "../services/firebase/firestoreServices"`.
- Update `RenderOverrides["addWorkout"]` from `(payload: WorkoutLogPayload) => Promise<WorkoutLogEntry>` to `DataContextValue["addWorkout"]`.
- Update `renderUseWorkout` lines 111–115:
  ```ts
  const addWorkout = vi.fn(
    async (
      payload: WorkoutLogPayload | RawWorkoutInput
    ): Promise<WorkoutLogEntry> => {
      const saved = overrides.addWorkout
        ? await overrides.addWorkout(payload)
        : makeLogEntry({ id: "doc-default" });
      workoutsState = [...workoutsState, saved];
      return saved;
    }
  );
  ```
- Note: replacing `{ id: "doc-default", ...payload }` with `makeLogEntry({ id: "doc-default" })` avoids spreading `RawWorkoutInput` (whose properties are `unknown`) onto `WorkoutLogEntry` without any cast; all existing tests that invoke `addWorkout` provide `overrides.addWorkout`.

---

### 3.4 `MODULARIZATION_TS_PLAN.md` Updates (`implementer`)

Update only the Phase 5 summary row and checklist items (no unrelated reformatting):
1. **Summary table (line 14):** Change Phase 5 status from `Pending` to `Done`:
   ```markdown
   | 5 | Modularize & type `api/` handlers + tighten TypeScript config | Done | `api/_validatePlan.js` (562 LOC), `_requestValidation.js` (422 LOC), and `_rateLimit.js` (397 LOC) stay monolithic; client/server contracts can drift |
   ```
2. **Phase 5 checklist (lines 140–148):**
   - Check off (`- [x]`) line 140: modularizing/converting `api/` helpers and handlers to `.ts`.
   - Check off (`- [x]`) line 146: converting `src/shared/*.js` and `src/utils/` re-exports to `.ts` and switching `tests/api/` to Vitest-transformed imports.
   - Check off (`- [x]`) line 147: tightening `tsconfig.json` (`strict: true`, removing `allowJs: true`).
   - Keep line 148 unchecked (`- [ ]`) as optional/ongoing, with an accurate parenthetical note:
     ```markdown
     - [ ] Optionally migrate `*.test.js`/`*.test.jsx` to `.test.ts`/`.test.tsx` incrementally as you touch them (Vitest handles mixed JS/TS suites cleanly; 20 `*.test.js` suites remain).
     ```

---

## 4. Red-Phase Test Plan (`tester`)

Keep new tests lean, pure (Node environment, no jsdom), and strictly typed (no `any`).

1. **New file: `tests/tsconfig.strict.test.ts`** (~60–80 LOC)
   - Reads and parses root `tsconfig.json` with a plain local `interface TsConfigShape`.
   - **AC-1 (Strict mode enabled):** Asserts `compilerOptions.strict === true`. *(Fails on baseline where `strict: false`.)*
   - **AC-2 (`allowJs` disabled / removed):** Asserts `compilerOptions.allowJs` is `undefined` or `false` (`!compilerOptions.allowJs`) and `compilerOptions.checkJs` is `undefined` or `false`. *(Fails on baseline where `allowJs: true`.)*
   - **AC-3 (No-emit & production coverage):** Asserts `compilerOptions.noEmit === true` and `include` contains `"src"` and `"api"`.
   - **AC-4 (Zero production `.js`/`.jsx` files):** Recursively scans `src/` and `api/` and asserts zero non-test `.js` or `.jsx` files exist (ignoring `*.test.js` / `*.test.jsx`).
2. **Existing file: `src/utils/generateNextWeekPlan.test.js`** (1 focused test case added)
   - **AC-5 (Null/undefined profile defaults):** Calls `generateNextWeekPlan(null, makePlan(), [], "")` and `generateNextWeekPlan(undefined, makePlan(), [], "")` (via `it.each([null, undefined])`) and asserts `payload.profile` equals:
     ```js
     {
       goal: "",
       level: "",
       equipment: "",
       selectedDays: [],
       exclusions: "None",
       priorities: "None",
     }
     ```
     and `"duration" in payload.profile` is `false`. *(Fails on baseline where `goal`, `level`, `equipment`, and `selectedDays` are `undefined`.)*

---

## 5. Acceptance Criteria (Verification Checklist)

- [ ] **AC-1:** `tsconfig.json` sets `"strict": true`, omits `"allowJs"` and `"checkJs"`, keeps `"noEmit": true`, and includes `"src"`, `"api"`, `"tests"`.
- [ ] **AC-2:** Zero non-test `.js`/`.jsx` files exist under `src/` or `api/`.
- [ ] **AC-3:** `generateNextWeekPlan` produces a valid `GenerateWeekProfilePayload` with `""` / `[]` defaults when `profile` is `null` or `undefined`, while preserving identical behavior for valid profiles and missing-plan errors.
- [ ] **AC-4:** `ActiveWorkout.test.tsx` and `useWorkout.test.tsx` type their `addWorkout` test mocks to accept `WorkoutLogPayload | RawWorkoutInput` matching `DataContextValue["addWorkout"]` with zero `any` or unsafe casts.
- [ ] **AC-5:** `MODULARIZATION_TS_PLAN.md` marks Phase 5 `Done` in the summary table, checks off the 3 completed Phase 5 bullets, and accurately leaves the optional test-migration bullet unchecked with the remaining `*.test.js` count noted.
- [ ] **AC-6 (Stage 3 Red Gate):** `tests/tsconfig.strict.test.ts` and the new `generateNextWeekPlan.test.js` case fail against baseline before Stage 5 edits; all pre-existing tests continue to pass.
- [ ] **AC-7 (Stage 7 Final Verification Gate):** After Stage 5, all four checks exit 0:
  - `npm run typecheck` (`tsc --noEmit` under `strict: true` without `allowJs`)
  - `npx eslint src api tests`
  - `npm test`
  - `npm run build`
