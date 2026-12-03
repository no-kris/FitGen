# Red Proof — `phase2-group4-useuserdata-ts-2026-12-03`

- **Command:** `npm test` (via `fitgen-dev-tools-tester` `run_tests`)
- **Exit Code:** `1`
- **Test Files:** `3 failed | 49 passed (52)`
- **Tests:** `5 failed | 895 passed (900)` (plus 1 failed suite importing yet-to-be-created `./userDataState`)

## Failing Test Files

- `failed: src/hooks/userDataState.test.ts (1 failed suite — Cannot find module './userDataState')`
- `failed: src/hooks/useUserData.test.ts (3 failed)`
  - `splits useUserData.js into focused TypeScript modules` (`useUserData.ts` does not exist yet)
  - `hydrates strictly subscribeUserData -> subscribeWorkouts (ignoring legacy history), invokes latest onSyncComplete once, and keeps stable subscriptions` (`useUserData.js` still attempts to call removed `firestoreService.migrateLegacyHistory`)
  - `awaits addWorkout without inserting temp entries, forwards payload verbatim, deduplicates by id, and preserves state on failure` (`useUserData.js` still inserts `__optimistic_workout_1` while pending)
- `failed: src/services/firebase/firestoreServices.test.js (2 failed)`
  - `splits firestoreServices.js into focused TypeScript modules and a thin barrel` (`legacyHistoryMigration.ts` still exists)
  - `exports COLLECTIONS, sub-services, and exact 8 canonical firestoreService methods without legacy migration or clearUserData` (`legacyHistoryMigrationService` is still exported)

## Deleted Legacy Test File

- `deleted: src/hooks/useUserData.test.jsx`

## Frozen Test Hashes

```text
frozen:
a07d88a58a702ba9716d3c9092da04c33717be3b  src/hooks/userDataState.test.ts
dbf134c03b90b3f414ff0060e87187e431ca2b5e  src/hooks/useUserData.test.ts
c0741c0062c693f5d7f8b5971fef31fe3ab62e14  src/services/firebase/firestoreServices.test.js
894c9da716b79701057a6d25971214ca0a06780c  src/App.test.jsx
```
