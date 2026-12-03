# Spec: Phase 2 Group 4 — Modularize, Simplify & Type `useUserData`, Retire Legacy History Migration, & Close Out Phase 2

- **Run ID:** `phase2-group4-useuserdata-ts-2026-12-03`
- **Plan Reference:** `MODULARIZATION_TS_PLAN.md` — Phase 2 (Group 4, final group of Phase 2)
- **Styler (Stage 6) Needed:** **No** (no UI components, JSX, CSS, or class names are changed)

---

## 1. Scope & Out-of-Scope Guardrails

### In Scope
1. **Modularize, simplify, and convert `src/hooks/useUserData.js` (~948 LOC, 10 refs) to TypeScript** by splitting into three focused, single-responsibility `.ts` modules (each well under ~220 LOC):
   - `src/hooks/userDataState.ts` — pure state shapes, sync-guard validation, doc-patch optimistic reconciliation, and local workout normalization/deduplication helpers (zero React, zero runtime Firebase imports).
   - `src/hooks/userDataSubscription.ts` — imperative Firestore real-time subscription session coordinator (`subscribeUserData` -> `subscribeWorkouts` -> optional pre-login bootstrap -> live multi-device updates -> error teardown & idempotent cleanup).
   - `src/hooks/useUserData.ts` — concise React hook wiring state, session epoch isolation, and the canonical 12-key API.
   - Delete `src/hooks/useUserData.js`.
2. **Retire legacy `users/{uid}.history` runtime migration completely:**
   - Remove the runtime `migrateLegacyHistory` branch from `src/hooks/userDataSubscription.ts` (startup flows directly from initial `subscribeUserData` snapshot to `subscribeWorkouts`, ignoring any untouched `history` field on `users/{uid}`).
   - Delete `src/services/firebase/legacyHistoryMigration.ts` (verified unused anywhere else in production code).
   - Remove `legacyHistoryMigration` imports, re-exports, and `firestoreService.migrateLegacyHistory` from `src/services/firebase/firestoreServices.ts` (leaving the exact **8 canonical `firestoreService` methods**).
   - Update `src/services/firebase/firestoreServices.test.js` (remove `migrateLegacyHistory` / `buildMigrationWorkoutId` cases, assert `legacyHistoryMigration.ts` is absent and `firestoreService` exposes the exact 8 canonical methods) and remove the unused `migrateLegacyHistory` stub from `src/App.test.jsx`.
   - **Keep `src/services/firebase/profilePlanService.ts` unchanged:** Retaining `delete sanitizedData.history; delete sanitizedData.workouts;` in `saveUserData` defensively prevents callers from writing arrays onto `users/{uid}`, and keeping optional `history?: unknown[]` on `UserDocument` is read-only and safe if any existing Firestore doc still has untouched legacy fields (zero persisted schema change).
3. **Simplify over-engineered concurrency machinery** where simple awaited writes or minimal flags suffice for a single-user app:
   - Replace `addWorkout`'s temp-ID optimistic queue (`__optimistic_workout_*`), `workoutSliceRef`, `baselineIds`, and 7-field `isMatchingWorkoutEcho` heuristic with a **straightforward awaited write + ID-based deduplication** (`upsertWorkoutById`).
   - Replace `deleteAll`'s 3-field snapshot-buffer replay machinery (`deleteSuppressionRef` buffers + `activeHandlersRef`) with a simple `activeDeleteCountRef` suppression guard (prevents partial-deletion flicker while pending; tears down and clears on resolve; resumes live snapshots with state intact on failure).
   - Keep optimistic immediate updates + rollback for document writes (`savePlan`, `updatePlan`, `resetProgram`) via the small pure `DocSyncState` helper in `userDataState.ts` so existing UX and `src/App.test.jsx` integration tests stay 100% green.
4. **Replace oversized `src/hooks/useUserData.test.jsx` (3,108 LOC) with lean, behavior-focused TypeScript suites (~440–520 LOC total):**
   - Delete `src/hooks/useUserData.test.jsx`.
   - Create `src/hooks/userDataState.test.ts` (Node environment, ~120–160 LOC) testing pure reconciliation, normalization, deduplication, and sync-guard helpers.
   - Create `src/hooks/useUserData.test.ts` (jsdom environment, ~300–380 LOC) testing observable hook behavior without internal temp-ID, ref, or legacy-migration coupling.
5. **Phase 2 completion audit & plan closeout:**
   - Verified all production modules in `src/services/` and `src/context/` are `.ts`, legacy `DataContext` dual-API aliases (`userData`, `isSynced`, `syncError`) were removed in Group 3, and no `firestore.rules` / `firebase.json` or other production/test files reference `migrateLegacyHistory`, `buildMigrationWorkoutId`, or `legacyHistoryMigration`.
   - Update `MODULARIZATION_TS_PLAN.md` to check off the two remaining Phase 2 items, note `legacyHistoryMigration.ts` retirement in Group 4, and change the Phase 2 status table row from `Pending` to `Done`.

### Out of Scope
- **No persisted data-shape changes** to Firestore (`users/{uid}`, `users/{uid}/workouts/{id}`) or `localStorage` (`fitgen:active:v1`).
- **No changes** to `src/context/DataContext.ts`, `src/services/firebase/profilePlanService.ts`, `src/services/firebase/workoutHistoryService.ts`, `src/services/firebase/accountDataService.ts`, `src/App.jsx`, `src/hooks/useWorkout.js`, `REFACTOR_PLAN.md`, or any screen/component/CSS files.
- **No Phase 3+ work** (`useWorkout.ts`, `workoutSessionReducer.ts`, `App.test.jsx` trimming beyond removing the 1-line unused `migrateLegacyHistory` mock key, UI `.tsx` conversions, or `tsconfig.json` strictness changes).

---

## 2. Exact File Inventory

| Action | Path | Purpose | Target Size |
|---|---|---|---|
| **Create** | `src/hooks/userDataState.ts` | Pure types, constants, doc-patch reconciliation, workout ID upsert, local workout normalization, sync guard | ~130–160 LOC |
| **Create** | `src/hooks/userDataSubscription.ts` | Firestore session lifecycle coordinator (`startUserDataSession`, no legacy migration branch) | ~130–155 LOC |
| **Create** | `src/hooks/useUserData.ts` | Typed React hook exposing the exact 12 canonical keys | ~190–220 LOC |
| **Delete** | `src/hooks/useUserData.js` | Replaced by `useUserData.ts` + extracted helpers | — |
| **Delete** | `src/services/firebase/legacyHistoryMigration.ts` | Retired unused legacy `users/{uid}.history` migration service | — |
| **Modify** | `src/services/firebase/firestoreServices.ts` | Remove `legacyHistoryMigration` imports/re-exports/method (8 canonical methods) | ~60 LOC |
| **Create** | `src/hooks/userDataState.test.ts` | Pure unit tests for `userDataState.ts` (Node env) | ~120–160 LOC |
| **Create** | `src/hooks/useUserData.test.ts` | Concise behavioral hook tests (jsdom env, no migration or temp-ID tests) | ~300–380 LOC |
| **Delete** | `src/hooks/useUserData.test.jsx` | Replaced by trimmed `.test.ts` suites | — |
| **Modify** | `src/services/firebase/firestoreServices.test.js` | Remove `migrateLegacyHistory`/`buildMigrationWorkoutId` tests; assert file removed & 8 canonical methods | ~250 LOC |
| **Modify** | `src/App.test.jsx` | Remove unused 1-line `migrateLegacyHistory: vi.fn()` entry from `firestoreServiceMock` | -1 LOC |
| **Modify** | `MODULARIZATION_TS_PLAN.md` | Check off remaining Phase 2 items, note `legacyHistoryMigration.ts` retirement, mark Phase 2 `Done` | ~5 lines diff |

---

## 3. Architectural Analysis & Simplification Rationale

### Audit of Legacy Migration References Across Repo
- `src/hooks/useUserData.js`: sole runtime caller (`migrateLegacyHistory`). Removed in this run.
- `src/services/firebase/legacyHistoryMigration.ts`: sole implementation (`migrateLegacyHistory`, `buildMigrationWorkoutId`). Retired in this run.
- `src/services/firebase/firestoreServices.ts`: barrel re-export + `firestoreService.migrateLegacyHistory`. Removed in this run.
- `src/services/firebase/profilePlanService.ts`: defensive write sanitization (`delete sanitizedData.history; delete sanitizedData.workouts;`) and optional read field `UserDocument.history?: unknown[]`. Kept unchanged to preserve defensive write hygiene and backward-compatible read typing without touching persisted schemas.
- `src/services/firebase/firestoreServices.test.js` & `src/App.test.jsx`: updated to remove migration assertions and unused mock key.
- `firestore.rules`, `firebase.json`, `tests/firestore.rules.test.js`: not present in repo.
- `src/utils/*`, `src/hooks/useAuth*`, `src/hooks/useWorkout*`, `src/services/api/*`, `src/services/storage/*`, `src/features/*`, `src/components/*`: zero references.

### Audit & Simplification of `src/hooks/useUserData.js` (948 LOC, 10 refs)
1. **303-line `useEffect` monolith -> ~130–155 LOC `userDataSubscription.ts`:** Extracting `startUserDataSession` and removing the async `migrateLegacyHistory` stage leaves a clean, linear startup pipeline: `subscribeUserData` -> `subscribeWorkouts` -> hydrate (or once-only pre-login bootstrap) -> live snapshots.
2. **Over-engineered workout optimistic queue (~200 LOC, 2 refs) -> awaited `addWorkout` + `upsertWorkoutById`:**
   - In this single-user app, the only UI caller is `ActiveWorkout.jsx` -> `useWorkout.handleFinishWorkout`, which locks submission via `isSubmittingRef`/`isFinishingRef`, displays a modal `"Saving..."` spinner while awaiting `addWorkout`, and only navigates to `VIEWS.LOGS` after `addWorkout` resolves. Users never see the workout list while `addWorkout` is in flight.
   - Awaiting `firestoreService.addWorkout` and deduplicating by real Firestore `savedEntry.id` (`upsertWorkoutById`) removes ~170 LOC, eliminates all `__optimistic_workout_*` temp-ID coupling and 7-field echo-matching heuristics, prevents phantom entries on failure, and guarantees zero duplicates whether `onWorkoutsSnap` echoes before or after `addWorkout` resolves.
3. **Over-engineered delete-suppression replay (~60 LOC, 2 refs) -> `activeDeleteCountRef` guard:**
   - Ignoring intermediate snapshots while `activeDeleteCountRef.current > 0` prevents partial-deletion UI flicker while `deleteUserData` commits batches. On resolve, `deleteAll` increments `sessionEpochRef`, tears down listeners, and clears state; on reject, `activeDeleteCountRef` decrements back to `0`, keeping existing state untouched and existing listeners alive for subsequent snapshots.
4. **Optimistic doc writes (`savePlan`, `updatePlan`, `resetProgram`) preserved via pure `DocSyncState`:**
   - `src/App.test.jsx` explicitly verifies that `handleSavePlan` and `handleResetSystem` apply immediate optimistic updates to `plan`/`profile` while pending and roll back cleanly on failure.
   - Extracting pure `DocSyncState` transitions into `userDataState.ts` keeps `useUserData.ts` simple while preserving instant UI feedback, safe rollback to the latest live `onUserSnap` baseline (never a stale closure), and isolation of untouched fields when a remote update arrives mid-write.
5. **Mock-safe `userDataState.ts` (zero runtime Firebase imports):**
   - `src/App.test.jsx` and `src/hooks/useUserData.test.ts` mock `../services/firebase/firestoreServices` with only `{ firestoreService: firestoreServiceMock }`. Using `import type` only in `userDataState.ts` ensures zero runtime dependency on `firestoreServices` or `firebaseHelper`, keeping unit tests fast in Node and existing mocks unbroken.

---

## 4. Exact TypeScript Contracts & Module Boundaries

All `.ts` files must use zero `any`, explicit `import type` / `export type` for type-only imports/exports (`isolatedModules: true`), and lightweight interfaces matching `src/types/`.

### 4.1 `src/services/firebase/firestoreServices.ts`
- Re-exports only from `./profilePlanService`, `./workoutHistoryService`, and `./accountDataService` (no `./legacyHistoryMigration` imports or exports).
- `FirestoreService` extends `ProfilePlanService`, `WorkoutHistoryService`, and `AccountDataService`.
- `firestoreService` exposes the exact **8 canonical methods**:
  `saveUserData`, `getUserData`, `subscribeUserData`, `addWorkout`, `getWorkouts`, `subscribeWorkouts`, `resetUserProgram`, `deleteUserData`.

### 4.2 `src/hooks/userDataState.ts`

```ts
import type {
  ExerciseLog,
  SyncStatus,
  UserProfile,
  WorkoutLogEntry,
  WorkoutLogPayload,
  WorkoutPlan,
} from "../types";
import type {
  RawNestedWorkout,
  RawWorkoutInput,
  UserDocument,
} from "../services/firebase/firestoreServices";

export const EMPTY_WORKOUTS: WorkoutLogEntry[] = [];

export const SYNC_ERRORS = {
  PENDING:
    "Still syncing your data from the cloud. Please try again in a moment.",
  FAILED_DEFAULT:
    "Cloud sync failed. Please retry sync before saving changes.",
  FAILED_SAVE_PLAN:
    "Cloud sync failed. Please retry sync before saving your plan.",
  FAILED_RESET:
    "Cloud sync failed. Please retry sync before resetting your program.",
  DELETE_REQUIRES_UID: "User ID is required to delete user data.",
} as const;

export interface UserDataState {
  ownerUid: string | null;
  profile: UserProfile | null;
  plan: WorkoutPlan | null;
  workouts: WorkoutLogEntry[];
}

export const EMPTY_DATA_STATE: UserDataState = {
  ownerUid: null,
  profile: null,
  plan: null,
  workouts: EMPTY_WORKOUTS,
};

export interface DocFields {
  plan: WorkoutPlan | null;
  profile: UserProfile | null;
}

export interface DocPatchInput {
  hasPlan: boolean;
  plan?: WorkoutPlan | null;
  hasProfile: boolean;
  profile?: UserProfile | null;
}

export interface PendingDocPatch extends DocPatchInput {
  id: number;
}

export interface DocSyncState {
  committed: DocFields;
  committedPlanId: number;
  committedProfileId: number;
  pending: PendingDocPatch[];
  nextId: number;
}

export interface DocTransitionResult {
  state: DocSyncState;
  fields: DocFields;
}

export interface EnqueueDocPatchResult extends DocTransitionResult {
  patchId: number;
}
```

#### Exported Pure Functions in `userDataState.ts`
- `createDocSyncState(initial?: Partial<DocFields>, nextId = 1): DocSyncState`
- `deriveDocFields(state: DocSyncState): DocFields`
- `clearPendingDocPatches(state: DocSyncState): DocSyncState`
- `applyCommittedDocSnapshot(state: DocSyncState, cloudDoc: UserDocument | null): DocTransitionResult`
- `enqueueDocPatch(state: DocSyncState, patch: DocPatchInput): EnqueueDocPatchResult`
- `commitDocPatch(state: DocSyncState, patchId: number): DocTransitionResult`
- `rollbackDocPatch(state: DocSyncState, patchId: number): DocTransitionResult`
- `upsertWorkoutById(workouts: WorkoutLogEntry[], entry: WorkoutLogEntry): WorkoutLogEntry[]` — replaces existing entry with matching `id` in place or appends `[...workouts, entry]`; never mutates `workouts`.
- `buildLocalWorkoutEntry(id: string, rawEntry: WorkoutLogPayload | RawWorkoutInput, fallbackCompletedAt = ""): WorkoutLogEntry` — normalizes flat or legacy nested `workout` payloads into the canonical 8-field `WorkoutLogEntry`, matching `workoutHistoryService.normalizeWorkoutEntry` 1:1.
- `assertReadyForCloudWrite(uid: string | null, status: SyncStatus, failedMessage: string = SYNC_ERRORS.FAILED_DEFAULT): void` — no-op if `!uid`; throws `new Error(failedMessage)` if `status === "error"`; throws `new Error(SYNC_ERRORS.PENDING)` if `status !== "ready"`.
- `toError(err: unknown): Error` — returns `err` directly if `err instanceof Error` (preserving reference identity), else `new Error(String(err))`.

### 4.3 `src/hooks/userDataSubscription.ts`

```ts
import type { Unsubscribe } from "firebase/firestore";
import {
  firestoreService,
  type UserDocument,
} from "../services/firebase/firestoreServices";
import type { UserProfile, WorkoutLogEntry, WorkoutPlan } from "../types";
import { EMPTY_WORKOUTS, toError, type DocFields } from "./userDataState";

export interface InitialHydrationPayload {
  profile: UserProfile | null;
  plan: WorkoutPlan | null;
  workouts: WorkoutLogEntry[];
  hasPlan: boolean;
}

export interface StartUserDataSessionParams {
  uid: string;
  isSessionActive: () => boolean;
  isSuppressingSnapshots: () => boolean;
  getPreLoginBootstrapData: () => DocFields | null;
  onInitialReady: (payload: InitialHydrationPayload) => void;
  onUserDocUpdate: (cloudDoc: UserDocument | null) => void;
  onWorkoutsUpdate: (workouts: WorkoutLogEntry[]) => void;
  onSyncError: (error: Error, shouldNotifySyncComplete: boolean) => void;
}

export function startUserDataSession(
  params: StartUserDataSessionParams
): () => void
```

#### Behavioral Invariants for `startUserDataSession`
1. **Strict linear startup (`subscribeUserData` -> `subscribeWorkouts`):** Subscribes to `firestoreService.subscribeUserData(uid, ...)` first; on the initial user snapshot, captures `latestUserData` and immediately attaches `firestoreService.subscribeWorkouts(uid, ...)` (never calling any legacy migration).
2. **Pre-login bootstrap (at most once):** On the initial workouts snapshot, if `latestUserData` is `null` AND initial workouts are empty (`length === 0`), checks `getPreLoginBootstrapData()`. If non-null (`plan` or `profile` present from logged-out state), awaits `firestoreService.saveUserData(uid, { plan, profile })` before firing `onInitialReady`. Echoed snapshots arriving during or after bootstrap never re-trigger `saveUserData` or complete hydration early.
3. **Live multi-device updates:** After initial hydration (`isInitialReady === true`), subsequent `onUserSnap` and `onWorkoutsSnap` calls forward directly to `onUserDocUpdate` and `onWorkoutsUpdate` without ever re-invoking `onInitialReady` or `onSyncComplete`.
4. **Delete suppression:** While `isSuppressingSnapshots()` returns `true`, incoming snapshots and listener errors are ignored so partial deletion batches do not flicker UI.
5. **Failure handling & synchronous-error teardown:** Any synchronous throw, synchronous `onError` callback inside `subscribeUserData` / `subscribeWorkouts`, async listener error, or bootstrap rejection invokes `handleSyncFailure`:
   - Marks session failed, logs `console.error("Sync Error:", normalizedError)`, and immediately calls `dispose()` to unsubscribe all registered listeners (including any `Unsubscribe` returned right after a synchronous `onError`).
   - Calls `onSyncError(normalizedError, !hasCompletedInitialSync)` and sets `hasCompletedInitialSync = true` so mid-session errors never re-fire `onSyncComplete`.
6. **Idempotent `dispose()`:** Drains the internal `Unsubscribe[]` list inside a `try/catch` per unsubscribe so every listener is torn down at most once across unmount, logout, account switch, `retrySync`, `deleteAll` resolve, `clearLocalData`, and listener errors.

### 4.4 `src/hooks/useUserData.ts`

```ts
import type { SavePlanResult } from "../context/DataContext";
import type {
  DeleteUserDataResult,
  RawWorkoutInput,
} from "../services/firebase/firestoreServices";
import type {
  SyncStatus,
  UserProfile,
  WorkoutLogEntry,
  WorkoutLogPayload,
  WorkoutPlan,
} from "../types";

export interface UserIdentity {
  uid?: string | null;
}

export interface UseUserDataOptions {
  onSyncComplete?: (hasPlan: boolean) => void;
}

export interface UseUserDataResult {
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
  clearLocalData: () => void;
}

export function useUserData(
  user: UserIdentity | null | undefined,
  options?: UseUserDataOptions
): UseUserDataResult
```

#### Behavioral & State Invariants for `useUserData`
1. **Exact 12 canonical keys** — no legacy aliases (`userData`, `isSynced`, `syncError`, `setUserData` remain absent).
2. **Loading vs. Error distinction (never mask errors):**
   - `uid === null` -> `status: "ready"`, `error: null`.
   - `uid !== null` and current `(uid, syncAttempt)` has not settled -> `status: "loading"`, `error: null`.
   - Initial hydration succeeds -> `status: "ready"`, `error: null`.
   - Any sync failure (initial, bootstrap, or mid-session) -> `status: "error"`, `error: Error` (never masked as `"loading"`).
   - `retrySync()` (when `uid` is present) -> increments `sessionEpochRef`, disposes active session, clears pending doc patches, increments `syncAttempt` -> immediately transitions `status` to `"loading"` and `error` to `null` while keeping previously hydrated data visible until fresh snapshots arrive. When `uid` is `null`, `retrySync()` is a no-op.
3. **Render-time `uid` transition hygiene & effect ordering:**
   - When `uid !== prevUid`, immediately resets `syncState` (`uid: null`).
   - When `prevUid !== null` (logout or `userA -> userB` account switch), immediately resets `dataState` to `EMPTY_DATA_STATE` so `userA`'s data never flashes or bootstraps into `userB`.
   - When `prevUid === null` (`null -> user`), preserves logged-out `dataState` (`ownerUid === null`) in `localDataRef` for pre-login bootstrap while hiding it from public return values (`isDataVisible = dataState.ownerUid === uid`) until hydration completes.
   - Ref-sync `useEffect`s (`currentUidRef`, `localDataRef`, `onSyncCompleteRef`) MUST be declared *before* the subscription `useEffect` so refs are updated before `startUserDataSession` runs on the same commit.
4. **Stable subscription identity:** Subscription `useEffect` depends ONLY on `[uid, syncAttempt, disposeActiveSession]` — changing `onSyncComplete` or passing a new `user` object reference with the same `uid` never unsubscribes or resubscribes.
5. **Mutations:**
   - `savePlan(nextPlan, nextProfile)`: guarded (`SYNC_ERRORS.FAILED_SAVE_PLAN` / `SYNC_ERRORS.PENDING`); optimistic doc patch `{ hasPlan: true, plan: nextPlan, hasProfile: true, profile: nextProfile }` (preserving `workouts`); calls `firestoreService.saveUserData(uid, { plan: nextPlan, profile: nextProfile })`; returns `{ plan: nextPlan, profile: nextProfile }`; rolls back cleanly via `rollbackDocPatch` on failure and rethrows.
   - `updatePlan(nextPlan)`: guarded (`SYNC_ERRORS.FAILED_DEFAULT` / `SYNC_ERRORS.PENDING`); optimistic doc patch `{ hasPlan: true, plan: nextPlan, hasProfile: false }` (preserving `profile` and `workouts`); calls `firestoreService.saveUserData(uid, { plan: nextPlan })`; returns `nextPlan`; rolls back cleanly on failure and rethrows.
   - `resetProgram()`: guarded (`SYNC_ERRORS.FAILED_RESET` / `SYNC_ERRORS.PENDING`); optimistic doc patch `{ hasPlan: true, plan: null, hasProfile: true, profile: null }` (preserving `workouts`); calls `firestoreService.resetUserProgram(uid)`; rolls back cleanly on failure and rethrows.
   - `addWorkout(workoutPayload)`: guarded (`SYNC_ERRORS.FAILED_DEFAULT` / `SYNC_ERRORS.PENDING`).
     - When logged out (`!uid`): normalizes with `buildLocalWorkoutEntry(\`local-${Date.now()}-${seq}\`, workoutPayload, new Date().toISOString())`, appends to local `workouts`, returns `localEntry`.
     - When logged in (`uid`): forwards `workoutPayload` verbatim (unmutated) to `await firestoreService.addWorkout(writeUid, workoutPayload)`. Does **not** insert a temp-ID entry before Firestore resolves. When it resolves in the same session epoch & uid, updates `workouts` via `upsertWorkoutById(prev.workouts, savedEntry)` and returns `savedEntry`. On rejection, leaves `workouts` untouched and rethrows.
   - `deleteAll()`: rejects with `SYNC_ERRORS.DELETE_REQUIRES_UID` if `!uid`; bypasses `"loading"` and `"error"` sync guards; increments `activeDeleteCountRef` while pending (non-optimistic — does not clear state before resolve); on resolve in same session epoch & uid, increments `sessionEpochRef`, disposes active listeners, resets `docSyncRef`, sets `{ ownerUid: writeUid, profile: null, plan: null, workouts: EMPTY_WORKOUTS }`, and returns `DeleteUserDataResult`; on failure, decrements `activeDeleteCountRef`, preserves state & listeners, and rethrows.
   - `clearLocalData()`: increments `sessionEpochRef`, disposes active listeners, resets `docSyncRef`, sets `dataState` to `EMPTY_DATA_STATE`, with zero Firestore calls.

---

## 5. Acceptance Criteria

1. **Module split, retirement & TypeScript compliance:**
   - `src/hooks/userDataState.ts`, `src/hooks/userDataSubscription.ts`, and `src/hooks/useUserData.ts` exist, each concise and single-purpose (~130–220 LOC); `src/hooks/useUserData.js` and `src/services/firebase/legacyHistoryMigration.ts` are deleted.
   - `src/services/firebase/firestoreServices.ts` exports the exact **8 canonical `firestoreService` methods** with no `migrateLegacyHistory`, `buildMigrationWorkoutId`, or `legacyHistoryMigrationService` exports.
   - Zero `any`, valid `isolatedModules: true` (`import type` / `export type`), and `npm run typecheck`, `npx eslint src api tests`, `npm test`, and `npm run build` all exit 0.
2. **Exact 12-key contract & zero persisted schema changes:**
   - `useUserData` returns the exact 12 canonical keys (`profile`, `plan`, `workouts`, `status`, `error`, `retrySync`, `savePlan`, `updatePlan`, `addWorkout`, `resetProgram`, `deleteAll`, `clearLocalData`) with no legacy aliases.
   - `src/App.test.jsx` passes with only the 1-line unused `migrateLegacyHistory` mock key removed.
3. **Sync lifecycle & pre-login bootstrap (no runtime legacy migration):**
   - Logged-out hook starts `status: "ready"`, `error: null`, zero Firestore calls, `retrySync` is a no-op, and local writes work in memory.
   - Signed-in hook starts `status: "loading"`, attaches `subscribeUserData` then immediately attaches `subscribeWorkouts` upon the initial user snapshot (even if an existing Firestore user doc contains an untouched legacy `history` field), hydrates to `status: "ready"`, and calls the latest `onSyncComplete(hasPlan)` once without resubscribing on `onSyncComplete` or same-UID `user` identity changes.
   - Pre-login local `plan`/`profile` (excluding local workouts) bootstraps once when cloud is empty, retries cleanly via `retrySync()` after failure, and never leaks across `userA -> userB` account switches.
4. **Error vs. loading distinction & recovery:**
   - Initial, bootstrap, synchronous-registration, and mid-session listener errors transition to `status: "error"` with the `Error` exposed (never masked as `"loading"`), tear down all active listeners, block sync-guarded writes with operation-specific messages, and recover cleanly via `retrySync()` (`error -> loading (error: null) -> ready`).
   - Mid-session errors preserve previously hydrated data and do not re-invoke `onSyncComplete`.
5. **Mutations & simplified workout writes:**
   - `savePlan`, `updatePlan`, and `resetProgram` update optimistically while preserving untouched slices, resolve with expected values, and roll back to the latest committed cloud baseline on failure.
   - `addWorkout` performs a straightforward awaited cloud write (no temp-ID optimistic entry before Firestore resolves), forwards payloads verbatim without mutation, deduplicates cleanly by real Firestore `id` whether `onWorkoutsSnap` echoes before or after resolve, and leaves state untouched on failure.
   - `deleteAll` bypasses sync guards, avoids partial-deletion flicker while pending, preserves state/listeners on failure, and clears state + tears down listeners on resolve.
   - `clearLocalData` clears local state and tears down listeners with zero Firestore calls.
6. **Session & listener isolation:**
   - Unmount, logout (`user -> null`), same-UID re-login (`user -> null -> user`), account switch (`userA -> userB`), `retrySync()`, `deleteAll()` resolve, and `clearLocalData()` tear down listeners cleanly (idempotently) and ignore late snapshots and late write settlements (both resolve and reject).
7. **Lean tests & Phase 2 completion:**
   - `src/hooks/useUserData.test.jsx` is deleted and replaced by `src/hooks/userDataState.test.ts` (~120–160 LOC) and `src/hooks/useUserData.test.ts` (~300–380 LOC), with no temp-ID, internal ref, or legacy-migration assertions.
   - `src/services/firebase/firestoreServices.test.js` reflects the retired `legacyHistoryMigration.ts` module and exact 8 canonical `firestoreService` methods.
   - `MODULARIZATION_TS_PLAN.md` reflects Phase 2 as `Done`.

---

## 6. Stage 3 (`tester`) Red-Before-Green Test Plan

Apply the test changes in Stage 3 BEFORE Stage 4 (`implementer`) runs:

1. **Create `src/hooks/userDataState.test.ts` (Node environment — no jsdom comment):**
   - Imports pure exports from `./userDataState`. *(Deterministic RED before Stage 4 because `userDataState.ts` does not exist yet.)*
   - Covers:
     - `docSyncState` transitions: initial state, `enqueueDocPatch` + `commitDocPatch`, `rollbackDocPatch`, live `applyCommittedDocSnapshot` during a pending patch (untouched field updates immediately, rollback restores live baseline), and overlapping patches (`#1` fails while `#2` pending keeps `#2`; `#2` commits before `#1` settles keeps `#2`).
     - `upsertWorkoutById`: appends new entry, replaces matching `id` in place without duplicating or mutating input.
     - `buildLocalWorkoutEntry`: normalizes flat payloads, legacy nested `workout` payloads, and missing/invalid fields using `it.each(...)`.
     - `assertReadyForCloudWrite`: `it.each(...)` table covering logged-out no-op, `"ready"` no-op, `"loading"` pending error, and `"error"` default + operation-specific messages.
     - `toError`: preserves `Error` instances by reference and wraps non-Error values.

2. **Delete `src/hooks/useUserData.test.jsx` and create `src/hooks/useUserData.test.ts` (`// @vitest-environment jsdom`):**
   - **File existence check:** Uses `existsSync` from `"node:fs"`, `dirname` + `resolve` from `"node:path"`, and `fileURLToPath` from `"node:url"` (NEVER `existsSync(new URL(...))`, which fails under jsdom's global `URL`) to assert `useUserData.ts`, `userDataState.ts`, and `userDataSubscription.ts` exist and `useUserData.js` does not exist. *(Deterministic RED against current `useUserData.js`.)*
   - **Behavioral hook tests (~300–380 LOC total using compact harness + `it.each`):**
     - Logged-out initial state & exact 12 canonical keys (no legacy aliases, `retrySync` no-op, logged-out local `savePlan` / `updatePlan` / `addWorkout` / `resetProgram`).
     - Cloud sync happy path (`loading -> ready`, strict `subscribeUserData -> subscribeWorkouts` order, attaches `subscribeWorkouts` directly even if cloud doc contains a legacy `history` array, latest `onSyncComplete` called once, no resubscribe on `onSyncComplete` or same-UID user identity changes, reload after Reset Program preserves workouts).
     - Pre-login bootstrap saves local `plan`/`profile` once on empty cloud, retries cleanly via `retrySync()` after failure, and never leaks on `userA -> userB` switch.
     - Sync guards (`it.each` over `savePlan`, `updatePlan`, `addWorkout`, `resetProgram` for both `"loading"` and `"error"` states -> exact messages, zero Firestore calls, unchanged state).
     - Optimistic doc mutations (`savePlan`, `updatePlan`, `resetProgram`): immediate optimistic state preserving untouched slices, live snapshot reconciliation + rollback on failure.
     - Simplified awaited `addWorkout`: **does NOT add a temp/optimistic entry to `workouts` while pending** *(deterministic RED against current `useUserData.js`)*, forwards payload verbatim, deduplicates by real Firestore `id` whether `onWorkoutsSnap` echoes before or after resolve, and leaves `workouts` unchanged on failure.
     - `deleteAll` & `clearLocalData`: logged-out rejection, bypasses `"loading"`/`"error"` guards, suppresses partial-deletion flicker while pending, preserves state/listeners on failure, clears state & tears down listeners on resolve; `clearLocalData` clears locally with zero Firestore calls.
     - Live multi-device updates, initial/mid-session/synchronous listener errors (`error` never masked as `loading`), `retrySync` recovery, and session isolation across unmount, logout, same-UID re-login, account switch, `retrySync`, `deleteAll` resolve, and `clearLocalData` (teardown called once + late snapshots and late write settlements ignored).

3. **Update `src/services/firebase/firestoreServices.test.js`:**
   - Assert `["firestoreServices.ts", "profilePlanService.ts", "workoutHistoryService.ts", "accountDataService.ts"]` exist and both `firestoreServices.js` and `legacyHistoryMigration.ts` do **NOT** exist. *(Deterministic RED before Stage 4 because `legacyHistoryMigration.ts` still exists.)*
   - Assert `legacyHistoryMigrationService`, `migrateLegacyHistory`, and `buildMigrationWorkoutId` are `undefined`, and `Object.keys(firestoreService).sort()` equals the exact **8 canonical methods**. *(Deterministic RED before Stage 4.)*
   - Remove the `buildMigrationWorkoutId` test, the `migrateLegacyHistory` rows in the missing-`userId` and error-rethrow `it.each` tables, the 4 `migrateLegacyHistory` tests, and unused `deleteField`/`workoutOps` helpers (retain `FakeFieldValue` used by the `stripUndefined` sentinel test).

4. **Update `src/App.test.jsx`:**
   - Remove the single unused `migrateLegacyHistory: vi.fn(),` property from `firestoreServiceMock` (line 23).
