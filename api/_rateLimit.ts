import {
  buildRateLimitKey,
  resolveRateLimitConfig,
  type RateLimitResult,
  type RateLimitUnavailableReason,
  type RateLimitUnavailableResult,
} from "./_rateLimitConfig";

export * from "./_rateLimitConfig";

export interface CheckRateLimitOptions {
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
  now?: () => number;
}

export const RATE_LIMIT_LUA_SCRIPT = [
  "local limit = tonumber(ARGV[1])",
  "local windowMs = tonumber(ARGV[2])",
  'local current = tonumber(redis.call("GET", KEYS[1])) or 0',
  "if current >= limit then",
  '  local pttl = redis.call("PTTL", KEYS[1])',
  "  if pttl < 0 then",
  '    redis.call("PEXPIRE", KEYS[1], windowMs)',
  "    pttl = windowMs",
  "  end",
  "  return {0, current, pttl}",
  "end",
  'current = redis.call("INCR", KEYS[1])',
  'local pttl = redis.call("PTTL", KEYS[1])',
  "if current == 1 or pttl < 0 then",
  '  redis.call("PEXPIRE", KEYS[1], windowMs)',
  "  pttl = windowMs",
  "end",
  "return {1, current, pttl}",
].join("\n");

function isAbortError(err: unknown): boolean {
  return (
    err !== null &&
    typeof err === "object" &&
    "name" in err &&
    (err as { name?: unknown }).name === "AbortError"
  );
}

function buildUnavailableResult(
  scopeLabel: string,
  reason: RateLimitUnavailableReason,
  detail = ""
): RateLimitUnavailableResult {
  const suffix = detail ? ` (${detail})` : "";
  console.error(
    `Rate limit check failed closed for scope "${scopeLabel}": ${reason}${suffix}`
  );
  return {
    allowed: false,
    status: 503,
    code: "RATE_LIMIT_UNAVAILABLE",
    reason,
  };
}

/**
 * Enforces an atomic per-user fixed-window rate limit via Upstash Redis REST EVAL.
 * Strictly fails closed (503 RATE_LIMIT_UNAVAILABLE) on any config, network,
 * timeout, HTTP, or protocol error.
 */
export async function checkRateLimit(
  uid: unknown,
  scope: unknown,
  options: CheckRateLimitOptions = {}
): Promise<RateLimitResult> {
  const {
    fetchImpl = globalThis.fetch,
    env = process.env,
    now = Date.now,
  } = options;

  const safeScopeLabel = typeof scope === "string" ? scope : "unknown";

  if (typeof uid !== "string" || uid.trim().length === 0) {
    return buildUnavailableResult(safeScopeLabel, "invalid_uid");
  }

  const safeEnv = env && typeof env === "object" ? env : {};
  const config = resolveRateLimitConfig(scope, safeEnv);
  if (!config) {
    return buildUnavailableResult(safeScopeLabel, "invalid_scope");
  }

  const rawUrl =
    typeof safeEnv.UPSTASH_REDIS_REST_URL === "string"
      ? safeEnv.UPSTASH_REDIS_REST_URL.trim()
      : "";
  const token =
    typeof safeEnv.UPSTASH_REDIS_REST_TOKEN === "string"
      ? safeEnv.UPSTASH_REDIS_REST_TOKEN.trim()
      : "";

  if (!rawUrl || !token) {
    return buildUnavailableResult(config.scope, "missing_config");
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return buildUnavailableResult(config.scope, "invalid_config");
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    return buildUnavailableResult(config.scope, "invalid_config");
  }

  if (typeof fetchImpl !== "function") {
    return buildUnavailableResult(config.scope, "network_error");
  }

  const endpointUrl = rawUrl.replace(/\/+$/, "");
  const key = buildRateLimitKey(config.scope, uid);
  const windowMs = config.windowSeconds * 1000;

  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), config.timeoutMs);

  let data: unknown;
  try {
    let response: Response;
    try {
      response = await fetchImpl(endpointUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          "EVAL",
          RATE_LIMIT_LUA_SCRIPT,
          "1",
          key,
          String(config.limit),
          String(windowMs),
        ]),
        signal: controller.signal,
      });
    } catch (err: unknown) {
      if (isAbortError(err) || controller.signal.aborted) {
        return buildUnavailableResult(config.scope, "timeout");
      }
      return buildUnavailableResult(config.scope, "network_error");
    }

    if (!response.ok) {
      return buildUnavailableResult(
        config.scope,
        "upstream_http_error",
        `HTTP ${response.status}`
      );
    }

    try {
      data = await response.json();
    } catch (err: unknown) {
      if (isAbortError(err) || controller.signal.aborted) {
        return buildUnavailableResult(config.scope, "timeout");
      }
      return buildUnavailableResult(config.scope, "invalid_json");
    }
  } finally {
    clearTimeout(timerId);
  }

  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    return buildUnavailableResult(config.scope, "invalid_response");
  }

  const record = data as Record<string, unknown>;
  if ("error" in record && record.error !== null && record.error !== undefined) {
    return buildUnavailableResult(config.scope, "invalid_response");
  }

  if (!Array.isArray(record.result) || record.result.length !== 3) {
    return buildUnavailableResult(config.scope, "invalid_response");
  }

  const [allowedFlag, count, ttlMs] = record.result as [unknown, unknown, unknown];
  if (
    (allowedFlag !== 0 && allowedFlag !== 1) ||
    typeof count !== "number" ||
    !Number.isSafeInteger(count) ||
    count < 0 ||
    typeof ttlMs !== "number" ||
    !Number.isSafeInteger(ttlMs) ||
    ttlMs < 0
  ) {
    return buildUnavailableResult(config.scope, "invalid_response");
  }

  const retryAfterSeconds = Math.max(1, Math.ceil(ttlMs / 1000));
  const resetAtEpochSeconds = Math.ceil((now() + ttlMs) / 1000);
  const remaining = allowedFlag === 1 ? Math.max(0, config.limit - count) : 0;

  if (allowedFlag === 1) {
    return {
      allowed: true,
      limit: config.limit,
      remaining,
      count,
      windowSeconds: config.windowSeconds,
      resetAtEpochSeconds,
    };
  }

  return {
    allowed: false,
    status: 429,
    code: "RATE_LIMIT_EXCEEDED",
    limit: config.limit,
    remaining: 0,
    count,
    windowSeconds: config.windowSeconds,
    retryAfterSeconds,
    resetAtEpochSeconds,
  };
}
