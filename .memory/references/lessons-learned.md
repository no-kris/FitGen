---
status: active
updated: 2026-12-04
source: observed
---

# Lessons Learned & Non-Obvious Constraints

Hard-won constraints discovered across refactors that are not obvious from reading the code alone.

## Vercel Edge Functions & `api/`

- **Non-`_` files in `api/` are deployed routes:** Vercel treats every top-level file in `api/` without a leading `_` as an endpoint. Keep internal modules `_`-prefixed and put all API tests under `tests/api/`.
- **Edge runtime only:** `api/generatePlan.ts` and `api/generateWeek.ts` declare `runtime: "edge"` (Fetch + Web Crypto APIs only; no Node-only modules). Keep `src/shared/*.ts` zero-import and Edge-safe so `api/` can import it directly.
- **Extensionless imports across `api/`, `src/`, and `tests/api/`:** Use extensionless relative imports (`../src/shared/validation`) so Vitest, Vite, and Vercel TS bundling all resolve the `.ts` files cleanly. Avoid `/* @vite-ignore */` `file://` dynamic imports in `tests/api/` — they bypass Vite's TypeScript transform and break once targets are `.ts`.

## TypeScript & Vite/Vitest Resolution

- **Legacy `.js` shadows new `.ts`:** If a replaced `.js`/`.jsx` file still sits beside its new `.ts`/`.tsx` counterpart, Vite/Vitest can resolve the `.js` file first. Delete replaced `.js` files before running Green verification (see ADR-001).
- **Strict config with legacy JS tests:** `tsconfig.json` enforces `strict: true` without `allowJs` over `src/`, `api/`, and `tests/`. Remaining `*.test.js` suites are skipped by `tsc` while still running in Vitest and linting under `npx eslint src api tests`.
- **Discriminated union narrowing:** Prefer explicit `if (result.ok === false)` checks over `if (!result.ok)` when working with `ValidationResult<T>` so narrowing stays unambiguous across strict/non-strict callers.

## Domain, Data & Persistence

- **Never alias canonical fields:** Keep field names exact (`duration`, `selectedDays`, `exclusions`, `priorities`, `weeks[].schedule[].exercises`). Introducing a `sessionDuration` alias previously caused Week 2 generation to silently drop the user's session duration.
- **JSON parsing is not validation:** `extractJsonFromText` only guarantees parseable JSON; server-side `validatePlan` is the real contract boundary for untrusted model output.
- **Account deletion order matters:** Delete Firestore user data *before* deleting the Firebase Auth account. Deleting the Auth user first causes Firestore security rules to reject the subsequent cleanup writes.

## Rate Limiting & Retries

- **Fail-closed Upstash rate limiting:** Missing or unreachable `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` intentionally returns `503 RATE_LIMIT_UNAVAILABLE` rather than failing open. Local dev and Vercel Preview/Production must configure these env vars to call AI endpoints.
- **Never retry `4xx` or `503 RATE_LIMIT_UNAVAILABLE`:** `src/services/api/callModel.ts` only retries transient `5xx` (excluding `503 RATE_LIMIT_UNAVAILABLE`), `422`, network, and timeout failures so client retries do not amplify rate-limit or auth failures.
- **Avoid substring collisions in log-redaction tests:** When asserting a raw invalid env value (e.g. `"0"`) is omitted from logs while a fallback value (e.g. `"10"`) is present, strip the fallback string first or assert structured tokens so `"0"` inside `"10"` does not false-fail.

## State & Test Simplicity

- **Avoid over-engineered client reconciliation:** Multi-slice out-of-order optimistic write reconciliation ballooned `useUserData` to 953 LOC and its test file to 3,152 LOC. Straightforward awaited writes with focused pure state helpers cut complexity dramatically without losing reliability.
- **Keep suites proportional:** Colocating compact `it.each(...)` tables and small fixture factories avoids multi-thousand-line test files that couple to internal temp IDs or hook call counts.
- **Skip `tester` for UI/theme-only refactors (ADR-006):** Pure styling and visual theme changes do not need TDD red/green `tester` runs — testing CSS classes or visual styles in jsdom adds brittle bloat. Rely on `verifier`'s full `npm test` run for regression checks, and invoke `tester` only when an approved UI spec intentionally changes copy or ARIA semantics already asserted by existing tests.
