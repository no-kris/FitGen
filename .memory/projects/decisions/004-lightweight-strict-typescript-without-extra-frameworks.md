---
status: active
updated: 2026-12-04
source: decided
---

# ADR-004: Strict Lightweight TypeScript Without Extra Frameworks

## Context

The app outgrew untyped JavaScript files (several hooks and API helpers exceeded 300–900 LOC), but adopting heavy state libraries, a router, Tailwind, or type-gymnastics would add churn and collide with the existing custom CSS system (`1rem = 10px`).

## Decision

1. **Strict, lightweight TypeScript:** All production code in `src/` and `api/` is `.ts`/`.tsx` checked under `tsconfig.json` with `"strict": true`, `"noEmit": true`, and no `allowJs`. Prefer plain `interface` and `type` declarations in `src/types/`; avoid deep generics, `any`, and over-typed test mocks. Legacy `*.test.js` suites may migrate opportunistically since Vitest handles mixed JS/TS suites cleanly.
2. **Surgical `useReducer`, plain `useState` elsewhere:** Use `useReducer` only when multiple fields transition together on named domain events (e.g. `src/features/workout/workoutSessionReducer.ts`). Keep `useState` for independent toggles and form fields.
3. **Split React contexts, no external state/routing/CSS frameworks:** Keep `<ToastProvider>` -> `AuthContext` -> `DataContext`, register views in `src/views.ts` (`VIEWS` / `VIEW_REGISTRY`), and style exclusively via global CSS tokens in `src/css/`.

## Alternatives Rejected

- **Big-bang TypeScript rewrite:** Rejected in favor of incremental phases (`allowJs: true` -> strict) keeping tests green at every commit.
- **Redux/Zustand, React Router, Tailwind, path aliases:** Rejected as unnecessary indirection and (for Tailwind) class-name collisions with `src/css/utils.css`.

## Consequences

- New production files in `src/` and `api/` must be `.ts`/`.tsx` and pass `npm run typecheck` (`tsc --noEmit`) under `strict: true`.
- Do not introduce a router, path aliases, state library, or CSS framework without a new ADR.
