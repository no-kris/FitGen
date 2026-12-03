# Design Spec: Phase 2, Group 3 — Typed `src/context/` & Canonical `DataContext`

**Run ID:** `phase2-group3-canonical-context-2026-12-02`
**Scope:** Convert all `src/context/` modules to lightweight TypeScript (`.ts`) and remove legacy `DataContext` / `useUserData` dual-API aliases (`userData`, `isSynced`, `syncError`) across all production and test consumers.
**Styler (Stage 6) Needed:** **No.** Zero CSS files, design tokens, utility classes, or visual styles are modified. Existing class names and accessibility attributes (`role="alert"`, `role="status"`, `aria-live`, `aria-busy`) are preserved verbatim.

---

## 1. Out of Scope (Guardrails)

Do **not** touch any of the following in this run:

- Do **not** rewrite or simplify `src/hooks/useUserData.js`'s internal reconciliation/subscription machinery, do **not** convert `src/hooks/useUserData.js` to `.ts`, and do **not** trim `src/hooks/useUserData.test.jsx` beyond removing legacy `isSynced`/`syncError` assertions (belongs to Phase 2, Group 4).
- Do **not** convert UI screens/components, hooks outside `src/context/`, or `src/App.jsx` to `.ts`/`.tsx` (belongs to Phases 3–4).
- Do **not** alter Firestore (`users/{uid}`, `users/{uid}/workouts/{id}`) or `localStorage` (`fitgen:active:v1`) persisted schemas. Keep legacy workout document field fallbacks (e.g., `h?.weekNumber ?? h?.workout?.weekNumber` in `PlanDashboard.jsx` and `entry?.dayName ?? entry?.workout?.dayName` in `LogsScreen.jsx`) intact.
- Do **not** modify `DayDetailModal.jsx`, `ResetProgramModal.jsx`, or their tests — those presentational modals accept `isSyncPending`, `isSyncFailed`, `syncError`, and `onRetrySync` as explicit component props and do not read `DataContext`.
- Do **not** modify `src/hooks/useAuth.js` (its `userData` parameter is local form credentials `{ email, password }`, not `DataContext.userData`).
- Do **not** modify `src/css/` or any styling classes.

---

## 2. File Inventory

### Production Files

| Action | Path | Summary |
| --- | --- | --- |
| Convert (create `.ts`, delete `.js`) | `src/context/AuthContext.js` -> `src/context/AuthContext.ts` | Lightweight TS context, exported `AuthContextValue` interface, typed `useAuthContext()` guard hook |
| Convert (create `.ts`, delete `.js`) | `src/context/DataContext.js` -> `src/context/DataContext.ts` | Lightweight TS context, exported canonical 18-key `DataContextValue` & `SavePlanResult` interfaces, typed `useDataContext()` guard hook |
| Convert (create `.ts`, delete `.js`) | `src/context/ToastContext.js` -> `src/context/ToastContext.ts` | Lightweight TS context reusing `ToastContextValue` from `src/types/`, frozen `TOAST_VARIANTS`, typed `useToastContext()` guard hook |
| Modify | `src/hooks/useUserData.js` | Remove `isSynced` and `syncError` variables and return fields (returns 12 canonical keys) |
| Modify | `src/App.jsx` | Remove `userData` `useMemo` shim and drop `userData`, `isSynced`, `syncError` from `useUserData` destructuring and `dataContextValue` (exposes 18 canonical keys) |
| Modify | `src/hooks/useWorkout.js` | Drop `userData`, `isSynced`, `syncError` fallback branches; consume canonical `plan`, `profile`, `workouts`, `status` directly |
| Modify | `src/features/onboarding/ProfileSetupForm.jsx` | Migrate from `isSynced` / `syncError` to canonical `status` / `error` |
| Modify | `src/features/dashboard/PlanDashboard.jsx` | Migrate from `userData.plan`, `userData.history`, `isSynced`, `syncError` to canonical `plan`, `workouts`, `status`, `error` |
| Modify | `src/components/screens/LogsScreen.jsx` | Drop `userData?.history` fallback; consume canonical `workouts` directly |
| Modify | `src/components/screens/ProfileScreen.jsx` | Migrate from `userData.profile`, `isSynced`, `syncError` to canonical `profile`, `status`, `error` |

### Test Files

| Action | Path | Summary |
| --- | --- | --- |
| Convert & update (create `.tsx`, delete `.jsx`) | `src/context/AuthContext.test.jsx` -> `src/context/AuthContext.test.tsx` | Verify `.ts` module exists (`.js` removed), provider guards, and typed `AuthContextValue` |
| Convert & update (create `.tsx`, delete `.jsx`) | `src/context/DataContext.test.jsx` -> `src/context/DataContext.test.tsx` | Verify `.ts` module exists (`.js` removed), provider guards, and typed 18-key canonical `DataContextValue` with no legacy aliases |
| Create | `src/context/ToastContext.test.tsx` | Verify `.ts` module exists (`.js` removed), frozen `TOAST_VARIANTS` / duration / max constants, provider guards, and typed `ToastContextValue` |
| Modify | `src/components/ui/ToastProvider.test.jsx` | Replace hardcoded dynamic `"../../context/ToastContext.js"` path with static extensionless import from `"../../context/ToastContext"` |
| Modify | `src/App.test.jsx` | Replace hardcoded dynamic `"./context/ToastContext.js"` path with static import; assert 18-key canonical `DataContext` with `userData`/`isSynced`/`syncError` undefined; migrate all assertions to `status`, `error`, `plan`, `profile`, `workouts` |
| Modify | `src/hooks/useUserData.test.jsx` | Update return-shape assertion from 14 keys to 12 canonical keys (asserting `isSynced`, `syncError`, `userData` are `undefined`) and remove redundant `isSynced`/`syncError` assertions (keep all other tests untouched) |
| Modify | `src/hooks/useWorkout.test.jsx` | Migrate test harness and sync-guard tests off `userData`, `isSynced`, `syncError` onto canonical `plan`, `profile`, `workouts`, `status`, `error` |
| Modify | `src/features/dashboard/PlanDashboard.test.jsx` | Migrate `renderDashboard`, `StatefulDashboardHarness`, and sync-banner tests off `userData`, `history`, `isSynced`, `syncError` onto canonical `plan`, `workouts`, `status`, `error` |
| Modify | `src/components/screens/ProfileScreen.test.jsx` | Migrate `createContextValue`, sync-banner tests, transient-null reset test, and profile display tests off `userData`, `isSynced`, `syncError` onto canonical `profile`, `plan`, `workouts`, `status`, `error` |
| Modify | `src/components/screens/LogsScreen.test.jsx` | Remove `userData` from `renderLogsScreen` provider value; pass canonical `{ workouts }` |
| Modify | `src/features/onboarding/ProfileSetupForm.test.jsx` | Migrate `createContextValue` and sync-banner tests off `isSynced`/`syncError` onto canonical `status`/`error` |
| Modify | `src/features/workout/ActiveWorkout.test.jsx` | Migrate `renderActiveWorkout` provider value off `userData`/`isSynced`/`syncError` onto canonical `profile`, `plan`, `workouts`, `status`, `error` |

> **Import Resolution Check:** All production imports of `src/context/*` are already extensionless (`"./context/AuthContext"`, `"../../context/DataContext"`, `"../../context/ToastContext"`). `src/types/types.test.ts` also imports `"../context/ToastContext"` extensionlessly. The only `.js`-suffixed references in the entire repository are the two dynamic-import strings in `src/App.test.jsx` (line 49) and `src/components/ui/ToastProvider.test.jsx` (line 14), both listed above.

---

## 3. Exact TypeScript Contracts for `src/context/`

All three context modules contain no JSX and therefore use plain `.ts` (per `.memory/knowledge/coding-standards.md`). All use zero `any`, no `React.` namespace, and `import type` / `export type` for type-only symbols (`isolatedModules: true`).

> **Why `AuthContextValue` and `DataContextValue` live in `src/context/` (not `src/types/app.ts`):** `src/types/types.test.ts` enforces that every module in `src/types/` has zero imports from `react` or `firebase`. Defining `AuthContextValue` (which references Firebase `User` and React `Dispatch`/`SetStateAction`) in `src/context/AuthContext.ts` and `DataContextValue` (which references React `Dispatch`/`SetStateAction`) in `src/context/DataContext.ts` keeps `src/types/` pure while keeping context types colocated with their providers/hooks. `ToastContextValue` already lives in `src/types/app.ts` and is re-exported from `src/context/ToastContext.ts`.

### 3.1 `src/context/AuthContext.ts`

```ts
import {
  createContext,
  useContext,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { User } from "firebase/auth";

export interface AuthContextValue {
  user: User | null;
  setUser: Dispatch<SetStateAction<User | null>>;
  showAuth: boolean;
  setShowAuth: Dispatch<SetStateAction<boolean>>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuthContext(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error(
      "useAuthContext must be used within an AuthContext.Provider"
    );
  }
  return context;
}
```

- **Exported runtime symbols:** `AuthContext`, `useAuthContext`
- **Exported types:** `AuthContextValue`
- **Provider guard:** Preserves exact error message `"useAuthContext must be used within an AuthContext.Provider"`.

### 3.2 `src/context/DataContext.ts`

```ts
import {
  createContext,
  useContext,
  type Dispatch,
  type SetStateAction,
} from "react";
import type {
  ActiveWorkoutSession,
  AppView,
  SyncStatus,
  UserProfile,
  WorkoutLogEntry,
  WorkoutLogPayload,
  WorkoutPlan,
} from "../types";
import type {
  DeleteUserDataResult,
  RawWorkoutInput,
} from "../services/firebase/firestoreServices";

export interface SavePlanResult {
  plan: WorkoutPlan;
  profile: UserProfile;
}

export interface DataContextValue {
  profile: UserProfile | null;
  plan: WorkoutPlan | null;
  workouts: WorkoutLogEntry[];
  status: SyncStatus;
  error: Error | null;
  retrySync: () => void;
  savePlan: (
    nextPlan: WorkoutPlan,
    nextProfile: UserProfile
  ) => Promise<SavePlanResult>;
  updatePlan: (nextPlan: WorkoutPlan) => Promise<WorkoutPlan>;
  addWorkout: (
    workoutPayload: WorkoutLogPayload | RawWorkoutInput
  ) => Promise<WorkoutLogEntry>;
  resetProgram: () => Promise<void>;
  deleteAll: () => Promise<DeleteUserDataResult>;
  view: AppView;
  setView: Dispatch<SetStateAction<AppView>>;
  activeWorkout: ActiveWorkoutSession | null;
  setActiveWorkout: Dispatch<SetStateAction<ActiveWorkoutSession | null>>;
  clearStorage: () => void;
  handleSavePlan: (
    nextPlan: WorkoutPlan,
    nextProfile: UserProfile
  ) => Promise<void>;
  handleResetSystem: () => Promise<void>;
}

export const DataContext = createContext<DataContextValue | null>(null);

export function useDataContext(): DataContextValue {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error(
      "useDataContext must be used within a DataContext.Provider"
    );
  }
  return context;
}
```

- **Exported runtime symbols:** `DataContext`, `useDataContext`
- **Exported types:** `SavePlanResult`, `DataContextValue`
- **Canonical 18 keys (alphabetical):**
  `activeWorkout`, `addWorkout`, `clearStorage`, `deleteAll`, `error`, `handleResetSystem`, `handleSavePlan`, `plan`, `profile`, `resetProgram`, `retrySync`, `savePlan`, `setActiveWorkout`, `setView`, `status`, `updatePlan`, `view`, `workouts`.
- **Removed legacy keys:** `userData`, `isSynced`, `syncError`.
- **Provider guard:** Preserves exact error message `"useDataContext must be used within a DataContext.Provider"`.
- **Circular-dependency check:** `firestoreServices.ts` only imports `firebase/*` and `src/types/`, never `src/context/`, and `import type` is erased at compile time.

### 3.3 `src/context/ToastContext.ts`

```ts
import { createContext, useContext } from "react";
import type {
  ShowToastInput,
  ToastContextValue,
  ToastItem,
  ToastOptions,
  ToastVariant,
} from "../types";

export type {
  ShowToastInput,
  ToastContextValue,
  ToastItem,
  ToastOptions,
  ToastVariant,
};

export const TOAST_VARIANTS = Object.freeze({
  INFO: "info",
  SUCCESS: "success",
  ERROR: "error",
} as const);

export const DEFAULT_TOAST_DURATION = 4000;
export const MAX_VISIBLE_TOASTS = 3;

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToastContext(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error(
      "useToastContext must be used within a ToastContext.Provider"
    );
  }
  return context;
}
```

- **Exported runtime symbols:** `TOAST_VARIANTS`, `DEFAULT_TOAST_DURATION`, `MAX_VISIBLE_TOASTS`, `ToastContext`, `useToastContext`
- **Exported types:** `ToastContextValue`, `ToastVariant`, `ToastItem`, `ToastOptions`, `ShowToastInput`
- **Provider guard:** Preserves exact error message `"useToastContext must be used within a ToastContext.Provider"`.

---

## 4. Canonical `useUserData` Return Contract

In `src/hooks/useUserData.js`:

- **Remove lines 582–583:**
  ```js
  const isSynced = Boolean(uid && status === "ready");
  const syncError = uid && status === "error" ? error : null;
  ```
- **Remove lines 942–943** (`isSynced`, `syncError`) from the returned object.
- **Exact 12-key canonical return shape (alphabetical):**
  1. `addWorkout`
  2. `clearLocalData`
  3. `deleteAll`
  4. `error` (`Error | null` — non-null only when `uid` is present and `status === "error"`)
  5. `plan` (`WorkoutPlan | null`)
  6. `profile` (`UserProfile | null`)
  7. `resetProgram`
  8. `retrySync`
  9. `savePlan`
  10. `status` (`"loading" | "ready" | "error"` — `"ready"` when logged out; `"loading"` -> `"ready"` or `"error"` when signed in)
  11. `updatePlan`
  12. `workouts` (`WorkoutLogEntry[]`)

All internal subscription/reconciliation refs, callbacks, and error messages in `useUserData.js` remain unchanged.

---

## 5. Per-File Consumer Migration Specification

### 5.1 Sync State Derivation Rule (All UI Consumers)

Every screen/component that displays cloud-sync status banners or disables writes during sync MUST derive mutually exclusive sync states from canonical `user`, `status`, and `error`:

```js
const isSyncFailed = Boolean(user && status === "error");
const isSyncPending = Boolean(user && status === "loading");
```

- When `user` is `null` (logged out): `isSyncFailed === false` and `isSyncPending === false`.
- When `user` is signed in and `status === "loading"`: `isSyncPending === true`, `isSyncFailed === false` -> renders `role="status"` (`aria-live="polite"`) syncing banner, disables write triggers, never shows `Retry Sync`.
- When `user` is signed in and `status === "error"`: `isSyncFailed === true`, `isSyncPending === false` -> renders `role="alert"` error banner with `error?.message || "Failed to sync your cloud data."` and `"Retry Sync"` button invoking `retrySync?.()`, disables write triggers, and **never** masks the error with a syncing message.
- When `user` is signed in and `status === "ready"`: both are `false` -> normal interactive UI.

### 5.2 Production Consumers

1. **`src/App.jsx`**
   - Lines 52–67: Remove `isSynced` and `syncError` from `useUserData(...)` destructuring.
   - Lines 73–76: Delete the `userData` `useMemo` compatibility shim (`() => ({ profile, plan, history: workouts })`).
   - Lines 117–162: Remove `isSynced`, `syncError`, and `userData` from `dataContextValue` and its `useMemo` dependency array.
   - `AuthContext.Provider` remains the 4-key object `{ user, setUser, showAuth, setShowAuth }`; `DataContext.Provider` exposes the 18 canonical keys of `DataContextValue`.

2. **`src/hooks/useWorkout.js`**
   - Lines 45–60: Replace legacy destructuring + fallback variables with:
     ```js
     const {
       status = "ready",
       plan = null,
       profile = null,
       workouts = [],
       updatePlan,
       addWorkout,
       setView,
       setActiveWorkout,
     } = useDataContext();
     ```
   - Lines 63–76: Simplify `assertCloudSynced` to check canonical `status` only:
     ```js
     const assertCloudSynced = () => {
       if (!user) {
         return;
       }
       if (status === "error") {
         throw new Error(SYNC_FAILED_ERROR);
       }
       if (status === "loading") {
         throw new Error(SYNC_PENDING_ERROR);
       }
     };
     ```

3. **`src/features/onboarding/ProfileSetupForm.jsx`**
   - Lines 16–21: Destructure `{ handleSavePlan: onSavePlan, status = "ready", error = null, retrySync } = useDataContext();`.
   - Lines 37–38: Derive `isSyncFailed = Boolean(user && status === "error");` and `isSyncPending = Boolean(user && status === "loading");`.
   - Line 103: Render `{error?.message || "Failed to sync your cloud data."}`.

4. **`src/features/dashboard/PlanDashboard.jsx`**
   - Lines 14–20: Destructure `{ plan = null, workouts = [], status = "ready", error: dataError = null, retrySync } = useDataContext();` (aliasing `error` to `dataError` avoids shadowing local `const [error, setError] = useState(null)` on line 42 for check-in generation errors).
   - Lines 29–30: Derive `isSyncFailed = Boolean(user && status === "error");` and `isSyncPending = Boolean(user && status === "loading");`.
   - Line 78: Change `history.some((h) => {` to `workouts.some((h) => {` (keep internal `h?.weekNumber ?? h?.workout?.weekNumber` fallbacks for persisted legacy workout docs).
   - Line 124: Render `{dataError?.message || "Failed to sync your cloud data."}`.
   - Line 239: Pass `syncError={dataError}` to `<DayDetailModal ... />`.

5. **`src/components/screens/LogsScreen.jsx`**
   - Lines 7–8: Replace `const { workouts, userData } = useDataContext(); const history = workouts ?? userData?.history ?? [];` with `const { workouts = [] } = useDataContext();`.
   - Lines 16 & 21: Replace `history.length === 0` and `history.slice().reverse()...` with `workouts.length === 0` and `workouts.slice().reverse()...` (keep `entry?.dayName ?? entry?.workout?.dayName` etc. for persisted legacy workout docs).

6. **`src/components/screens/ProfileScreen.jsx`**
   - Lines 21–30: Replace `userData`, `isSynced`, `syncError`, and `const profile = userData.profile;` with:
     ```js
     const {
       profile = null,
       handleResetSystem: onResetSystem,
       clearStorage,
       deleteAll,
       status = "ready",
       error = null,
       retrySync,
     } = useDataContext();
     ```
   - Lines 42–43: Derive `isSyncFailed = Boolean(user && status === "error");` and `isSyncPending = Boolean(user && status === "loading");`.
   - Line 130: Render `{error?.message || "Failed to sync your cloud data."}`.
   - Line 232: Pass `syncError={error}` to `<ResetProgramModal ... />`.

7. **Already-canonical production consumers (verified — no code edits required):**
   - `src/components/layout/Layout.jsx` (`view`, `setView`)
   - `src/features/workout/ActiveWorkout.jsx` (`activeWorkout`, `setView`)
   - `src/features/onboarding/WelcomeScreen.jsx` (`setShowAuth`)
   - `src/features/auth/AuthModal.jsx` (`showToast`)
   - `src/components/ui/ToastProvider.jsx` & `src/components/ui/Toast.jsx` (extensionless `ToastContext` imports)
   - `src/hooks/useAuth.js` (extensionless `TOAST_VARIANTS` import)

### 5.3 Test File Migrations

1. **`src/context/AuthContext.test.tsx`** (replaces `src/context/AuthContext.test.jsx`):
   - Assert `AuthContext.ts` exists and `AuthContext.js` does not exist.
   - Keep provider-guard tests (outside provider & `value={null}`) and positive provider test using typed `AuthContextValue` (`user`, `setUser`, `showAuth`, `setShowAuth`, using `as User` for the mock user — zero `any`).
2. **`src/context/DataContext.test.tsx`** (replaces `src/context/DataContext.test.jsx`):
   - Assert `DataContext.ts` exists and `DataContext.js` does not exist.
   - Keep provider-guard tests (outside provider & `value={null}`).
   - Provide a full typed `DataContextValue` (exact 18 keys, zero `any`), assert `result.current === dataValue`, and assert `Object.keys(result.current).sort()` matches the exact 18 canonical keys with no `userData`, `isSynced`, or `syncError`.
3. **`src/context/ToastContext.test.tsx`** (new colocated test, ~45 LOC):
   - Assert `ToastContext.ts` exists and `ToastContext.js` does not exist.
   - Assert `Object.isFrozen(TOAST_VARIANTS)` and exact values `{ INFO: "info", SUCCESS: "success", ERROR: "error" }`, `DEFAULT_TOAST_DURATION === 4000`, `MAX_VISIBLE_TOASTS === 3`.
   - Assert `useToastContext()` throws `"useToastContext must be used within a ToastContext.Provider"` outside provider and when `value={null}`, and returns a typed `ToastContextValue` when provided.
4. **`src/components/ui/ToastProvider.test.jsx`**:
   - Replace dynamic `CONTEXT_MODULE_PATH = "../../context/ToastContext.js"` (line 14) with static `import { ToastContext, useToastContext, MAX_VISIBLE_TOASTS } from "../../context/ToastContext";` (keeping `ToastProvider` import working identically).
5. **`src/App.test.jsx`**:
   - Replace `TOAST_CONTEXT_PATH = "./context/ToastContext.js"` and `loadToastContext()` (lines 49–58 & 1332–1334) with static `import { ToastContext } from "./context/ToastContext";`.
   - Update contract test (lines 1019–1053) to assert 4-key `AuthContext` and **18-key** `DataContext`, explicitly asserting `contextStore.data.userData`, `contextStore.data.isSynced`, `contextStore.data.syncError`, and `contextStore.data.setUserData` are all `undefined`.
   - Migrate all remaining `isSynced`, `syncError`, and `userData.*` assertions (lines 306–992, 1055–1105) to canonical `status`, `error`, `plan`, `profile`, `workouts`.
6. **`src/hooks/useUserData.test.jsx`**:
   - Update return-shape test (lines 167–196) to assert the **exact 12 canonical keys** and explicitly assert `result.current.isSynced`, `result.current.syncError`, and `result.current.userData` are `undefined`.
   - Remove legacy `isSynced`/`syncError` assertions on lines 225–226, 249, 258, 260, 344, 384, 429, 431, 466–467, 495, 504–505, 511–512, 521, 532, 534, 563–564, 579, 598, 604, 613, 625, 652, 660, 1085, 1147, 2521–2522, 2539, 2803–2804, 2825–2826, 2853–2854, 2879–2880, 2884, 2908 (each already asserts canonical `status`/`error` alongside them). Keep all other tests intact.
7. **`src/hooks/useWorkout.test.jsx`**:
   - Update `renderUseWorkout` (lines 81–145) to supply canonical `{ status, error, plan, profile, workouts, updatePlan, addWorkout, setView, setActiveWorkout }` and expose `getPlan()` / `getWorkouts()`.
   - Update sync-guard tests (lines 158–369) to test canonical `status: "loading"` and `status: "error"` (removing legacy `isSynced`/`syncError` sub-cases).
   - Update `handleGenerateNextWeek`, `handleReplaceExercise`, and `handleFinishWorkout` tests (lines 371–675) to pass/read `plan`, `profile`, `workouts` directly without `userData`.
8. **`src/features/dashboard/PlanDashboard.test.jsx`**:
   - Update `renderDashboard` (lines 128–184) and `StatefulDashboardHarness` (lines 186–230) to provide canonical `{ status, error, retrySync, profile, plan, workouts, updatePlan, setView, setActiveWorkout }`.
   - Update call sites passing `history` (lines 243–320) to pass `workouts`.
   - Update sync-banner tests (lines 711–745) to pass `status: "loading", error: null` and `status: "error", error: new Error("Failed to reach Firestore"), retrySync`.
9. **`src/components/screens/ProfileScreen.test.jsx`**:
   - Update `createContextValue` (lines 37–60) to provide canonical `{ profile, plan, workouts, status: "ready", error: null, handleResetSystem, deleteAll, clearStorage, retrySync }`.
   - Update sync-banner tests (lines 98–164) to pass `{ status: "loading", error: null }` and `{ status: "error", error: new Error("Cloud connection timed out"), retrySync }`.
   - Update transient-null reset test (lines 264–365) and exclusions/priorities tests (lines 517–606) to override `profile` / `plan` / `workouts` directly instead of `userData`.
10. **`src/components/screens/LogsScreen.test.jsx`**:
    - Remove `userData` from `renderLogsScreen` (lines 7–22) so `DataContext.Provider` receives only `{ workouts }`.
11. **`src/features/onboarding/ProfileSetupForm.test.jsx`**:
    - Update `createContextValue` (lines 32–41) from `isSynced: true, syncError: null` to `status: "ready", error: null`.
    - Update sync-banner tests (lines 374–424) to pass `status: "loading", error: null` and `status: "error", error: new Error("Cloud connection timed out"), retrySync`.
12. **`src/features/workout/ActiveWorkout.test.jsx`**:
    - Update `renderActiveWorkout` (lines 57–103) to provide canonical `{ status, error, activeWorkout, profile, plan, workouts, addWorkout, setView, setActiveWorkout }` and expose `getWorkouts()` instead of `getUserData()`.

---

## 6. Acceptance Criteria & Red-Stage Test Guidance

### Acceptance Criteria

1. **AC-1 (Typed `src/context/` modules):** `AuthContext.ts`, `DataContext.ts`, and `ToastContext.ts` exist under `src/context/`, their `.js` predecessors are removed, zero `any` types are used, all exported interfaces (`AuthContextValue`, `DataContextValue`, `SavePlanResult`, `ToastContextValue`) and constants (`TOAST_VARIANTS`, `DEFAULT_TOAST_DURATION`, `MAX_VISIBLE_TOASTS`) are typed, and all three `use*Context()` guard hooks preserve exact error messages when called outside their provider or with `null`.
2. **AC-2 (Canonical 12-key `useUserData`):** `useUserData()` returns strictly the 12 canonical keys (`profile`, `plan`, `workouts`, `status`, `error`, `retrySync`, `savePlan`, `updatePlan`, `addWorkout`, `resetProgram`, `deleteAll`, `clearLocalData`) with `isSynced`, `syncError`, and `userData` absent (`undefined`).
3. **AC-3 (Canonical 18-key `DataContext`):** `App.jsx` provides strictly disjoint 4-key `AuthContext` and 18-key `DataContext` with zero compatibility shims (`userData`, `isSynced`, `syncError` are `undefined`).
4. **AC-4 (Zero legacy consumer references):** `useWorkout.js`, `ProfileSetupForm.jsx`, `PlanDashboard.jsx`, `LogsScreen.jsx`, and `ProfileScreen.jsx` read only canonical `DataContext` fields (`profile`, `plan`, `workouts`, `status`, `error`, `retrySync`, etc.) with zero references to `userData`, `isSynced`, or `syncError` on `DataContext`.
5. **AC-5 (Distinct sync loading vs. error UX & Accessibility):** Across `ProfileSetupForm`, `PlanDashboard`, and `ProfileScreen`:
   - Signed-in + `status === "loading"` renders `role="status"` (`aria-live="polite"`) syncing banner, renders no `role="alert"` / `Retry Sync`, and disables cloud-mutating actions.
   - Signed-in + `status === "error"` renders `role="alert"` with `error?.message || "Failed to sync your cloud data."` and `"Retry Sync"` button calling `retrySync()`, renders no syncing status banner (errors are never masked as loading), and disables cloud-mutating actions.
   - `useWorkout` blocks `handleFinishWorkout`, `handleGenerateNextWeek`, and `handleReplaceExercise` with distinct pending vs. failed errors when `user` is signed in and `status === "loading"` or `status === "error"`.
6. **AC-6 (Clean verification gates):** `npm run typecheck`, `npx eslint src api tests`, `npm test`, and `npm run build` all exit 0.

### Stage 3 (`tester`) Red-Before-Green Plan

In Stage 3 (before `implementer` touches any production file), `tester` should apply all test additions/updates listed in Section 5.3 and run `npm test`. The suite **must fail red** on:

- `src/context/AuthContext.test.tsx`, `src/context/DataContext.test.tsx`, and `src/context/ToastContext.test.tsx`: fail because `src/context/*.ts` do not exist yet and `src/context/*.js` still exist.
- `src/App.test.jsx`: fails because `DataContext` still exposes 21 keys including `userData`, `isSynced`, `syncError`.
- `src/hooks/useUserData.test.jsx`: fails because `useUserData()` still returns 14 keys including `isSynced` and `syncError`.
- `src/features/dashboard/PlanDashboard.test.jsx`, `src/components/screens/ProfileScreen.test.jsx`, and `src/features/onboarding/ProfileSetupForm.test.jsx`: fail because components still read legacy `userData`/`isSynced`/`syncError` instead of canonical `profile`/`plan`/`workouts`/`status`/`error`.

Once `implementer` completes Stage 4, all tests turn green with zero skipped or weakened assertions.
