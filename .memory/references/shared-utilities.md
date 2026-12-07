---
status: active
updated: 2026-12-04
source: observed
---

# Shared Utilities Reference

Quick lookup of existing pure helpers under `src/utils/` and `src/shared/`. Check this reference before writing a local helper — reuse or extend an existing utility instead of duplicating logic across components or hooks.

## Client Utilities (`src/utils/`)

| Module | Export | Purpose |
| --- | --- | --- |
| `src/utils/getErrorMessage.ts` | `default` & named `getErrorMessage(error: unknown, fallback: string): string` | Extracts a non-blank string `message` from an `Error` or plain `{ message }` object; returns `fallback` otherwise (does not trim non-blank messages). Use this instead of local `getErrorMessage` / `resolveErrorMessage` helpers. |
| `src/utils/formatTimer.ts` | `default formatTimer(time: number): string` | Formats a duration in seconds as `M:SS`. |
| `src/utils/getUserToken.ts` | `default getUserToken(): Promise<string>` | Returns the Firebase Auth ID token for the current authenticated user, throwing if unauthenticated. |
| `src/utils/generateInitialPlan.ts` | `default generateInitialPlan(...)` | Sends structured profile payloads to `/api/generatePlan` via `callModel`. |
| `src/utils/generateNextWeekPlan.ts` | `default generateNextWeekPlan(...)` | Sends structured progression payloads to `/api/generateWeek` via `callModel`. |

*(Note: `src/utils/parseRestSeconds.ts`, `src/utils/parseSetsCount.ts`, and `src/utils/normalizeProfileText.ts` are thin re-exports of `src/shared/`.)*

## Cross-Boundary Shared Helpers (`src/shared/`)

Zero-import, Edge-safe `.ts` modules shared between client (`src/`) and Vercel edge functions (`api/`):

| Module | Exports | Purpose |
| --- | --- | --- |
| `src/shared/validation.ts` | `isPlainObject`, `normalizeWeekday` | Plain-object guard and weekday normalization. |
| `src/shared/parseRestSeconds.ts` | `default` / named `parseRestSeconds` | Parses rest-interval strings into numeric seconds. |
| `src/shared/parseSetsCount.ts` | `default` / named `parseSetsCount` | Parses set-count strings/numbers safely. |
| `src/shared/normalizeProfileText.ts` | `default` / named `normalizeProfileText` | Normalizes user profile text fields. |
| `src/shared/formatRetryWait.ts` | `default` / named `formatRetryWait` | Formats retry wait intervals for user-facing messages. |

## Maintenance

When extracting a new reusable helper into `src/utils/` or `src/shared/`, add a row to the corresponding table above in the same change.
