import { createJsonResponse } from "./_utils";
import { formatRetryWait } from "../src/shared/formatRetryWait";

export { formatRetryWait };

export type RateLimitScope = "generatePlan" | "generateWeek";

export interface RateLimitPolicy {
  readonly scope: RateLimitScope;
  readonly maxEnvVar: string;
  readonly windowSecEnvVar: string;
  readonly defaultMax: number;
  readonly defaultWindowSeconds: number;
}

export interface ResolvedRateLimitConfig {
  scope: RateLimitScope;
  limit: number;
  windowSeconds: number;
  timeoutMs: number;
}

export interface ParsePositiveIntEnvOptions {
  min?: number;
  max?: number;
  envName?: string;
}

export interface RateLimitAllowedResult {
  allowed: true;
  limit: number;
  remaining: number;
  count: number;
  windowSeconds: number;
  resetAtEpochSeconds: number;
}

export interface RateLimitExceededResult {
  allowed: false;
  status: 429;
  code: "RATE_LIMIT_EXCEEDED";
  limit: number;
  remaining: 0;
  count: number;
  windowSeconds: number;
  retryAfterSeconds: number;
  resetAtEpochSeconds: number;
}

export type RateLimitUnavailableReason =
  | "invalid_uid"
  | "invalid_scope"
  | "missing_config"
  | "invalid_config"
  | "network_error"
  | "timeout"
  | "upstream_http_error"
  | "invalid_json"
  | "invalid_response";

export interface RateLimitUnavailableResult {
  allowed: false;
  status: 503;
  code: "RATE_LIMIT_UNAVAILABLE";
  reason: RateLimitUnavailableReason;
}

export type RateLimitResult =
  | RateLimitAllowedResult
  | RateLimitExceededResult
  | RateLimitUnavailableResult;

export interface RateLimitHeaderInput {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtEpochSeconds: number;
  retryAfterSeconds?: number;
}

export const RATE_LIMIT_KEY_PREFIX = "fitgen:rl:v1";
export const DEFAULT_RATE_LIMIT_TIMEOUT_MS = 3000;

export const RATE_LIMIT_POLICIES: Readonly<
  Record<RateLimitScope, RateLimitPolicy>
> = Object.freeze({
  generatePlan: Object.freeze({
    scope: "generatePlan" as const,
    maxEnvVar: "RATE_LIMIT_GENERATE_PLAN_MAX",
    windowSecEnvVar: "RATE_LIMIT_GENERATE_PLAN_WINDOW_SEC",
    defaultMax: 10,
    defaultWindowSeconds: 3600,
  }),
  generateWeek: Object.freeze({
    scope: "generateWeek" as const,
    maxEnvVar: "RATE_LIMIT_GENERATE_WEEK_MAX",
    windowSecEnvVar: "RATE_LIMIT_GENERATE_WEEK_WINDOW_SEC",
    defaultMax: 20,
    defaultWindowSeconds: 3600,
  }),
});

const LIMIT_MIN = 1;
const LIMIT_MAX = 1000;
const WINDOW_SEC_MIN = 10;
const WINDOW_SEC_MAX = 86400;
const TIMEOUT_MS_MIN = 100;
const TIMEOUT_MS_MAX = 10000;

/**
 * Parses a positive base-10 integer environment variable within bounds.
 * Returns fallback silently for unset/blank values, or logs a sanitized warning
 * (never echoing the raw value) when invalid or out of range.
 */
export function parsePositiveIntEnv(
  rawValue: unknown,
  fallback: number,
  { min = 1, max = Number.MAX_SAFE_INTEGER, envName }: ParsePositiveIntEnvOptions = {}
): number {
  if (rawValue === undefined || rawValue === null) {
    return fallback;
  }

  if (typeof rawValue === "string") {
    const trimmed = rawValue.trim();
    if (trimmed.length === 0) {
      return fallback;
    }

    if (/^\d+$/.test(trimmed)) {
      const parsed = Number.parseInt(trimmed, 10);
      if (Number.isSafeInteger(parsed) && parsed >= min && parsed <= max) {
        return parsed;
      }
    }
  }

  const label = envName || "rate limit environment variable";
  console.warn(`Invalid ${label}; falling back to default ${fallback}`);
  return fallback;
}

/**
 * Resolves rate-limit policy and timeout configuration for a known endpoint scope.
 */
export function resolveRateLimitConfig(
  scope: unknown,
  env: Record<string, string | undefined> = process.env
): ResolvedRateLimitConfig | null {
  if (typeof scope !== "string" || !Object.hasOwn(RATE_LIMIT_POLICIES, scope)) {
    return null;
  }

  const safeEnv = env && typeof env === "object" ? env : {};
  const policy = RATE_LIMIT_POLICIES[scope as RateLimitScope];

  const limit = parsePositiveIntEnv(safeEnv[policy.maxEnvVar], policy.defaultMax, {
    min: LIMIT_MIN,
    max: LIMIT_MAX,
    envName: policy.maxEnvVar,
  });

  const windowSeconds = parsePositiveIntEnv(
    safeEnv[policy.windowSecEnvVar],
    policy.defaultWindowSeconds,
    {
      min: WINDOW_SEC_MIN,
      max: WINDOW_SEC_MAX,
      envName: policy.windowSecEnvVar,
    }
  );

  const timeoutMs = parsePositiveIntEnv(
    safeEnv.RATE_LIMIT_TIMEOUT_MS,
    DEFAULT_RATE_LIMIT_TIMEOUT_MS,
    {
      min: TIMEOUT_MS_MIN,
      max: TIMEOUT_MS_MAX,
      envName: "RATE_LIMIT_TIMEOUT_MS",
    }
  );

  return {
    scope: policy.scope,
    limit,
    windowSeconds,
    timeoutMs,
  };
}

/**
 * Builds the namespaced Redis key for a verified user and endpoint scope.
 */
export function buildRateLimitKey(scope: string, uid: string): string {
  return `${RATE_LIMIT_KEY_PREFIX}:${scope}:${encodeURIComponent(uid.trim())}`;
}

/**
 * Builds standard rate-limit response headers from a rate-limit decision.
 */
export function buildRateLimitHeaders(
  result: RateLimitHeaderInput
): Record<string, string> {
  return {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(result.resetAtEpochSeconds),
    ...(!result.allowed && Number.isInteger(result.retryAfterSeconds)
      ? { "Retry-After": String(result.retryAfterSeconds) }
      : {}),
  };
}

/**
 * Creates a standardized 429 or 503 JSON Response for a denied or unavailable rate-limit result.
 */
export function createRateLimitErrorResponse(
  result: RateLimitExceededResult | RateLimitUnavailableResult
): Response {
  if (result?.status === 429) {
    const waitText = formatRetryWait(result.retryAfterSeconds);
    return createJsonResponse(
      {
        error: `Too many requests. Please wait ${waitText} before trying again.`,
        code: "RATE_LIMIT_EXCEEDED",
        retryAfterSeconds: result.retryAfterSeconds,
        limit: result.limit,
        windowSeconds: result.windowSeconds,
      },
      429,
      buildRateLimitHeaders(result)
    );
  }

  return createJsonResponse(
    {
      error:
        "Rate limiting service is temporarily unavailable. Please try again shortly.",
      code: "RATE_LIMIT_UNAVAILABLE",
    },
    503
  );
}
