---
status: active
updated: 2026-12-04
source: decided
---

# ADR-005: Shared Edge-Safe Helpers & Feature-First Layout

## Context

Pure parsers and normalizers (`parseRestSeconds`, `parseSetsCount`, `normalizeProfileText`, `formatRetryWait`, `isPlainObject`, `normalizeWeekday`) were previously duplicated between `src/` and `api/`, causing subtle drift. UI screens were also split between `src/components/screens/` and `src/features/`, while onboarding-only steps lived inside generic `src/components/ui/`.

## Decision

1. **Single source of truth for cross-boundary helpers (`src/shared/`):** Pure helpers used by both client (`src/`) and Vercel Edge functions (`api/`) live in zero-import, Edge-safe `src/shared/*.ts` modules (with thin `src/utils/` re-exports where client callers already imported them). Client-only pure helpers live in `src/utils/*.ts` (e.g., `getErrorMessage.ts`).
2. **Feature-first UI layout:** Domain screens and feature-specific subcomponents live under `src/features/<domain>/` (`auth`, `dashboard`, `logs`, `onboarding`, `profile`, `workout`). `src/components/ui/` stays strictly domain-agnostic primitives (`Button`, `Modal`, `NavIcon`, `TextInput`, `Toast`, `ToastProvider`); `src/components/screens/` is retired.

## Alternatives Rejected

- **Keeping separate client and server copies of parsers:** Rejected after client/server parsing drift caused validation mismatches.
- **Creating a separate npm workspace package for shared code:** Rejected as overkill when Vercel Edge and Vite both bundle relative `src/shared/*.ts` imports directly.

## Consequences

- Any module placed in `src/shared/` must remain pure, zero-import, and Edge-runtime compatible.
- New screens belong under `src/features/<domain>/`, not `src/components/screens/` or `src/components/ui/`.
