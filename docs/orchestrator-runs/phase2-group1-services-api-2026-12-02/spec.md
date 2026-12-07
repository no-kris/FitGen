# Spec: Phase 2, Group 1 — Leaf Services & API Client (`phase2-group1-services-api-2026-12-02`)

## 1. Summary & Scope

Convert three leaf service modules to lightweight TypeScript (`.ts`), **remove the unused EmailJS welcome-email service (`emailService.js`) and `@emailjs/browser` dependency**, and modularize `src/services/api/callModel.js` (273 LOC) into two focused TypeScript modules (`httpRetry.ts` + `callModel.ts`) with **zero changes to persisted Firestore / `localStorage` data shapes or HTTP API contracts**.

### In Scope
1. Convert leaf service modules `.js` → `.ts` using existing Phase 1 domain types (`src/types/`):
   - `src/services/storage/activeWorkoutStore.js` → `src/services/storage/activeWorkoutStore.ts`
   - `src/services/firebase/authServices.js` → `src/services/firebase/authServices.ts`
   - `src/services/firebase/firebaseHelper.js` → `src/services/firebase/firebaseHelper.ts`
2. Remove the EmailJS welcome-email feature completely:
   - Delete `src/services/api/emailService.js` (do **not** create `emailService.ts`).
   - Remove the `sendWelcomeMessage` import/call from `src/hooks/useAuth.js` and update the signup success toast message from `"Account successfully created! Welcome email sent."` to `"Account successfully created!"`.
   - Remove `@emailjs/browser` from `package.json` and `package-lock.json`.
   - Remove obsolete `emailService` mocks/assertions from `src/hooks/useAuth.test.js`, `src/features/auth/AuthModal.test.jsx`, and `src/components/screens/ProfileScreen.test.jsx`.
   - **Verified untouched:** "Report Issue" ("File REPORT" modal in `src/components/screens/ProfileScreen.jsx:89-96`) uses `window.location.href = \`mailto:${import.meta.env.VITE_DEV_EMAIL}?subject=...&body=...\`` to open the user's default email client. It has zero dependency on `emailService`, `@emailjs/browser`, or `VITE_EMAILJS_*` and remains completely untouched.
3. Modularize and convert `src/services/api/callModel.js` → `.ts`:
   - Extract retry/backoff, `ApiError`, `Retry-After` parsing, error-response parsing, and error normalization into `src/services/api/httpRetry.ts`.
   - Keep `src/services/api/callModel.ts` as the single model-traffic entrypoint (`resolveEndpointUrl`, `requestAiEndpoint`, `requestInitialPlan`, `requestNextWeekPlan`, default export) and re-export `ApiError`, `parseRetryAfterSeconds`, `isRetryableStatus`, and `isRetryableResponse` from `./httpRetry` so all existing callers and tests stay 100% compatible.
4. Update test files that hardcode `./callModel.js` via `readFileSync`/`existsSync` and add focused unit tests for `httpRetry.ts`, `emailService` removal, and `.js` → `.ts` migration verification.

### Explicitly Out of Scope
- `src/components/screens/ProfileScreen.jsx` ("Report Issue" `mailto:` flow remains untouched)
- `src/services/firebase/firestoreServices.js` (Phase 2, Group 2)
- `src/context/*` and `src/hooks/useUserData.js` (Phase 2, Groups 3–4)
- Converting `src/hooks/useAuth.js` to `.ts` (Phase 4 — only surgical removal of the `emailService` call site and toast wording update in this run)
- `src/utils/generateInitialPlan.ts` and `src/utils/generateNextWeekPlan.ts` (already converted in Phase 1; verified compatible with zero edits required)
- `src/types/*` (already covers all required domain and API contracts; zero edits required)
- `src/shared/*` and `api/*` backend handlers (Phase 5)
- UI screens and CSS
- Persisted Firestore (`users/{uid}`, `users/{uid}/workouts/{id}`) and `localStorage` (`fitgen:active:v1`, `fitgen-active`) shapes
- Out-of-band doc updates (`AGENTS.md`, `.memory/knowledge/coding-standards.md`, `.memory/knowledge/testing.md`, `MODULARIZATION_TS_PLAN.md`) and local untracked `.env` cleanup — documented in Section 4 for human follow-up

---

## 2. File Change Inventory

### Files to Create (`implementer` — Stage 4)
| Path | Responsibility | Target Size |
|---|---|---|
| `src/services/storage/activeWorkoutStore.ts` | Typed `localStorage` active-workout draft store (`STORAGE_KEYS`, `activeWorkoutStore`) | ~135 LOC |
| `src/services/firebase/firebaseHelper.ts` | Typed Firebase app, auth (Capacitor-safe persistence), and persistent Firestore initialization | ~40 LOC |
| `src/services/firebase/authServices.ts` | Typed Firebase email/password auth service (`authService`) | ~85 LOC |
| `src/services/api/httpRetry.ts` | `ApiError`, `Retry-After` parsing, retryable status/response checks, error-response parsing, error normalization, and timeout/exponential-backoff retry loop | ~155 LOC |
| `src/services/api/callModel.ts` | Endpoint URL resolution, Bearer token guard, plan envelope validation, typed AI endpoint calls (`requestAiEndpoint`, `requestInitialPlan`, `requestNextWeekPlan`), and compatibility re-exports | ~125 LOC |

### Files to Remove (`implementer` — Stage 4)
- `src/services/api/emailService.js` *(removed permanently — no `.ts` replacement)*
- `src/services/storage/activeWorkoutStore.js`
- `src/services/firebase/authServices.js`
- `src/services/firebase/firebaseHelper.js`
- `src/services/api/callModel.js`

### Files to Modify (`implementer` — Stage 4)
| Path | Exact Change |
|---|---|
| `src/hooks/useAuth.js` | Remove line 3 (`import sendWelcomeMessage from "../services/api/emailService";`), remove line 35 (`sendWelcomeMessage(userData.email);`), and update line 37 signup toast message from `"Account successfully created! Welcome email sent."` to `"Account successfully created!"`. |
| `package.json` | Remove `"@emailjs/browser": "^4.4.1",` from `dependencies` (line 22). |
| `package-lock.json` | Remove `@emailjs/browser` entries (`packages[""].dependencies["@emailjs/browser"]` and `packages["node_modules/@emailjs/browser"]`). `@emailjs/browser` has **zero transitive dependencies**. Prefer `npm uninstall --offline --no-audit --no-fund @emailjs/browser` if `implementer` is permitted to run `npm uninstall`; otherwise edit `package.json` and `package-lock.json` directly (never manually edit `node_modules/`). |

### Full Codebase Audit of `emailService` / `sendWelcomeMessage` / `@emailjs/browser` / `VITE_EMAILJS_*`
- **Production code (`src/`):**
  - `src/services/api/emailService.js` — sole consumer of `@emailjs/browser`, `VITE_EMAILJS_SERVICE_ID`, `VITE_EMAILJS_TEMPLATE_ID`, `VITE_EMAILJS_PUBLIC_KEY` → **deleted**.
  - `src/hooks/useAuth.js` (lines 3, 35, 37) — sole caller of `sendWelcomeMessage` → **removed & toast wording updated**.
  - `src/components/screens/ProfileScreen.jsx` (lines 89–96) — "Report Issue" uses `mailto:${import.meta.env.VITE_DEV_EMAIL}` only → **untouched**.
- **Server / Config (`api/`, `vite.config.js`, `vercel.json`, `capacitor.config.json`, `README.md`):**
  - **Zero** references to `emailService`, `sendWelcomeMessage`, `@emailjs/browser`, or `VITE_EMAILJS_*`. No `.env.example` file exists in the repository.
- **Dependencies (`package.json`, `package-lock.json`):**
  - `"@emailjs/browser": "^4.4.1"` in `dependencies` (zero transitive dependencies) → **removed**.
- **Tests (`src/`, `tests/`):**
  - `src/hooks/useAuth.test.js` (lines 17, 27–29, 398–462) — mocks & asserts `emailService` and `"Welcome email sent."` toast → **updated**.
  - `src/features/auth/AuthModal.test.jsx` (lines 21, 27–29, 160–165) — mocks & asserts `emailService` and `"Welcome email sent."` toast → **updated**.
  - `src/components/screens/ProfileScreen.test.jsx` (lines 25–27) — mocks `emailService` transitively via `useAuth` → **obsolete mock removed**.
  - `src/App.test.jsx` and `tests/api/*` — **zero** references to `emailService` or `@emailjs/browser`.

### Production Import Path Audit (Remaining 4 Converted Services)
Every production caller across `src/` already uses **extensionless** relative imports (resolved automatically to `.ts` by Vite, Vitest, and TypeScript `moduleResolution: "bundler"`):
- `src/App.jsx` (`./services/storage/activeWorkoutStore`)
- `src/hooks/useAuth.js` (`../services/firebase/authServices`, `../services/storage/activeWorkoutStore`)
- `src/hooks/useAuthObserver.js` (`../services/firebase/authServices`)
- `src/hooks/useWorkout.js` (`../services/storage/activeWorkoutStore`)
- `src/features/workout/ActiveWorkout.jsx` (`../../services/storage/activeWorkoutStore`)
- `src/services/firebase/firestoreServices.js` (`./firebaseHelper`)
- `src/utils/getUserToken.ts` (`../services/firebase/firebaseHelper`)
- `src/utils/generateInitialPlan.ts` (`../services/api/callModel`)
- `src/utils/generateNextWeekPlan.ts` (`../services/api/callModel`)

**Zero other production caller files require import edits.**

### Test Files to Create / Update (`tester` — Stage 3)
| Action | Path | Reason |
|---|---|---|
| Create | `src/services/api/httpRetry.test.ts` | Direct unit tests for the new `httpRetry.ts` module (red before Stage 4) |
| Update | `src/hooks/useAuth.test.js` | Remove `emailService` mock/assertions; update `handleSignUp` toast assertion to `"Account successfully created!"` and call order to `["signUp", "showToast", "setShowAuth"]`; add assertion that `emailService.js` & `emailService.ts` do not exist and `@emailjs/browser` is removed from `package.json` |
| Update | `src/features/auth/AuthModal.test.jsx` | Remove `emailService` mock & assertion; update signup toast assertion to `"Account successfully created!"` |
| Update | `src/components/screens/ProfileScreen.test.jsx` | Remove obsolete `vi.mock("../../services/api/emailService", ...)` block (lines 25–27) |
| Update | `src/services/api/callModel.test.js` | Line 34 reads `./callModel.js` via `readFileSync`; update to assert `.ts` exists, `.js` is removed, `httpRetry.ts` exists, and neither contains prompt/extraction logic |
| Update | `src/shared/formatRetryWait.test.js` | Line 167 checks `../services/api/callModel.js` via `existsSync`/`readFileSync`; update to check both `../services/api/callModel.ts` and `../services/api/httpRetry.ts` |
| Update | `src/services/storage/activeWorkoutStore.test.js` | Add 1 `.js` → `.ts` migration existence check |
| Update | `src/services/firebase/authServices.test.js` | Add 1 `.js` → `.ts` migration existence check |
| Update | `src/services/firebase/firebaseHelper.test.js` | Add 1 `.js` → `.ts` migration existence check |

All other test files mocking the converted services (`useAuthObserver.test.jsx`, `App.test.jsx`, `firestoreServices.test.js`, `getUserToken.test.ts`, `types.test.ts`, `generateInitialPlan.test.js`, `generateNextWeekPlan.test.js`) already use extensionless specifiers and require **no changes**.

---

## 3. Exact TypeScript Contracts, Signatures & Exports

All `.ts` files must satisfy `eslint.config.js` (`tseslint.configs.recommended`, including `@typescript-eslint/no-explicit-any` — **no `any`**) and `tsconfig.json` (`tsc --noEmit`). Prefer plain `interface` and `type` definitions; avoid complex utility types or deep generics.

### 3.1 `src/services/storage/activeWorkoutStore.ts`

```ts
import type {
  ActiveWorkoutDraft,
  ActiveWorkoutSession,
  ExerciseLog,
} from "../../types";

export const STORAGE_KEYS = {
  ACTIVE_WORKOUT: "fitgen:active:v1",
  LEGACY_ACTIVE_WORKOUT: "fitgen-active",
} as const;

export interface ActiveWorkoutSaveInput {
  weekNumber?: number;
  dayNumber?: number | null;
  dayName?: string;
  focus?: string;
  workout?: ActiveWorkoutSession | null;
  logs?: ExerciseLog[] | null;
  elapsed?: number;
}

export interface WorkoutDayIdentity {
  weekNumber?: number;
  dayNumber?: number | null;
  dayName?: string;
}

export interface ActiveWorkoutStore {
  save: (payload: ActiveWorkoutSaveInput | null | undefined) => void;
  load: () => ActiveWorkoutDraft | null;
  clear: () => void;
  matchesDay: (
    saved: WorkoutDayIdentity | null | undefined,
    day: WorkoutDayIdentity | null | undefined
  ) => boolean;
}

export const activeWorkoutStore: ActiveWorkoutStore = { ... };
```

Behavioral requirements (1:1 with `activeWorkoutStore.js`):
- `ACTIVE_KEY_PREFIXES = ["fitgen-active", "fitgen:active"] as const`.
- Internal `normalizePayload(parsed: unknown): ActiveWorkoutDraft | null`:
  - Rejects non-objects and arrays.
  - Falls back to `parsed.workout?.{weekNumber, dayNumber, dayName, focus}` when top-level fields are absent.
  - Requires finite numeric `weekNumber` AND either finite numeric `dayNumber` or non-empty string `dayName`; otherwise returns `null`.
  - Normalizes `dayNumber` (`number | null`), `dayName` (`string`), `focus` (`string`), `workout` (`ActiveWorkoutSession | null`), `logs` (`Array.isArray(...) ? logs : null`), `elapsed` (finite number `>= 0`, else `0`).
- `save`: serializes normalized payload to `STORAGE_KEYS.ACTIVE_WORKOUT`, removes `STORAGE_KEYS.LEGACY_ACTIVE_WORKOUT`, catches errors and calls `console.error("Error saving active workout:", error)`.
- `load`: reads `ACTIVE_WORKOUT`, falls back to `LEGACY_ACTIVE_WORKOUT` without mutating storage, parses JSON and normalizes inside `try/catch`, returning `null` on missing/corrupt data.
- `clear`: removes both keys and all keys starting with any prefix in `ACTIVE_KEY_PREFIXES` (snapshot keys into `keysToRemove: string[]` before removing), catches errors and calls `console.error("Error clearing active workout:", error)`.
- `matchesDay`: compares `weekNumber`, then `dayNumber` when both are non-nullish, else falls back to non-empty `dayName` equality.

---

### 3.2 `src/hooks/useAuth.js` (Surgical EmailJS Removal Only)

```js
// Remove: import sendWelcomeMessage from "../services/api/emailService";

  const handleSignUp = async (userData) => {
    try {
      await authService.signUp(userData.email, userData.password);
      showToast?.({
        message: "Account successfully created!",
        variant: TOAST_VARIANTS.SUCCESS,
      });
      setShowAuth?.(false);
    } catch (error) {
      console.error("Signup failed", error);
      throw new Error("Failed to Sign up. Try again.");
    }
  };
```

Behavioral requirements:
- `handleSignUp` awaits `authService.signUp(userData.email, userData.password)`, invokes `showToast?.({ message: "Account successfully created!", variant: TOAST_VARIANTS.SUCCESS })`, and invokes `setShowAuth?.(false)`.
- Zero EmailJS calls; all other methods (`handleLogin`, `handleResetPassword`, `handleDeleteAccount`, `handleLogout`) and returned keys remain 100% unchanged.

---

### 3.3 `src/services/firebase/firebaseHelper.ts`

```ts
import {
  initializeApp,
  type FirebaseApp,
  type FirebaseOptions,
} from "firebase/app";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  type Auth,
} from "firebase/auth";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";

const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const app: FirebaseApp = initializeApp(firebaseConfig);

export const auth: Auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});

export const db: Firestore = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
});
```

Behavioral requirements (1:1 with `firebaseHelper.js`):
- Uses `initializeAuth` with `[indexedDBLocalPersistence, browserLocalPersistence]` for Capacitor mobile performance.
- Uses `initializeFirestore` with `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` (never `getFirestore`).
- Type-only imports (`type FirebaseApp`, `type FirebaseOptions`, `type Auth`, `type Firestore`) are erased at runtime and preserve Vitest module mocks.

---

### 3.4 `src/services/firebase/authServices.ts`

```ts
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  type NextOrObserver,
  type Unsubscribe,
  type User,
} from "firebase/auth";
import { auth } from "./firebaseHelper";

export interface AuthService {
  signUp: (email: string, password: string) => Promise<User>;
  signIn: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  reauthenticate: (password: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  subscribeToAuthChanges: (callback: NextOrObserver<User>) => Unsubscribe;
}

export const authService: AuthService = { ... };
```

Behavioral requirements (1:1 with `authServices.js`):
- Exposes **strictly the 7 methods**: `signUp`, `signIn`, `logout`, `resetPassword`, `reauthenticate`, `deleteAccount`, `subscribeToAuthChanges`.
- `reauthenticate` preserves exact runtime guards and error strings:
  - Missing `auth.currentUser` or `auth.currentUser.email` → `throw new Error("No authenticated email user found.")`
  - Non-string or empty `password` → `throw new Error("Password is required for re-authentication.")`
  - Propagates Firebase Auth errors (including `.code`) unchanged.
- `deleteAccount` preserves exact runtime guard:
  - Missing `auth.currentUser` → `throw new Error("No authenticated user found.")`
  - Propagates Firebase Auth errors (including `.code`) unchanged.

---

### 3.5 `src/services/api/httpRetry.ts` (New Module)

Single responsibility: HTTP error modeling, `Retry-After` header parsing, retry classification, HTTP error-response parsing, caught-error normalization, and timeout + exponential-backoff retry orchestration.

```ts
import { formatRetryWait } from "../../shared/formatRetryWait.js";
import type { ApiErrorCode, ApiErrorResponse } from "../../types";

export interface ApiErrorInit {
  status?: number | null;
  code?: ApiErrorCode | string | null;
  details?: string[] | null;
  retryable?: boolean;
  retryAfterSeconds?: number | null;
}

export interface RetryLoopOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export class ApiError extends Error {
  status: number | null;
  code: ApiErrorCode | string | null;
  details: string[] | null;
  retryable: boolean;
  retryAfterSeconds: number | null;

  constructor(message: string, init: ApiErrorInit = {}) {
    const {
      status = null,
      code = null,
      details = null,
      retryable = false,
      retryAfterSeconds = null,
    } = init;
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryable = retryable;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function parseRetryAfterSeconds(
  headerValue: unknown,
  nowMs: number = Date.now()
): number | null;

export function isRetryableStatus(status: unknown): boolean;

export function isRetryableResponse(
  status: unknown,
  code: string | null = null
): boolean;

export function computeBackoffDelayMs(
  attempt: number,
  baseDelayMs: number
): number;

export function defaultSleep(ms: number): Promise<void>;

export async function parseErrorResponse(
  response: Response
): Promise<ApiError>;

export function normalizeRequestError(
  error: unknown,
  isAborted: boolean = false
): ApiError;

export async function executeWithRetry<T>(
  runAttempt: (signal: AbortSignal, attempt: number) => Promise<T>,
  options: RetryLoopOptions = {}
): Promise<T>;
```

Behavioral requirements (1:1 with `callModel.js`):
- `parseRetryAfterSeconds`: accepts integer delta-seconds (`>= 1`, safe integer) or future HTTP-date (`Math.ceil((timestampMs - nowMs) / 1000) >= 1`); rejects `0`, negatives, decimals (`"12.5"`), past/current dates, empty/whitespace strings, and non-strings by returning `null`.
- `isRetryableStatus`: returns `true` strictly for `status === 422 || (status >= 500 && status < 600)` when `typeof status === "number"`; otherwise `false`.
- `isRetryableResponse`: returns `false` when `code === "RATE_LIMIT_UNAVAILABLE"`, otherwise delegates to `isRetryableStatus(status)`.
- `computeBackoffDelayMs(attempt, baseDelayMs)`: returns `baseDelayMs * Math.pow(2, attempt)`.
- `parseErrorResponse(response)`:
  - Attempts `await response.json()` inside `try/catch`; tolerates non-JSON error bodies (`errData = null`).
  - Uses `Partial<ApiErrorResponse> | null` narrowing (no `any`).
  - `code = errData?.code ?? (response.status === 429 ? "RATE_LIMIT_EXCEEDED" : null)`.
  - `retryAfterSeconds`: positive safe integer `errData.retryAfterSeconds` takes precedence over `parseRetryAfterSeconds(response.headers?.get?.("Retry-After"))`.
  - `message`: non-empty trimmed `errData.error` verbatim; else if `response.status === 429`, `` `Too many requests. Please wait ${formatRetryWait(retryAfterSeconds)} before trying again.` `` (when `retryAfterSeconds !== null`) or `"Too many requests. Please try again shortly."`; else `"Failed to call backend API"`.
  - `details`: `errData?.details ?? null`.
  - `retryable`: `isRetryableResponse(response.status, code)`.
  - Imports `formatRetryWait` from `../../shared/formatRetryWait.js` — **never** defines a local `formatRetryWait`.
- `normalizeRequestError(error, isAborted)`:
  - Returns `error` unchanged if `error instanceof ApiError`.
  - Returns `new ApiError("Request timed out. Please try again.", { status: null, code: "TIMEOUT", retryable: true })` if `error` has `name === "AbortError"` or `isAborted === true`.
  - Otherwise returns `new ApiError(message || "Network error", { status: null, code: "NETWORK_ERROR", retryable: true })`.
- `executeWithRetry(runAttempt, options)`:
  - Defaults: `maxAttempts = 3`, `baseDelayMs = 300`, `timeoutMs = 30000`, `sleep = defaultSleep`.
  - Creates a fresh `AbortController` and timeout timer per attempt; always clears the timer in `finally`.
  - Immediately rethrows non-retryable `ApiError` (`error instanceof ApiError && !error.retryable`) without logging or sleeping.
  - Otherwise normalizes via `normalizeRequestError(error, controller.signal.aborted)`, logs `console.warn(\`Attempt \${attempt + 1} failed:\`, normalizedError.message)`, sleeps `computeBackoffDelayMs(attempt, baseDelayMs)` when `attempt < maxAttempts - 1` and `delayMs > 0`, and rethrows `lastError` after exhausting `maxAttempts`.

---

### 3.6 `src/services/api/callModel.ts`

Single responsibility: Single model-traffic client entrypoint — endpoint URL normalization, Bearer token validation, HTTP `POST` execution via `executeWithRetry`, JSON/plan-envelope validation, and typed endpoint helpers.

```ts
import type {
  ApiRequestOptions,
  GeneratePlanRequest,
  GenerateWeekRequest,
  NextWeekPlanResult,
  WorkoutPlan,
} from "../../types";
import {
  ApiError,
  executeWithRetry,
  isRetryableResponse,
  isRetryableStatus,
  parseErrorResponse,
  parseRetryAfterSeconds,
  type ApiErrorInit,
} from "./httpRetry";

export {
  ApiError,
  isRetryableResponse,
  isRetryableStatus,
  parseRetryAfterSeconds,
};
export type { ApiErrorInit };

export type PlanEnvelope = WorkoutPlan | NextWeekPlanResult;

export function resolveEndpointUrl(
  endpointPath: string,
  configuredBase: string = import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_BACKEND_URL ||
    ""
): string;

export async function requestAiEndpoint<
  TPlan extends PlanEnvelope = PlanEnvelope,
>(
  endpointPath: string,
  payload: unknown,
  token: string,
  options: ApiRequestOptions = {}
): Promise<TPlan>;

export function requestInitialPlan(
  profileData: GeneratePlanRequest,
  token: string,
  options?: ApiRequestOptions
): Promise<WorkoutPlan>;

export function requestNextWeekPlan(
  payload: GenerateWeekRequest,
  token: string,
  options?: ApiRequestOptions
): Promise<NextWeekPlanResult>;

export default requestAiEndpoint;
```

Behavioral requirements (1:1 with `callModel.js`):
- **Endpoint routes & contracts (unchanged):**
  - `requestInitialPlan` → `POST /api/generatePlan` with `GeneratePlanRequest` body and `Authorization: Bearer <trimmedToken>`; unwraps `{ plan }` and returns `WorkoutPlan`.
  - `requestNextWeekPlan` → `POST /api/generateWeek` with `GenerateWeekRequest` body and `Authorization: Bearer <trimmedToken>`; unwraps `{ plan }` and returns `NextWeekPlanResult`.
- `resolveEndpointUrl`: normalizes leading `/` and `/api/` prefix; strips trailing `/api/callModel` (case-insensitive) or `/api` from `configuredBase`.
- Missing/blank/non-string `token`: immediately throws `new ApiError("Missing authorization token", { status: 401, code: "MISSING_TOKEN", retryable: false })` with **0 `fetch` calls**.
- Non-OK response: `throw await parseErrorResponse(response)`.
- Invalid JSON on 200: `throw new ApiError("Invalid JSON response from server", { status: 502, code: "INVALID_RESPONSE", retryable: true })`.
- `data?.error` truthy on 200: `throw new ApiError(String(data.error), { status: 500, code: data?.code ?? null, retryable: true })`.
- Invalid `data?.plan` envelope (not non-array object with non-empty `weeks` array): `throw new ApiError("Invalid plan response from server", { status: 502, code: "INVALID_RESPONSE", retryable: true })`.
- Contains **zero** prompt text, JSON-extraction logic, or local `formatRetryWait` definitions.

---

### 3.7 `src/utils/generateInitialPlan.ts`, `src/utils/generateNextWeekPlan.ts`, and `src/types/api.ts`

- **No edits required.**
  - `src/utils/generateInitialPlan.ts` imports `{ requestInitialPlan } from "../services/api/callModel"` and passes `(payload: GeneratePlanRequest, token: string)` returning `Promise<WorkoutPlan>` — matches the new signature 1:1.
  - `src/utils/generateNextWeekPlan.ts` imports `{ requestNextWeekPlan } from "../services/api/callModel"` and passes `(payload: GenerateWeekRequest, token: string)` — matches the new signature 1:1.
  - `src/types/api.ts` already defines `GeneratePlanRequest`, `GenerateWeekRequest`, `ApiErrorCode`, `ApiErrorResponse`, and `ApiRequestOptions`.

---

## 4. Compatibility, Edge Cases & Governance Notes

1. **Module Resolution (`tsconfig.json`, Vite 7, Vitest 5):**
   - `tsconfig.json` uses `"moduleResolution": "bundler"`, `"allowJs": true`, `"isolatedModules": true`, and `"types": ["vite/client", "node"]`.
   - `import.meta.env.VITE_*` is already typed via `vite/client`; no new `vite-env.d.ts` file is required.
   - `httpRetry.ts` imports `../../shared/formatRetryWait.js` (with `.js` extension because `src/shared/` intentionally remains `.js` until Phase 5 for native Node ESM / `api/` compatibility). `callModel.ts` imports `./httpRetry` (extensionless, matching all other `src/` `.ts` imports).
2. **Error Shape Preservation:**
   - `ApiError` preserves `name === "ApiError"`, `status`, `code`, `details`, `retryable`, and `retryAfterSeconds`, and passes `instanceof ApiError` and `instanceof Error` under ES2022 target.
   - `authService` preserves exact error message strings and passes through Firebase Auth `.code` properties unchanged.
   - `activeWorkoutStore` continues to swallow storage errors inside `try/catch` (returning `null` on `load`, logging via `console.error` on `save`/`clear`), working safely in jsdom, browser private mode, and quota-exceeded scenarios.
3. **"Report Issue" Flow Untouched:**
   - `ProfileScreen.jsx` lines 89–96 use `mailto:${import.meta.env.VITE_DEV_EMAIL}` directly via `window.location.href`. Removing `emailService.js` and `@emailjs/browser` has zero impact on reporting issues.
4. **Dependency & Local `.env` Handling:**
   - `@emailjs/browser` (`^4.4.1`) has zero runtime dependencies in `node_modules/@emailjs/browser/package.json`. Removing it from `package.json` and `package-lock.json` is clean and self-contained.
   - Unused client env vars `VITE_EMAILJS_SERVICE_ID`, `VITE_EMAILJS_TEMPLATE_ID`, and `VITE_EMAILJS_PUBLIC_KEY` are no longer referenced anywhere in the codebase. Subagents never read or modify `.env`; the human may remove those three variables from their local untracked `.env` and Vercel project settings post-run (keep `VITE_DEV_EMAIL` for "Report Issue").
5. **Out-of-Band Doc References (Flagged for Post-Run Human Follow-Up — Do Not Edit During This Run):**
   - `AGENTS.md` line 18: mentions `src/services/api/callModel.js` → update to `callModel.ts`.
   - `.memory/knowledge/coding-standards.md` line 27: lists `EmailJS` in Stack → remove `EmailJS`; line 135: mentions `src/services/api/callModel.js` → update to `callModel.ts`.
   - `.memory/knowledge/testing.md` line 50: mentions `src/services/api/callModel.js` → update to `callModel.ts`.
   - `MODULARIZATION_TS_PLAN.md` line 73: lists `src/services/api/emailService.js` among Phase 2 `.ts` conversions → update to note removal when marking Phase 2 Group 1 done.
   - Per `AGENTS.md` rules, subagents do not edit `AGENTS.md` or `.memory/`. These doc cleanups can be applied post-run in a separate docs commit so Stage 8/10 diff audits stay clean.

---

## 5. Test Plan for Stage 3 (`tester` Red Proof)

Follow `.memory/knowledge/testing.md`: colocate client service tests under `src/services/`, keep files concise (< ~200 LOC each), use `it.each(...)` tables, mock only external boundaries (`fetch`, Firebase SDK), and ensure `npm test` fails red on Stage 3 before `implementer` applies Stage 4 changes.

### 5.1 New Test File: `src/services/api/httpRetry.test.ts` (Node environment)
Direct unit tests importing from `./httpRetry` (fails red before Stage 4):
1. `ApiError`: verifies `instanceof Error` & `instanceof ApiError`, default field values (`status: null`, `code: null`, `details: null`, `retryable: false`, `retryAfterSeconds: null`), and explicit init fields.
2. `parseRetryAfterSeconds`: `it.each` covering delta-seconds (`"120"`, `" 1 "`), HTTP-date (future timestamp + ceiling rounding), and invalid inputs (`"0"`, `"-5"`, `"12.5"`, past date, `""`, `null`, `undefined`, `120`).
3. `isRetryableStatus` & `isRetryableResponse`: `it.each` verifying `422` and `500–599` are retryable, `2xx`/`3xx`/`4xx` (including `429`) are not, and `(503, "RATE_LIMIT_UNAVAILABLE")` fast-fails (`false`) while `(503, "UPSTREAM_ERROR")` is `true`.
4. `computeBackoffDelayMs`: `it.each` verifying `baseDelayMs * 2^attempt` (`(0, 300) -> 300`, `(1, 300) -> 600`, `(2, 300) -> 1200`, `(1, 0) -> 0`).
5. `parseErrorResponse`:
   - Preserves JSON `error`, `code`, `details`, and JSON `retryAfterSeconds` precedence over `Retry-After` header.
   - Synthesizes human-readable wait message via `formatRetryWait` on non-JSON 429 with `Retry-After`, generic 429 message when header is absent, and `"Failed to call backend API"` on non-JSON 500 (`retryable: true`).
6. `normalizeRequestError`: passes through `ApiError`, maps `AbortError` or `isAborted: true` to `TIMEOUT`, and maps `TypeError` / non-object errors to `NETWORK_ERROR`.
7. `executeWithRetry`:
   - Fast-fails non-retryable `ApiError` in 1 attempt with 0 sleep calls and no `console.warn`.
   - Retries retryable `ApiError`, `TypeError`, and per-attempt timeout (`AbortSignal` fires after `timeoutMs`), sleeps `[baseDelayMs, baseDelayMs * 2]`, and resolves on recovery or throws the final `ApiError` after `maxAttempts`.

### 5.2 Targeted Updates to Existing Tests
1. **`src/hooks/useAuth.test.js`**:
   - Remove `emailServiceMock` and `vi.mock("../services/api/emailService", ...)`.
   - Update `handleSignUp` tests: remove welcome-email callOrder/assertions, assert `showToast` receives `{ message: "Account successfully created!", variant: "success" }`, and assert `callOrder` is `["signUp", "showToast", "setShowAuth"]`.
   - Add 1 focused test verifying `emailService.js` and `emailService.ts` do not exist (`existsSync`), `useAuth.js` does not reference `emailService`/`sendWelcomeMessage`, and `package.json` does not include `@emailjs/browser` (fails red before Stage 4).
2. **`src/features/auth/AuthModal.test.jsx`**:
   - Remove `emailServiceMock`, `vi.mock("../../services/api/emailService", ...)`, and `expect(emailServiceMock)...`.
   - Update signup toast assertion from `"Account successfully created! Welcome email sent."` to `"Account successfully created!"`.
3. **`src/components/screens/ProfileScreen.test.jsx`**:
   - Remove obsolete `vi.mock("../../services/api/emailService", ...)` block (lines 25–27).
4. **`src/services/api/callModel.test.js`** (lines 32–38):
   - Assert `existsSync(new URL("./callModel.ts", import.meta.url))` is `true`, `existsSync(new URL("./callModel.js", import.meta.url))` is `false`, and `existsSync(new URL("./httpRetry.ts", import.meta.url))` is `true`.
   - Read `./callModel.ts` and `./httpRetry.ts` (replacing `./callModel.js`) to assert neither contains `extractJsonFromText`, prompt strings, or `OUTPUT FORMAT`.
5. **`src/shared/formatRetryWait.test.js`** (line 167):
   - Replace `["../services/api/callModel.js", [/\bfunction\s+formatRetryWait\b/]]` with entries for both `../services/api/callModel.ts` and `../services/api/httpRetry.ts`.
6. **Migration checks in existing leaf service tests:**
   - `src/services/storage/activeWorkoutStore.test.js`: add 1 `it("migrates module from .js to .ts")` asserting `activeWorkoutStore.ts` exists and `.js` does not.
   - `src/services/firebase/authServices.test.js`: add 1 `it("migrates module from .js to .ts")` asserting `authServices.ts` exists and `.js` does not.
   - `src/services/firebase/firebaseHelper.test.js`: add 1 `it("migrates module from .js to .ts")` asserting `firebaseHelper.ts` exists and `.js` does not.

---

## 6. Acceptance Criteria

1. **AC-1 (Leaf Services Migrated):** `activeWorkoutStore.ts`, `authServices.ts`, and `firebaseHelper.ts` exist, their `.js` counterparts are removed, and all exported names, runtime guards, error messages, and `localStorage` keys (`fitgen:active:v1`, `fitgen-active`) are preserved 1:1.
2. **AC-2 (EmailJS Welcome-Email Feature Removed & Report Issue Preserved):** `src/services/api/emailService.js` is deleted (no `emailService.ts`), `@emailjs/browser` is removed from `package.json` and `package-lock.json`, `useAuth.js` signs up without calling EmailJS and displays `"Account successfully created!"`, and `ProfileScreen.jsx` "Report Issue" (`mailto:${import.meta.env.VITE_DEV_EMAIL}`) remains untouched.
3. **AC-3 (`callModel` Modular Split):** Retry/backoff/error-parsing helpers live in `src/services/api/httpRetry.ts` and typed AI endpoint calls live in `src/services/api/callModel.ts` (each under ~160 LOC); `src/services/api/callModel.js` is removed; `callModel.ts` re-exports `ApiError`, `parseRetryAfterSeconds`, `isRetryableStatus`, and `isRetryableResponse` alongside `resolveEndpointUrl`, `requestAiEndpoint`, `requestInitialPlan`, `requestNextWeekPlan`, and default export `requestAiEndpoint`.
4. **AC-4 (Single Source of Truth & Zero Prompt Leakage):** `httpRetry.ts` imports `formatRetryWait` from `../../shared/formatRetryWait.js` with no duplicated helper; neither `callModel.ts` nor `httpRetry.ts` contains prompt text or JSON-extraction logic.
5. **AC-5 (Zero Data-Shape or API Contract Regressions):** Persisted `localStorage` / Firestore shapes and `/api/generatePlan` + `/api/generateWeek` request/response/error/retry semantics (3 attempts, exponential backoff, retry `422`/`5xx`/network/timeout, fast-fail `4xx` and `503 RATE_LIMIT_UNAVAILABLE`) are unchanged.
6. **AC-6 (Lightweight TS Hygiene):** Zero `any` annotations in new `.ts` files; domain types imported from `src/types/`.
7. **AC-7 (Quality Gates Green):** All four required verification gates exit 0:
   - `npm test`
   - `npx eslint src api tests`
   - `npm run typecheck`
   - `npm run build`
