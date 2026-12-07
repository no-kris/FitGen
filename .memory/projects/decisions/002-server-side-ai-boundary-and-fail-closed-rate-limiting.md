---
status: active
updated: 2026-12-04
source: decided
---

# ADR-002: Server-Side AI Boundary & Fail-Closed Rate Limiting

## Context

Early versions assembled AI prompts on the client, exposed a `api/debug.js` endpoint, and allowed unthrottled model requests. Client-side prompting made prompt/schema drift easy, risked leaking provider details, and left AI spend unprotected.

## Decision

1. **Dedicated server endpoints own prompting and validation:** Clients send structured domain payloads via `src/services/api/callModel.ts` to `/api/generatePlan` and `/api/generateWeek` (Vercel Edge functions). Prompt assembly (`api/_prompts.ts`), JSON extraction (`api/_extractJsonFromText.ts`), request validation (`api/_requestValidation.ts`), and plan validation (`api/_validatePlan.ts`) run exclusively on the server.
2. **Auth required on every endpoint:** Handlers wrap execution in `withAuth()` verifying Firebase ID tokens (`api/_firebaseAuth.ts`) and return `createJsonResponse()`.
3. **Strict fail-closed per-user rate limiting:** `api/_rateLimit.ts` executes an atomic Upstash Redis Lua script per authenticated user. If Upstash env vars are missing or Redis errors, endpoints return `503 RATE_LIMIT_UNAVAILABLE` rather than failing open.
4. **Bounded client retries:** `callModel.ts` retries transient `5xx` (never `503 RATE_LIMIT_UNAVAILABLE`), `422`, network, and timeout errors up to 3 attempts, and never retries `4xx`.

## Alternatives Rejected

- **Client-side prompt assembly / pass-through proxy:** Rejected because untrusted clients could alter prompts or bypass plan validation.
- **Fail-open rate limiting:** Rejected because misconfigured env vars or Redis outages would expose unbounded AI API spend.

## Consequences

- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (plus provider env vars) must be provisioned in `.env` and Vercel environments for live AI calls to succeed.
- Client code never calls AI providers directly or imports server-only secrets.
