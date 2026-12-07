---
status: active
updated: 2026-12-02
source: decided
---

# Testing Standards - fit-gen-v2

`coding-standards.md` owns everything except testing; this file owns testing.
`MUST` = required; `SHOULD` = deviate only with a reason in the PR description.

## Stack

- **Vitest 5** for everything, with **@testing-library/react** and **jsdom** installed. No Jest, no Enzyme, no snapshot testing.
- `npm test` runs the suite once; `npm run test:watch` watches.
- `vitest.config.js` includes `src/**/*.test.{js,jsx,ts,tsx}`, `api/**/*.test.{js,jsx,ts,tsx}`, `tests/**/*.test.{js,jsx,ts,tsx}`, `mcp/**/*.test.{js,jsx,ts,tsx}`, and `scripts/**/*.test.{js,jsx,ts,tsx}` (never `ios/` or `android/`).
- Firestore rules tests use **@firebase/rules-unit-testing** with the emulator, behind `npm run test:rules` (when configured). They are the only tests that start a service.

## Layout

- **Client & helper tests — colocate:** `parseRestSeconds.js` -> `parseRestSeconds.test.js` (or `.ts` -> `.test.ts`), `WorkoutCard.jsx` -> `WorkoutCard.test.jsx` (or `.tsx` -> `.test.tsx`). No `__tests__` directory.
- **API tests — place under `tests/api/`:** NEVER create a non-`_` `*.test.*` file directly inside `api/` (Vercel deploys non-`_` files in `api/` as serverless functions). Keep all API handler and helper tests under `tests/api/`.
- `describe` names the unit, `it` names the behavior in plain language: `it("rounds a range up to the longer rest")`.
- Shared fixtures live in a `*.fixtures.js` / `*.fixtures.ts` beside the tests that use them. Build them from compact factories, not copies of real plan data.

## Lean & proportional suites

- **Proportional to the spec:** Write the smallest set of behavioral tests that proves each testable acceptance criterion (~1–2 focused cases per AC: happy path + key failure, edge, or legacy case). Do not invent exhaustive permutation matrices or speculative tests outside the spec.
- **Soft size budget (~300 LOC per test file):** Collapse repetitive cases into `it.each(...)` tables and extract small factory/setup helpers rather than copy-pasting multi-line blocks.
- **Behavior over internals:** Assert observable return values, rendered UI, and boundary calls — never internal state, hook call order, render counts, or redundant spy assertions.

## What to test, in priority order

1. **Pure functions in `src/utils` and `api/_*`** — highest value, no setup: parsers (`parseRestSeconds`, `parseSetsCount`, `extractJsonFromText`), `formatTimer`, prompt builders, and request/plan validators.
2. **Validation and cleaning** — `validatePlan`, `_requestValidation`, and `stripUndefined`. Every field the model or client can omit or mistype gets a case.
3. **Shape migrations** — running a migration twice MUST produce the same result as running it once (idempotency).
4. **Storage keys** — the active-workout key must round-trip week and day, and a corrupt value MUST read as "no saved workout" rather than throw.
5. **Component & hook behavior** — the flows named in a phase's acceptance criteria (disabled while saving, inline error + Retry on failure, double-tap single write, sync guards).
6. **Security rules** — owner allowed, other user denied, anonymous denied.

## What not to test

- Implementation details: internal state, hook call order, private temp ID formats, or that a function was called when its output can be asserted instead.
- Third-party behavior: Firebase SDK internals, React rendering, Vite.
- Whole-screen snapshots. They fail on every style change and prove nothing.
- Anything that needs the real network, a real provider key, or a real Firestore.

## Isolation

- **Model calls**: mock `src/services/api/callModel.ts` at the module boundary (or mock `fetch` in `tests/api/`). NEVER reach the provider. Tests MUST pass offline.
- **Firestore**: unit tests mock the service functions, not the SDK. Only rules tests talk to the emulator.
- **Time**: `vi.useFakeTimers()` for rest countdowns and `vi.setSystemTime()` for `completedAt`. No `await sleep(2000)`.
- **Storage**: jsdom provides `localStorage`; clear it in `beforeEach` and reach it through the storage service, not directly.
- Each test starts from its own state. No order dependence, no shared mutable fixtures.

## Component tests

- Opt into jsdom per file with `// @vitest-environment jsdom` only when DOM or `localStorage` is needed; keep pure-function tests in the default node environment.
- Query by role, label, or text — not by class name or `data-testid`. The query is a free accessibility check.
- Assert what the user sees and which callback fired, not which state variable changed.
- Provide context through the real `AuthContext.Provider`, `DataContext.Provider`, and `ToastProvider` with test values; do not mock the context hooks themselves.
- Icon-only buttons are worth a test that finds them by accessible name — if the test cannot find it, a screen reader cannot either.

## When tests are required

- New or changed parser, validator, migration, or storage key: MUST.
- Bug fix in a pure function: add the failing test first, then the fix.
- Change to the persisted plan/profile/workout shape: MUST cover the old data.
- UI: SHOULD cover the phase's acceptance criteria; the rest is the manual smoke path.
- A happy-path-only test is a gap, not coverage. Name any gap in the `open` field of your `HANDOFF` block.

## CI

When a GitHub Actions workflow is added, it must run on pull requests:

1. `npx eslint src api tests`
2. `npm run typecheck`
3. `npm test`
4. `npm run build`

Rules tests run in their own job because they need the Firebase emulator. A red job blocks the merge; there is no "known failing" allowance.
