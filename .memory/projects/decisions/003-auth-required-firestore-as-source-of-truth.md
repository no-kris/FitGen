---
status: active
updated: 2026-12-04
source: decided
---

# ADR-003: Auth-Required Firestore Source of Truth

## Context

Supporting both anonymous/guest local state and authenticated cloud sync caused split-brain data bugs, stale-plan overwrites, and complex dual-path reconciliation (including a legacy `users/{uid}.history` array alongside the `users/{uid}/workouts/{id}` subcollection).

## Decision

1. **No guest mode:** Users must sign in with a non-anonymous Firebase Auth account; all Firestore writes require an authenticated `user`.
2. **Firestore is the sole source of truth:** `useUserData` subscribes to `users/{uid}` and `users/{uid}/workouts/{id}` via real-time `onSnapshot` listeners and exposes one canonical `DataContext` shape (`profile`, `plan`, `workouts`, `status`, `error`). Legacy `userData` / `isSynced` / `syncError` compatibility aliases and runtime `users/{uid}.history` migration were retired.
3. **Scoped `localStorage` usage:** `localStorage` is accessed only through `src/services/storage/` using versioned keys (`STORAGE_KEYS`, e.g. `fitgen:active:v1`) strictly for active-workout crash recovery, tolerating missing or corrupt JSON safely.

## Alternatives Rejected

- **Offline-first local guest mode with later cloud merge:** Rejected due to conflict-resolution complexity and data-loss edge cases on account switch.
- **Keeping dual `DataContext` aliases indefinitely:** Rejected because mixed consumers hid null/sync bugs and bloated tests.

## Consequences

- Persisted Firestore and `localStorage` shapes are treated as stable contracts typed in `src/types/`; changes require an explicit migration plan.
- Account deletion must remove Firestore documents before deleting the Firebase Auth user so security rules permit cleanup.
