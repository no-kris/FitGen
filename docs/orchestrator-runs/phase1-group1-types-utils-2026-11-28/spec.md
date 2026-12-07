# Phase 1, Group 1 Specification — Core Domain Types & Pure Client Utilities

**Plan reference:** `MODULARIZATION_TS_PLAN.md` — Phase 1, Group 1  
**Run ID:** `phase1-group1-types-utils-2026-11-28`  
**Scope:** Lightweight TypeScript domain types (`src/types/`) and `.js` → `.ts` conversion of `formatTimer`, `getUserToken`, `generateInitialPlan`, and `generateNextWeekPlan` in `src/utils/`.  
**Data-shape impact:** **Zero** — all types model existing Firestore (`users/{uid}`, `users/{uid}/workouts/{id}`), `localStorage` (`fitgen:active:v1`), and API (`/api/generatePlan`, `/api/generateWeek`) runtime payloads 1:1.

---

## 1. Location Decision: `src/types/` (Not `shared/types/`)

**Decision:** Place all domain type modules in **`src/types/`**.

### Rationale

| Check / Tooling | `src/types/` | Top-level `shared/types/` |
|---|---|---|
| `tsconfig.json` (`"include": ["src", "api", "tests"]`) | Automatically typechecked by `npm run typecheck` (`tsc --noEmit`) with **zero** config edits. | Excluded unless `tsconfig.json` is modified. |
| `eslint.config.js` + `npx eslint src api tests` (canonical gate in `AGENTS.md`, `coding-standards.md`, `testing.md`, and `mcp/devToolsMcpServer.js:418`) | Automatically linted under the `**/*.{ts,tsx}` ESLint block with **zero** gate/tooling edits. | **Silently skipped** by `npx eslint src api tests` and MCP `run_lint` unless `AGENTS.md`, docs, and `mcp/devToolsMcpServer.js` are all changed. |
| `vitest.config.js` (`test.include`) | Automatically matches `src/types/*.test.ts`. | Excluded unless `vitest.config.js` is modified. |
| Vite (`vite.config.js`) & Capacitor | Standard relative imports (`../types`) with no path aliases (path aliases are disallowed by `coding-standards.md`). | Longer cross-root relative imports (`../../shared/types`). |
| Phase 5 `api/` reuse & Vercel Edge bundling | `src/types/*` contains **type-only** definitions with **zero runtime imports** (no React, DOM, or Firebase SDK imports). In Phase 5, `api/*.ts` files can use `import type { ... } from "../src/types"` (or `../src/types/api`). TypeScript erases `import type` completely, so Vercel Edge functions emit zero runtime dependencies on `src/`. | Same compile-time erasure, but adds a new top-level root with no runtime benefit for Group 1. |
| Phase 1 Group 2 (shared runtime helpers) | Does not block Group 2 — Group 2 will decide runtime helper placement (e.g., `src/utils/` vs `shared/`) after verifying Vercel Edge relative-import bundling. | Premature for type-only files. |
| Existing repo convention | Matches `.memory/knowledge/coding-standards.md:49` ("until dedicated type definitions land in `src/types/`"). | Introduces an undocumented root directory. |

---

## 2. Exact File Manifest

### Files to Create (`implementer` — Stage 4)
1. `src/types/profile.ts`
2. `src/types/plan.ts`
3. `src/types/workout.ts`
4. `src/types/api.ts`
5. `src/types/app.ts`
6. `src/types/index.ts`

### Files to Convert `.js` → `.ts` (`implementer` — Stage 4)
Each old `.js` file **MUST be deleted** when its `.ts` replacement is created so duplicate `.js`/`.ts` files never coexist:
1. `src/utils/formatTimer.js` → `src/utils/formatTimer.ts` (delete `src/utils/formatTimer.js`)
2. `src/utils/getUserToken.js` → `src/utils/getUserToken.ts` (delete `src/utils/getUserToken.js`)
3. `src/utils/generateInitialPlan.js` → `src/utils/generateInitialPlan.ts` (delete `src/utils/generateInitialPlan.js`)
4. `src/utils/generateNextWeekPlan.js` → `src/utils/generateNextWeekPlan.ts` (delete `src/utils/generateNextWeekPlan.js`)

### Existing Import & Path Audit (Breaking `.js` Extension Check)
- **Product code callers (all extensionless — zero edits required):**
  - `src/features/workout/ActiveWorkout.jsx`: `import formatTimer from "../../utils/formatTimer";`
  - `src/features/workout/RestTimer.jsx`: `import formatTimer from "../../utils/formatTimer";`
  - `src/features/onboarding/ProfileSetupForm.jsx`: `import generateInitialPlan from "../../utils/generateInitialPlan";`
  - `src/hooks/useWorkout.js`: `import generateNextWeekPlan from "../utils/generateNextWeekPlan";`
  - Internal util imports: `import getUserToken from "./getUserToken";` (in `generateInitialPlan.ts` and `generateNextWeekPlan.ts`).
- **Existing test callers:**
  - `src/features/onboarding/ProfileSetupForm.test.jsx`: `vi.mock("../../utils/generateInitialPlan", ...)` (extensionless — no edit needed).
  - `src/hooks/useWorkout.test.jsx`: `vi.mock("../utils/generateNextWeekPlan", ...)` (extensionless — no edit needed).
  - **`src/utils/generateInitialPlan.test.js` line 97 (EXPLICIT `.js` PATH — MUST UPDATE):**
    `readFileSync(new URL("./generateInitialPlan.js", import.meta.url), "utf8")` → must read `"./generateInitialPlan.ts"`.
  - **`src/utils/generateNextWeekPlan.test.js` line 160 (EXPLICIT `.js` PATH — MUST UPDATE):**
    `readFileSync(new URL("./generateNextWeekPlan.js", import.meta.url), "utf8")` → must read `"./generateNextWeekPlan.ts"`.

### Test Files to Create / Update (`tester` — Stage 3)
1. **Create** `src/types/types.test.ts`
2. **Create** `src/utils/formatTimer.test.ts`
3. **Create** `src/utils/getUserToken.test.ts`
4. **Update** `src/utils/generateInitialPlan.test.js` (update `readFileSync` path to `./generateInitialPlan.ts` and assert `.ts` exists / `.js` removed)
5. **Update** `src/utils/generateNextWeekPlan.test.js` (update `readFileSync` path to `./generateNextWeekPlan.ts` and assert `.ts` exists / `.js` removed)

---

## 3. Exact Type & Interface Definitions

All files in `src/types/` MUST use plain `interface` and `type` definitions only, contain **zero** runtime code, and import **zero** browser/React/Firebase modules. Use `import type` / `export type` everywhere (`tsconfig.json` has `"isolatedModules": true`).

### 3.1 `src/types/profile.ts`

Verified against `ProfileSetupForm.jsx`, `onboardingSteps.js`, `ProfileScreen.jsx`, `generateInitialPlan.js`, `generateNextWeekPlan.js`, `api/_requestValidation.js`, and `api/_prompts.js`.

> **Canonical field-name note:** The persisted experience field is **`level`** (never `experience`), and the session duration field is **`duration`** (never legacy `sessionDuration`). `exclusions` and `priorities` are strings in new profiles (`""`, `"None"`, or free text), but legacy Firestore records may contain `string[]` or `null`, which `normalizeProfileText` handles.

```ts
export type Weekday =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export type FitnessGoal = "build muscle" | "lose weight" | "gain strength";

export type ExperienceLevel = "beginner" | "intermediate" | "advanced";

export type EquipmentOption =
  | "full gym"
  | "home gym (basic equipment)"
  | "bodyweight";

export type ProfileTextInput = string | string[] | null | undefined;

export interface UserProfile {
  goal: string;
  level: string;
  selectedDays: string[];
  equipment: string;
  duration?: number;
  weeks?: number;
  exclusions?: ProfileTextInput;
  priorities?: ProfileTextInput;
}

export interface ProfileFormData {
  goal: string;
  level: string;
  selectedDays: Weekday[];
  equipment: string;
  duration: number;
  weeks: number;
  exclusions: string;
  priorities: string;
}

export interface InitialPlanInput {
  goal: string;
  level: string;
  selectedDays: string[];
  equipment: string;
  duration: number;
  weeks: number;
  exclusions?: ProfileTextInput;
  priorities?: ProfileTextInput;
}
```

### 3.2 `src/types/plan.ts`

Verified against `api/_validatePlan.js`, `PlanDashboard.jsx`, `Schedule.jsx`, `DayDetailModal.jsx`, `WorkoutCard.jsx`, `ActiveWorkout.jsx`, and `useWorkout.js`.

> **Legacy compatibility notes:**
> - `Exercise.sets` is a positive integer in server-validated plans (`validatePlan`), but client defensive parsers (`parseSetsCount`) accept legacy string values (e.g. `"3-4"`, `"AMRAP"`), so `sets: number | string`.
> - `Exercise.restSeconds`, `Exercise.notes`, `Exercise.alternatives`, `PlanDay.dayNumber`, `PlanWeek.description`, `PlanWeek.coachNotes`, and `WorkoutPlan.description` are emitted by `validatePlan`, but may be omitted in legacy Firestore plans or minimal fixtures, so they are optional (`?`).
> - `/api/generateWeek` returns a single-week plan envelope (`NextWeekPlanResult`) without `totalWeeks` and with optional `programName`/`description` (bare-week AI outputs omit both).

```ts
export interface Exercise {
  name: string;
  sets: number | string;
  reps: string;
  rest: string;
  restSeconds?: number;
  notes?: string;
  alternatives?: string[];
}

export interface PlanDay {
  dayNumber?: number;
  dayName: string;
  focus: string;
  exercises: Exercise[];
}

export interface PlanWeek {
  weekNumber: number;
  description?: string;
  coachNotes?: string;
  schedule: PlanDay[];
}

export interface WorkoutPlan {
  programName: string;
  description?: string;
  totalWeeks: number;
  weeks: PlanWeek[];
}

export interface NextWeekPlanResult {
  programName?: string;
  description?: string;
  weeks: PlanWeek[];
}
```

### 3.3 `src/types/workout.ts`

Verified against `ActiveWorkout.jsx`, `WorkoutCard.jsx`, `useWorkout.js`, `activeWorkoutStore.js` (`fitgen:active:v1`), `firestoreServices.js` (`users/{uid}/workouts/{id}`), and `LogsScreen.jsx`.

```ts
import type { PlanDay } from "./plan";

export interface SetLog {
  weight: string;
  reps: string;
  completed: boolean;
}

export interface ExerciseLog {
  name: string;
  sets: SetLog[];
}

export interface ActiveWorkoutSession extends PlanDay {
  weekNumber: number;
  logs?: ExerciseLog[];
  elapsed?: number;
}

export interface ActiveWorkoutDraft {
  weekNumber: number;
  dayNumber: number | null;
  dayName: string;
  focus: string;
  workout: ActiveWorkoutSession | null;
  logs: ExerciseLog[] | null;
  elapsed: number;
}

export interface WorkoutLogPayload {
  weekNumber: number;
  dayNumber: number | null;
  dayName: string;
  focus: string;
  logs: ExerciseLog[];
  duration: number;
  completedAt: string;
}

export interface WorkoutLogEntry extends WorkoutLogPayload {
  id: string;
}
```

### 3.4 `src/types/api.ts`

Verified against `api/generatePlan.js`, `api/generateWeek.js`, `api/_requestValidation.js`, `api/_rateLimit.js`, `api/_aiClient.js`, `api/_utils.js`, `src/services/api/callModel.js`, `src/utils/generateInitialPlan.js`, and `src/utils/generateNextWeekPlan.js`.

```ts
import type { NextWeekPlanResult, WorkoutPlan } from "./plan";
import type { WorkoutLogEntry } from "./workout";

export interface GeneratePlanRequest {
  goal: string;
  level: string;
  selectedDays: string[];
  equipment: string;
  duration: number;
  weeks: number;
  exclusions: string;
  priorities: string;
}

export interface GeneratePlanResponse {
  plan: WorkoutPlan;
}

export interface GenerateWeekProfilePayload {
  goal: string;
  level: string;
  equipment: string;
  selectedDays: string[];
  duration?: number;
  exclusions: string;
  priorities: string;
}

export interface GenerateWeekExerciseSummary {
  name: string;
}

export interface GenerateWeekDaySummary {
  dayNumber?: number;
  dayName: string;
  focus: string;
  exercises: GenerateWeekExerciseSummary[];
}

export interface GenerateWeekLastWeekSummary {
  weekNumber: number;
  schedule: GenerateWeekDaySummary[];
}

export interface GenerateWeekRequest {
  profile: GenerateWeekProfilePayload;
  programName: string;
  lastWeek: GenerateWeekLastWeekSummary;
  recentWorkouts: WorkoutLogEntry[];
  feedback: string;
}

export interface GenerateWeekResponse {
  plan: NextWeekPlanResult;
}

export type ApiErrorCode =
  | "INVALID_REQUEST"
  | "INVALID_TOKEN"
  | "ANONYMOUS_NOT_ALLOWED"
  | "USER_DISABLED"
  | "MISSING_TOKEN"
  | "INVALID_AI_OUTPUT"
  | "PLAN_VALIDATION_FAILED"
  | "INVALID_RESPONSE"
  | "RATE_LIMIT_EXCEEDED"
  | "RATE_LIMIT_UNAVAILABLE"
  | "CONFIG_ERROR"
  | "UPSTREAM_ERROR"
  | "UPSTREAM_INVALID_RESPONSE"
  | "UPSTREAM_TIMEOUT"
  | "TIMEOUT"
  | "NETWORK_ERROR";

export interface ApiErrorResponse {
  error: string;
  code?: ApiErrorCode | string;
  details?: string[];
  retryAfterSeconds?: number;
  limit?: number;
  windowSeconds?: number;
}

export interface ApiRequestOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
  baseUrl?: string;
}
```

### 3.5 `src/types/app.ts`

Verified against `src/views.js`, `src/hooks/useUserData.js`, `src/context/ToastContext.js`, `src/components/ui/ToastProvider.jsx`, `src/components/ui/Toast.jsx`, `src/components/ui/Modal.jsx`, `src/components/screens/ProfileScreen.jsx`, and `src/features/workout/ActiveWorkout.jsx`.

```ts
export type AppView = "welcome" | "plan" | "logs" | "profile" | "active";

export type SyncStatus = "loading" | "ready" | "error";

export type ToastVariant = "info" | "success" | "error";

export interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
  duration: number | null;
}

export interface ToastOptions {
  message: string;
  variant?: ToastVariant;
  duration?: number | null;
}

export type ShowToastInput = string | ToastOptions;

export interface ToastContextValue {
  showToast: (input: ShowToastInput) => string | null;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

export interface ModalBaseProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
}

export type ProfileModalType = "reset" | "report" | "delete-account";

export type WorkoutConfirmModalType = "exit" | "finish";
```

### 3.6 `src/types/index.ts`

Explicit `export type` barrel re-exporting every type defined above:

```ts
export type {
  Weekday,
  FitnessGoal,
  ExperienceLevel,
  EquipmentOption,
  ProfileTextInput,
  UserProfile,
  ProfileFormData,
  InitialPlanInput,
} from "./profile";

export type {
  Exercise,
  PlanDay,
  PlanWeek,
  WorkoutPlan,
  NextWeekPlanResult,
} from "./plan";

export type {
  SetLog,
  ExerciseLog,
  ActiveWorkoutSession,
  ActiveWorkoutDraft,
  WorkoutLogPayload,
  WorkoutLogEntry,
} from "./workout";

export type {
  GeneratePlanRequest,
  GeneratePlanResponse,
  GenerateWeekProfilePayload,
  GenerateWeekExerciseSummary,
  GenerateWeekDaySummary,
  GenerateWeekLastWeekSummary,
  GenerateWeekRequest,
  GenerateWeekResponse,
  ApiErrorCode,
  ApiErrorResponse,
  ApiRequestOptions,
} from "./api";

export type {
  AppView,
  SyncStatus,
  ToastVariant,
  ToastItem,
  ToastOptions,
  ShowToastInput,
  ToastContextValue,
  ModalBaseProps,
  ProfileModalType,
  WorkoutConfirmModalType,
} from "./app";
```

---

## 4. Exact Utility Signatures & Behavior Contracts (`src/utils/`)

All 4 utilities MUST preserve **100% existing runtime behavior** (exact exports, error messages, defensive guards, payload keys, and edge cases) with zero `any` annotations.

### 4.1 `src/utils/formatTimer.ts`
- **Signature:**
  ```ts
  const formatTimer = (time: number): string => {
    return `${Math.floor(time / 60)}:${String(time % 60).padStart(2, "0")}`;
  };

  export default formatTimer;
  ```
- **Contract:**
  - Formats non-negative elapsed/remaining seconds as `"M:SS"` (e.g., `0 → "0:00"`, `5 → "0:05"`, `60 → "1:00"`, `90 → "1:30"`, `3661 → "61:01"`).
  - Default export only.

### 4.2 `src/utils/getUserToken.ts`
- **Signature:**
  ```ts
  import { auth } from "../services/firebase/firebaseHelper";

  export default async function getUserToken(): Promise<string> {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error(
        "You are not authorized. You must have an account to perform this task."
      );
    }

    return await currentUser.getIdToken();
  }
  ```
- **Contract:**
  - Reads `auth.currentUser`.
  - When `auth.currentUser` is falsy (`null`/`undefined`), rejects with exact `Error`: `"You are not authorized. You must have an account to perform this task."`.
  - When present, awaits and returns `currentUser.getIdToken()`, propagating any rejection from Firebase.
  - Default export only.

### 4.3 `src/utils/generateInitialPlan.ts`
- **Signature:**
  ```ts
  import { requestInitialPlan } from "../services/api/callModel";
  import type { GeneratePlanRequest, InitialPlanInput, WorkoutPlan } from "../types";
  import getUserToken from "./getUserToken";
  import normalizeProfileText from "./normalizeProfileText";

  const generateInitialPlan = async (
    formData: InitialPlanInput
  ): Promise<WorkoutPlan> => {
    const payload: GeneratePlanRequest = {
      goal: formData?.goal,
      level: formData?.level,
      selectedDays: formData?.selectedDays,
      equipment: formData?.equipment,
      duration: formData?.duration,
      weeks: formData?.weeks,
      exclusions: normalizeProfileText(formData?.exclusions),
      priorities: normalizeProfileText(formData?.priorities),
    };

    const token = await getUserToken();
    return requestInitialPlan(payload, token);
  };

  export default generateInitialPlan;
  ```
- **Contract:**
  - Builds the exact 8-key structured `GeneratePlanRequest` payload with `exclusions` and `priorities` normalized via `normalizeProfileText`.
  - Contains **zero** AI prompt text (prompts live server-side in `api/_prompts.js`).
  - Fetches Firebase ID token via `getUserToken()`, then calls `requestInitialPlan(payload, token)` and returns the resulting `WorkoutPlan`.
  - Propagates rejections from `getUserToken()` (without calling `requestInitialPlan`) and from `requestInitialPlan()`.
  - Default export only.

### 4.4 `src/utils/generateNextWeekPlan.ts`
- **Signature:**
  ```ts
  import { requestNextWeekPlan } from "../services/api/callModel";
  import type {
    GenerateWeekRequest,
    NextWeekPlanResult,
    UserProfile,
    WorkoutLogEntry,
    WorkoutPlan,
  } from "../types";
  import getUserToken from "./getUserToken";
  import normalizeProfileText from "./normalizeProfileText";

  const generateNextWeekPlan = async (
    profile: UserProfile | null | undefined,
    plan: WorkoutPlan | null | undefined,
    history?: WorkoutLogEntry[] | null,
    feedback?: string | null
  ): Promise<NextWeekPlanResult> => {
    if (!Array.isArray(plan?.weeks) || plan.weeks.length === 0) {
      throw new Error("Cannot generate next week without an existing plan");
    }

    const lastWeek = plan.weeks[plan.weeks.length - 1];

    const payload: GenerateWeekRequest = {
      profile: {
        goal: profile?.goal,
        level: profile?.level,
        equipment: profile?.equipment,
        selectedDays: profile?.selectedDays,
        ...(profile?.duration !== undefined
          ? { duration: profile.duration }
          : {}),
        exclusions: normalizeProfileText(profile?.exclusions),
        priorities: normalizeProfileText(profile?.priorities),
      },
      programName: typeof plan?.programName === "string" ? plan.programName : "",
      lastWeek: {
        weekNumber: lastWeek?.weekNumber,
        schedule: Array.isArray(lastWeek?.schedule)
          ? lastWeek.schedule.map((day) => ({
              ...(day?.dayNumber !== undefined
                ? { dayNumber: day.dayNumber }
                : {}),
              dayName: day?.dayName,
              focus: day?.focus,
              exercises: Array.isArray(day?.exercises)
                ? day.exercises.map((ex) => ({ name: ex?.name }))
                : [],
            }))
          : [],
      },
      recentWorkouts: Array.isArray(history) ? history.slice(-10) : [],
      feedback: typeof feedback === "string" ? feedback : "",
    };

    const token = await getUserToken();
    const result = (await requestNextWeekPlan(
      payload,
      token
    )) as NextWeekPlanResult | null | undefined;

    if (result && Array.isArray(result.weeks) && result.weeks.length > 0) {
      return result;
    }

    throw new Error("Failed to generate valid plan data");
  };

  export default generateNextWeekPlan;
  ```
- **Contract:**
  - Rejects **before** calling `getUserToken()` or `requestNextWeekPlan()` with exact error `"Cannot generate next week without an existing plan"` when `plan` is missing/invalid or `plan.weeks` is not a non-empty array.
  - Builds lean `GenerateWeekRequest`:
    - Omits `profile.duration` key entirely when `profile?.duration === undefined` (never forwards legacy `sessionDuration`).
    - Normalizes `exclusions` and `priorities` via `normalizeProfileText`.
    - Defaults non-string `programName` and `feedback` to `""`.
    - Projects `lastWeek.schedule` to `{ dayNumber? (omitted if undefined), dayName, focus, exercises: [{ name }] }`.
    - Slices `recentWorkouts` to at most the last 10 entries (`[]` when `history` is not an array).
  - Contains **zero** AI prompt text.
  - Validates response has non-empty `result.weeks` array; otherwise throws exact error `"Failed to generate valid plan data"`.
  - Default export only.

---

## 5. Acceptance Criteria & Test Plan

### Acceptance Criteria
- **AC-1 (`src/types/` modules & barrel):** `src/types/profile.ts`, `plan.ts`, `workout.ts`, `api.ts`, `app.ts`, and `index.ts` exist, export all specified interfaces/types with zero runtime side effects and zero React/DOM/Firebase imports, and match existing Firestore, `localStorage`, API, `VIEWS`, and `TOAST_VARIANTS` runtime shapes 1:1.
- **AC-2 (`formatTimer.ts`):** `src/utils/formatTimer.ts` replaces `src/utils/formatTimer.js` (old `.js` deleted), types `(time: number) => string`, and preserves `"M:SS"` formatting across zero, sub-minute, exact-minute, and multi-minute inputs.
- **AC-3 (`getUserToken.ts`):** `src/utils/getUserToken.ts` replaces `src/utils/getUserToken.js` (old `.js` deleted), types `() => Promise<string>`, returns `currentUser.getIdToken()`, rejects with the exact unauthorized message when `auth.currentUser` is null, and propagates `getIdToken()` errors.
- **AC-4 (`generateInitialPlan.ts`):** `src/utils/generateInitialPlan.ts` replaces `src/utils/generateInitialPlan.js` (old `.js` deleted), types `(formData: InitialPlanInput) => Promise<WorkoutPlan>`, delegates normalized payload + token to `requestInitialPlan`, preserves error propagation, and contains zero prompt text.
- **AC-5 (`generateNextWeekPlan.ts`):** `src/utils/generateNextWeekPlan.ts` replaces `src/utils/generateNextWeekPlan.js` (old `.js` deleted), types `(profile, plan, history?, feedback?) => Promise<NextWeekPlanResult>`, preserves all guards (`"Cannot generate next week without an existing plan"`, `"Failed to generate valid plan data"`), omits undefined `duration`, slices last 10 workouts, and contains zero prompt text.
- **AC-6 (Quality gates):** `npm run typecheck`, `npx eslint src api tests`, `npm test`, and `npm run build` all exit 0 with zero warnings/errors.

### Stage 3 Test Plan (`tester` — lean, Vitest-verifiable RED → GREEN)

Keep every test file compact (<150 LOC), free of `any`, and ensure every typed fixture variable is asserted so ESLint `@typescript-eslint/no-unused-vars` stays clean:

1. **`src/types/types.test.ts`** (Node environment, ~80–120 LOC):
   - **RED in Stage 3 / GREEN in Stage 4:**
     - `it.each(["profile.ts", "plan.ts", "workout.ts", "api.ts", "app.ts", "index.ts"])` asserts `existsSync(new URL("./" + file, import.meta.url))` is `true`, and `await import("./index")` resolves cleanly.
     - Asserts runtime constants conform to domain union types (`Object.values(VIEWS)` typed against `AppView[]`, `Object.values(TOAST_VARIANTS)` typed against `ToastVariant[]`).
     - Uses `import type` from `"./index"` with `satisfies` / typed fixture checks for `UserProfile`, `ProfileFormData`, `InitialPlanInput`, `WorkoutPlan`, `NextWeekPlanResult`, `ActiveWorkoutDraft`, `WorkoutLogPayload`, `WorkoutLogEntry`, `GeneratePlanRequest`, `GeneratePlanResponse`, `GenerateWeekRequest`, `GenerateWeekResponse`, `ApiErrorResponse`, `ToastItem`, `ToastOptions`, `SyncStatus`, `ProfileModalType`, `WorkoutConfirmModalType` (verifying `tsc --noEmit` enforces 1:1 structural match with runtime shapes including `normalizeWorkoutEntry` output).
2. **`src/utils/formatTimer.test.ts`** (Node environment, ~35 LOC):
   - **RED in Stage 3 / GREEN in Stage 4:** asserts `formatTimer.ts` exists and `formatTimer.js` does not exist.
   - `it.each` behavioral table: `[0, "0:00"]`, `[5, "0:05"]`, `[59, "0:59"]`, `[60, "1:00"]`, `[90, "1:30"]`, `[605, "10:05"]`, `[3661, "61:01"]`.
3. **`src/utils/getUserToken.test.ts`** (Node environment, ~55 LOC):
   - **RED in Stage 3 / GREEN in Stage 4:** asserts `getUserToken.ts` exists and `getUserToken.js` does not exist.
   - Mocks `../services/firebase/firebaseHelper` (`auth: { currentUser: null }`).
   - Tests: returns token when `currentUser` exists; throws `"You are not authorized. You must have an account to perform this task."` when `currentUser` is `null`; propagates rejection from `getIdToken()`.
4. **`src/utils/generateInitialPlan.test.js`** (update existing test):
   - **RED in Stage 3 / GREEN in Stage 4:** assert `existsSync` for `./generateInitialPlan.ts` is `true` and `./generateInitialPlan.js` is `false`, and update line 97 `readFileSync` to read `"./generateInitialPlan.ts"`.
   - Preserve all existing behavioral tests unchanged.
5. **`src/utils/generateNextWeekPlan.test.js`** (update existing test):
   - **RED in Stage 3 / GREEN in Stage 4:** assert `existsSync` for `./generateNextWeekPlan.ts` is `true` and `./generateNextWeekPlan.js` is `false`, and update line 160 `readFileSync` to read `"./generateNextWeekPlan.ts"`.
   - Preserve all existing behavioral tests unchanged.

---

## 6. Non-Goals / Out of Scope

- **Do NOT touch** `src/utils/parseRestSeconds.js`, `src/utils/parseSetsCount.js`, or `src/utils/normalizeProfileText.js` (reserved for Phase 1 Group 2 client/server deduplication with `api/`).
- **Do NOT touch** `api/*` files, `tsconfig.json`, `eslint.config.js`, `vitest.config.js`, `vite.config.js`, or `package.json`.
- **Zero data-shape changes** to Firestore documents, `localStorage` entries, or API request/response payloads.
- **No UI, hook, service, or CSS changes** (those belong to Phases 2–4).
