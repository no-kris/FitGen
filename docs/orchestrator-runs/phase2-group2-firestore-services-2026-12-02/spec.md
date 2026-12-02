# Spec: Phase 2, Group 2 — Modularize & Type Firestore Services + Trim Tests (Revised)

**Run ID:** `phase2-group2-firestore-services-2026-12-02`
**Plan reference:** `MODULARIZATION_TS_PLAN.md` — Phase 2 (Firestore services split + `firestoreServices.test.js` trim)
**Revision:** Incorporates user refinement to extract `migrateLegacyHistory` (and its migration-only helpers) into a dedicated `legacyHistoryMigration.ts` module and break down `migrateLegacyHistory` into small, focused helper functions while keeping the rest of `workoutHistoryService.ts`, `profilePlanService.ts`, and `accountDataService.ts` intact.
**Scope boundary:** Firebase Firestore service layer (`src/services/firebase/`) and its colocated unit test only. `src/hooks/useUserData.js`, `src/context/`, and UI screens are strictly out of scope (Phase 2 Groups 3–4).
**Styler required:** No — zero UI, JSX, or CSS changes.

---

## 1. Objective & Invariants

1. Split the Firestore service layer into four focused, lightweight TypeScript modules plus a thin `firestoreServices.ts` barrel using existing domain types from `src/types/`:
   - `profilePlanService.ts` — `users/{uid}` reads, writes, subscriptions, `COLLECTIONS`, `BATCH_LIMIT`, `stripUndefined` (already implemented; keep unchanged).
   - `workoutHistoryService.ts` — `normalizeWorkoutEntry`, `addWorkout`, `getWorkouts`, `subscribeWorkouts` (remove only migration code; keep everything else in this file as-is).
   - `legacyHistoryMigration.ts` — dedicated legacy-history migration module containing `migrateLegacyHistory` (broken down into small, single-purpose helper functions), `buildMigrationWorkoutId`, `sanitizeIdPart`, and `legacyHistoryMigrationService`.
   - `accountDataService.ts` — `resetUserProgram`, `deleteUserData` (already implemented; keep unchanged).
   - `firestoreServices.ts` — thin barrel re-exporting all sub-services, helpers, constants, types, and the exact 9-method `firestoreService`.
2. Preserve **100% behavioral parity** and **zero Firestore persisted data-shape changes** (`users/{uid}` and `users/{uid}/workouts/{id}`).
3. Preserve the exact error-propagation contract so upstream callers (`useUserData` and UI screens) always distinguish **loading/pending** from **failed (`error` with retry)**:
   - Every async Firestore method catches, logs via `console.error`, and rethrows the original error unchanged (never swallows errors or returns fallback data on failure).
   - Both real-time subscription methods throw synchronously on invalid `userId` or non-function `onData` (preventing stuck loading states) and forward Firestore snapshot errors to `onError(error)` when provided without throwing if `onError` is omitted.
4. Keep `src/services/firebase/firestoreServices.test.js` lean (~320–330 LOC, down from 1,338 LOC) with a clean Stage 3 TDD Red Proof against the current working tree and zero post-Stage-3 test edits.

---

## 2. File Manifest

### Full Phase 2 Group 2 Deliverable vs. Remaining Refinement Delta

| Status / Action | Path | Purpose |
|---|---|---|
| **Keep unchanged** (already created) | `src/services/firebase/profilePlanService.ts` (145 LOC) | `COLLECTIONS`, `BATCH_LIMIT`, `stripUndefined`, `saveUserData`, `getUserData`, `subscribeUserData`, `profilePlanService`, and user-doc types |
| **Modify** | `src/services/firebase/workoutHistoryService.ts` (306 → ~185 LOC) | Keep `normalizeWorkoutEntry`, `addWorkout`, `getWorkouts`, `subscribeWorkouts`, and `workoutHistoryService` intact; remove only migration code (`migrateLegacyHistory`, `buildMigrationWorkoutId`, `sanitizeIdPart`, `MigrateLegacyHistoryResult`, and unused Firestore imports `doc`, `writeBatch`, `deleteField`, `BATCH_LIMIT`) |
| **Create** | `src/services/firebase/legacyHistoryMigration.ts` (~125 LOC) | Dedicated migration module: `buildMigrationWorkoutId`, `migrateLegacyHistory` (decomposed into focused helpers), `legacyHistoryMigrationService`, `MigrateLegacyHistoryResult`, `LegacyHistoryMigrationService` |
| **Keep unchanged** (already created) | `src/services/firebase/accountDataService.ts` (80 LOC) | `resetUserProgram`, `deleteUserData`, `accountDataService`, and account-deletion result types |
| **Modify** | `src/services/firebase/firestoreServices.ts` (~75 LOC) | Thin barrel updated to re-export migration exports + `legacyHistoryMigrationService` from `./legacyHistoryMigration` and wire `firestoreService.migrateLegacyHistory` from `legacyHistoryMigrationService` |
| **Already deleted** | `src/services/firebase/firestoreServices.js` | Replaced by `src/services/firebase/firestoreServices.ts` |
| **Modify** | `src/services/firebase/firestoreServices.test.js` (~320–330 LOC) | Minimal updates to assert `legacyHistoryMigration.ts`, `legacyHistoryMigrationService`, and `workoutHistoryService`'s 3-method surface (clean Stage 3 Red Proof) plus compact invalid-entry migration coverage |

### Consumer Import Audit (No Other Files Modified)

All existing consumers import `firestoreServices` without an explicit `.js` extension and require zero edits:
- `src/hooks/useUserData.js`: `import { firestoreService } from "../services/firebase/firestoreServices";`
- `src/hooks/useUserData.test.jsx`: `vi.mock("../services/firebase/firestoreServices", ...)`
- `src/App.test.jsx`: `vi.mock("./services/firebase/firestoreServices", ...)`
- `src/services/firebase/firestoreServices.test.js`: `import * as firestoreModule from "./firestoreServices";`

### Strictly Acyclic Module Dependency Graph

```text
firebaseHelper.ts ──┬──> profilePlanService.ts
                    ├──> workoutHistoryService.ts  ──> profilePlanService.ts
                    ├──> legacyHistoryMigration.ts ──> { profilePlanService.ts, workoutHistoryService.ts }
                    └──> accountDataService.ts     ──> profilePlanService.ts

firestoreServices.ts ──> { profilePlanService.ts, workoutHistoryService.ts, legacyHistoryMigration.ts, accountDataService.ts }
```

`workoutHistoryService.ts` MUST NOT import `legacyHistoryMigration.ts`; `legacyHistoryMigration.ts` imports `normalizeWorkoutEntry` from `./workoutHistoryService`, keeping the dependency graph strictly acyclic.

---

## 3. Firestore Collection Schema (Unchanged)

| Collection / Document Path | Fields | Notes |
|---|---|---|
| `users/{uid}` | `profile?: UserProfile \| null`, `plan?: WorkoutPlan \| null`, `updatedAt?: string` (ISO-8601), legacy `history?: unknown[]` (read-only during migration, removed via `deleteField()`) | Writes via `saveUserData` always strip `undefined`, omit `history`/`workouts`, stamp `updatedAt`, and use `{ merge: true }`. `resetUserProgram` merges `{ plan: null, profile: null, updatedAt }`. |
| `users/{uid}/workouts/{id}` | Canonical 7-field `WorkoutLogPayload`: `weekNumber: number`, `dayNumber: number \| null`, `dayName: string`, `focus: string`, `logs: ExerciseLog[]`, `duration: number`, `completedAt: string` | Queries always order by `orderBy("completedAt", "asc")`. Returned entries attach `{ id: doc.id, ...data }` (`WorkoutLogEntry`). Legacy migration writes deterministic IDs `migrated-w{week}-{day}-{dateOrIdx}`. |

---

## 4. Module Contracts, Types & Behavioral Specifications

Follow lightweight TypeScript conventions from `src/services/firebase/authServices.ts` and `src/services/storage/activeWorkoutStore.ts`: plain `interface`/`type` declarations, reusing `UserProfile`, `WorkoutPlan`, `ExerciseLog`, `WorkoutLogPayload`, and `WorkoutLogEntry` from `../../types`, and `DocumentReference` / `FirestoreError` / `Unsubscribe` / `WriteBatch` from `firebase/firestore`.

### 4.1 `src/services/firebase/profilePlanService.ts` (Unchanged)

Retains exact current exports and behavior (145 LOC):
- `COLLECTIONS` (`{ USERS: "users", WORKOUTS: "workouts" } as const`), `BATCH_LIMIT` (`450`)
- Types: `UserDocument`, `UserDataWriteInput`, `FirestoreErrorCallback`, `UserDataCallback`, `ProfilePlanService`
- Functions & service: `stripUndefined`, `saveUserData`, `getUserData`, `subscribeUserData`, `profilePlanService`

---

### 4.2 `src/services/firebase/workoutHistoryService.ts` (Migration Removed, Rest Intact)

Keep `normalizeWorkoutEntry`, `addWorkout`, `getWorkouts`, and `subscribeWorkouts` **unchanged in place**. Remove only the migration code moved to `legacyHistoryMigration.ts` and clean up unused imports (`doc`, `writeBatch`, `deleteField`, `BATCH_LIMIT`).

**Exports:**
- Types: `RawNestedWorkout`, `RawWorkoutInput`, `WorkoutsCallback`, and updated `WorkoutHistoryService`:
  ```ts
  export interface WorkoutHistoryService {
    addWorkout: (
      userId: string,
      workoutData: RawWorkoutInput | WorkoutLogPayload
    ) => Promise<WorkoutLogEntry>;
    getWorkouts: (userId: string) => Promise<WorkoutLogEntry[]>;
    subscribeWorkouts: (
      userId: string,
      onData: WorkoutsCallback,
      onError?: FirestoreErrorCallback
    ) => Unsubscribe;
  }
  ```
- Functions & service object:
  - `normalizeWorkoutEntry(rawEntry: RawWorkoutInput | unknown, fallbackCompletedAt = ""): WorkoutLogPayload` (unchanged)
  - `addWorkout(userId: string, workoutData: RawWorkoutInput | WorkoutLogPayload): Promise<WorkoutLogEntry>` (unchanged)
  - `getWorkouts(userId: string): Promise<WorkoutLogEntry[]>` (unchanged)
  - `subscribeWorkouts(userId: string, onData: WorkoutsCallback, onError?: FirestoreErrorCallback): Unsubscribe` (unchanged)
  - `export const workoutHistoryService: WorkoutHistoryService = { addWorkout, getWorkouts, subscribeWorkouts };`

---

### 4.3 `src/services/firebase/legacyHistoryMigration.ts` (New Dedicated Module)

**Imports:**
- `doc`, `writeBatch`, `deleteField`, `type DocumentReference`, `type WriteBatch` from `"firebase/firestore"`
- `db` from `"./firebaseHelper"`
- `COLLECTIONS`, `BATCH_LIMIT` from `"./profilePlanService"`
- `normalizeWorkoutEntry` from `"./workoutHistoryService"`
- `type WorkoutLogPayload` from `"../../types"`

**Public Exports:**
- Types:
  ```ts
  export interface MigrateLegacyHistoryResult {
    migratedCount: number;
  }

  export interface LegacyHistoryMigrationService {
    migrateLegacyHistory: (
      userId: string,
      legacyHistory: unknown
    ) => Promise<MigrateLegacyHistoryResult>;
  }
  ```
- `export function buildMigrationWorkoutId(normalizedEntry: Partial<WorkoutLogPayload> | null | undefined, index = 0): string`
  - Format: `` `migrated-w${weekPart}-${dayPart}-${datePart}` `` where:
    - `weekPart = normalizedEntry?.weekNumber ?? 0`
    - `dayPart = normalizedEntry?.dayNumber != null ? \`d\${normalizedEntry.dayNumber}\` : sanitizeIdPart((normalizedEntry?.dayName || "day").toLowerCase())`
    - `datePart = normalizedEntry?.completedAt ? sanitizeIdPart(normalizedEntry.completedAt) : \`idx\${index}\``
- `export async function migrateLegacyHistory(userId: string, legacyHistory: unknown): Promise<MigrateLegacyHistoryResult>`
- `export const legacyHistoryMigrationService: LegacyHistoryMigrationService = { migrateLegacyHistory };`

**Internal Helper Decomposition (required inside `legacyHistoryMigration.ts`):**

Break `migrateLegacyHistory` down into small, single-purpose private helpers (~5–20 LOC each) so the main orchestration function reads linearly in ~25–30 LOC:

1. `interface IndexedLegacyEntry { entry: unknown; index: number; }`
2. `function sanitizeIdPart(str: unknown): string`
   - Replaces `/[^a-zA-Z0-9-]/g` with `"_"`.
3. `function collectValidLegacyEntries(legacyHistory: unknown[]): IndexedLegacyEntry[]`
   - Filters entries where `entry && typeof entry === "object" && !Array.isArray(entry)`, preserving each entry's original array `index` so dateless migration IDs stay deterministic.
4. `function chunkLegacyEntries(entries: IndexedLegacyEntry[], chunkSize: number): IndexedLegacyEntry[][]`
   - Splits `entries` into sequential slices of at most `chunkSize` (`BATCH_LIMIT = 450`).
5. `function queueDeleteLegacyHistoryField(batch: WriteBatch, userRef: DocumentReference): void`
   - Calls `batch.set(userRef, { history: deleteField(), updatedAt: new Date().toISOString() }, { merge: true })`.
6. `async function clearEmptyLegacyHistory(userRef: DocumentReference): Promise<void>`
   - Creates a batch via `writeBatch(db)`, calls `queueDeleteLegacyHistoryField(batch, userRef)`, and awaits `batch.commit()`.
7. `async function commitMigrationChunk(userId: string, userRef: DocumentReference, chunk: IndexedLegacyEntry[], isFinalChunk: boolean): Promise<void>`
   - Creates a batch via `writeBatch(db)`.
   - For each `{ entry, index }` in `chunk`: normalizes via `normalizeWorkoutEntry(entry)`, computes `docId = buildMigrationWorkoutId(normalized, index)`, builds `doc(db, COLLECTIONS.USERS, userId, COLLECTIONS.WORKOUTS, docId)`, and calls `batch.set(workoutRef, normalized)`.
   - When `isFinalChunk` is `true`, calls `queueDeleteLegacyHistoryField(batch, userRef)`.
   - Awaits `batch.commit()`.

**Orchestration behavior in `migrateLegacyHistory` (100% parity):**
- Guard: `if (!userId) { throw new Error("User ID is required to migrate workout history."); }` (before any Firestore call).
- Non-array guard: `if (!Array.isArray(legacyHistory)) { return { migratedCount: 0 }; }` (zero writes).
- `try`:
  - `userRef = doc(db, COLLECTIONS.USERS, userId)`
  - `validEntries = collectValidLegacyEntries(legacyHistory)`
  - If `validEntries.length === 0`, awaits `clearEmptyLegacyHistory(userRef)` and returns `{ migratedCount: 0 }`.
  - Chunks `validEntries` via `chunkLegacyEntries(validEntries, BATCH_LIMIT)` and commits each chunk sequentially with `await commitMigrationChunk(userId, userRef, chunks[chunkIdx], chunkIdx === chunks.length - 1)`.
  - Returns `{ migratedCount: validEntries.length }`.
- `catch (error)`: `console.error("Error migrating legacy history:", error); throw error;`.

---

### 4.4 `src/services/firebase/accountDataService.ts` (Unchanged)

Retains exact current exports and behavior (80 LOC):
- Types: `DeleteUserDataResult`, `AccountDataService`
- Functions & service: `resetUserProgram`, `deleteUserData`, `accountDataService`

---

### 4.5 `src/services/firebase/firestoreServices.ts` (Updated Thin Barrel)

- Re-exports runtime values and types from all four focused modules:
  - From `./profilePlanService`: `COLLECTIONS`, `stripUndefined`, `profilePlanService`, `saveUserData`, `getUserData`, `subscribeUserData`, plus exported types.
  - From `./workoutHistoryService`: `normalizeWorkoutEntry`, `workoutHistoryService`, `addWorkout`, `getWorkouts`, `subscribeWorkouts`, plus exported types.
  - From `./legacyHistoryMigration`: `buildMigrationWorkoutId`, `migrateLegacyHistory`, `legacyHistoryMigrationService`, plus `type MigrateLegacyHistoryResult`, `type LegacyHistoryMigrationService`.
  - From `./accountDataService`: `accountDataService`, `resetUserProgram`, `deleteUserData`, plus exported types.
- Exports:
  ```ts
  export interface FirestoreService
    extends ProfilePlanService,
      WorkoutHistoryService,
      LegacyHistoryMigrationService,
      AccountDataService {}

  export const firestoreService: FirestoreService = {
    saveUserData: profilePlanService.saveUserData,
    getUserData: profilePlanService.getUserData,
    subscribeUserData: profilePlanService.subscribeUserData,
    addWorkout: workoutHistoryService.addWorkout,
    getWorkouts: workoutHistoryService.getWorkouts,
    subscribeWorkouts: workoutHistoryService.subscribeWorkouts,
    migrateLegacyHistory: legacyHistoryMigrationService.migrateLegacyHistory,
    resetUserProgram: accountDataService.resetUserProgram,
    deleteUserData: accountDataService.deleteUserData,
  };
  ```
- `firestoreService` MUST expose **only** these 9 canonical keys (never `clearUserData`).

---

## 5. Test Plan & Updated Stage 3 TDD Red Proof

Update `src/services/firebase/firestoreServices.test.js` minimally (currently 320 LOC; keep at **~320–335 LOC**, default Node Vitest environment).

### 5.1 Stage 3 TDD Red Proof Mechanism (Zero Post-Stage-3 Test Edits)

Keep the single top-level import `import * as firestoreModule from "./firestoreServices";` (no static top-level import of not-yet-created `legacyHistoryMigration.ts` so Vite never errors at transform time in Stage 3). Update the two split-contract tests so they **fail cleanly in Stage 3** against the current working tree (where `legacyHistoryMigration.ts` does not exist yet and `workoutHistoryService.ts` still contains `migrateLegacyHistory`) and **pass cleanly in Stage 7** with zero test edits:

1. **Module file split check** (using `existsSync(resolve(currentDir, file))` where `currentDir = dirname(fileURLToPath(import.meta.url))` — never `existsSync(new URL(...))`):
   - Assert `firestoreServices.ts`, `profilePlanService.ts`, `workoutHistoryService.ts`, **`legacyHistoryMigration.ts`**, and `accountDataService.ts` all exist (`true`).
   - Assert `firestoreServices.js` does not exist (`false`).
2. **Barrel & sub-service composition check**:
   - Assert `COLLECTIONS` equals `{ USERS: "users", WORKOUTS: "workouts" }`.
   - Assert all four sub-services (`profilePlanService`, `workoutHistoryService`, **`legacyHistoryMigrationService`**, `accountDataService`) are exported from `./firestoreServices`.
   - Assert `Object.keys(firestoreModule.workoutHistoryService).sort()` equals `["addWorkout", "getWorkouts", "subscribeWorkouts"]` (proving `migrateLegacyHistory` was extracted out of `workoutHistoryService`).
   - Assert `Object.keys(firestoreModule.legacyHistoryMigrationService)` equals `["migrateLegacyHistory"]`.
   - Assert `firestoreService.clearUserData` is `undefined`, `Object.keys(firestoreService).sort()` equals the exact 9 canonical methods, and each method references its owning sub-service method (`firestoreService.migrateLegacyHistory === firestoreModule.legacyHistoryMigrationService.migrateLegacyHistory`, etc.).

### 5.2 Behavioral Coverage (Preserved + Invalid-Entry Migration Coverage)

Retain all existing behavioral tests in `firestoreServices.test.js` and ensure `migrateLegacyHistory` also covers the extracted `collectValidLegacyEntries` filtering invariant compactly:
- Empty array `[]` and array of only invalid values `[null, "bad", []]` both clear `users/{uid}.history` in 1 batch and return `{ migratedCount: 0 }` (compact `it.each`).
- Mixed array with invalid items (e.g., `[validDated, null, validDateless]`) skips invalid entries, returns `{ migratedCount: 2 }`, and preserves the original array index (`idx2`) for deterministic dateless IDs across repeated runs.
- Non-array input (`null`) -> `{ migratedCount: 0 }`, 0 batches.
- 455 entries -> 2 sequential batches (450 workouts in batch 1 without touching `users/{uid}`, 5 workouts + `history: deleteField()` in batch 2).
- Missing `userId` guard + Firestore `batch.commit` error logging & rethrow (already covered in the compact `it.each` tables).

---

## 6. Acceptance Criteria

1. **Dedicated migration module created & decomposed:** `src/services/firebase/legacyHistoryMigration.ts` exists (~125 LOC), exports `buildMigrationWorkoutId`, `migrateLegacyHistory`, `legacyHistoryMigrationService`, `MigrateLegacyHistoryResult`, and `LegacyHistoryMigrationService`, and breaks `migrateLegacyHistory` down into small, readable helper functions (`sanitizeIdPart`, `collectValidLegacyEntries`, `chunkLegacyEntries`, `queueDeleteLegacyHistoryField`, `clearEmptyLegacyHistory`, `commitMigrationChunk`).
2. **Scoped change to `workoutHistoryService.ts`:** Only migration code and its now-unused imports are removed from `src/services/firebase/workoutHistoryService.ts` (~185 LOC); `normalizeWorkoutEntry`, `addWorkout`, `getWorkouts`, and `subscribeWorkouts` remain intact. `profilePlanService.ts` and `accountDataService.ts` remain untouched.
3. **Strictly acyclic graph & full backwards compatibility:** `workoutHistoryService.ts` has zero import from `legacyHistoryMigration.ts`. `firestoreServices.ts` re-exports all helpers, all four sub-services, all public types, and the exact 9-method `firestoreService` (no `clearUserData`). Existing consumers (`useUserData.js`, `useUserData.test.jsx`, `App.test.jsx`) pass with zero edits.
4. **Zero behavioral or schema drift:** Exact error messages, `console.error` prefixes + rethrow, deterministic migration IDs, 450-op batch chunking, and Firestore document schemas (`users/{uid}` and `users/{uid}/workouts/{id}`) are preserved 1:1.
5. **Clean Red Proof & lean suite:** `src/services/firebase/firestoreServices.test.js` (~320–335 LOC) fails cleanly in Stage 3 against the pre-refinement working tree and passes cleanly in Stage 7 without post-Stage-3 edits.
6. **Quality gates green:** `npx eslint src api tests`, `npm run typecheck`, `npm test`, and `npm run build` all exit 0.
