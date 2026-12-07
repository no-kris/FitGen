import { existsSync } from "node:fs";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { corsHeaders } from "../../api/_utils";
import { formatRetryWait as sharedFormatRetryWait } from "../../src/shared/formatRetryWait";

interface RateLimitPolicy {
  readonly scope: "generatePlan" | "generateWeek";
  readonly maxEnvVar: string;
  readonly windowSecEnvVar: string;
  readonly defaultMax: number;
  readonly defaultWindowSeconds: number;
}

interface ResolvedRateLimitConfig {
  scope: "generatePlan" | "generateWeek";
  limit: number;
  windowSeconds: number;
  timeoutMs: number;
}

type RateLimitUnavailableReason =
  | "invalid_uid"
  | "invalid_scope"
  | "missing_config"
  | "invalid_config"
  | "network_error"
  | "timeout"
  | "upstream_http_error"
  | "invalid_json"
  | "invalid_response";

interface RateLimitHeaderInput {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtEpochSeconds: number;
  retryAfterSeconds?: number;
}

interface RateLimitConfigModule {
  formatRetryWait: (retryAfterSeconds: number) => string;
  RATE_LIMIT_KEY_PREFIX: string;
  DEFAULT_RATE_LIMIT_TIMEOUT_MS: number;
  RATE_LIMIT_POLICIES: Readonly<Record<"generatePlan" | "generateWeek", RateLimitPolicy>>;
  parsePositiveIntEnv: (
    rawValue: unknown,
    fallback: number,
    options?: { min?: number; max?: number; envName?: string }
  ) => number;
  resolveRateLimitConfig: (
    scope: unknown,
    env?: Record<string, string | undefined>
  ) => ResolvedRateLimitConfig | null;
  buildRateLimitKey: (scope: string, uid: string) => string;
  buildRateLimitHeaders: (result: RateLimitHeaderInput) => Record<string, string>;
  createRateLimitErrorResponse: (
    result:
      | {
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
      | {
          allowed: false;
          status: 503;
          code: "RATE_LIMIT_UNAVAILABLE";
          reason: RateLimitUnavailableReason;
        }
  ) => Response;
}

const RATE_LIMIT_CONFIG_PATH = "../../api/_rateLimitConfig";
let configMod: RateLimitConfigModule | null = null;

beforeAll(async () => {
  if (!existsSync(new URL("../../api/_rateLimitConfig.ts", import.meta.url))) {
    configMod = null;
    return;
  }
  try {
    configMod = (await import(RATE_LIMIT_CONFIG_PATH)) as RateLimitConfigModule;
  } catch {
    configMod = null;
  }
});

function getConfig(): RateLimitConfigModule {
  expect(configMod, "api/_rateLimitConfig.ts must exist").not.toBeNull();
  return configMod as RateLimitConfigModule;
}

describe("api/_rateLimitConfig", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exports frozen policy constants and shares formatRetryWait with src/shared", () => {
    const mod = getConfig();
    expect(mod.RATE_LIMIT_KEY_PREFIX).toBe("fitgen:rl:v1");
    expect(mod.DEFAULT_RATE_LIMIT_TIMEOUT_MS).toBe(3000);
    expect(mod.formatRetryWait).toBe(sharedFormatRetryWait);

    expect(Object.isFrozen(mod.RATE_LIMIT_POLICIES)).toBe(true);
    expect(Object.isFrozen(mod.RATE_LIMIT_POLICIES.generatePlan)).toBe(true);
    expect(Object.isFrozen(mod.RATE_LIMIT_POLICIES.generateWeek)).toBe(true);
    expect(mod.RATE_LIMIT_POLICIES).toEqual({
      generatePlan: {
        scope: "generatePlan",
        maxEnvVar: "RATE_LIMIT_GENERATE_PLAN_MAX",
        windowSecEnvVar: "RATE_LIMIT_GENERATE_PLAN_WINDOW_SEC",
        defaultMax: 10,
        defaultWindowSeconds: 3600,
      },
      generateWeek: {
        scope: "generateWeek",
        maxEnvVar: "RATE_LIMIT_GENERATE_WEEK_MAX",
        windowSecEnvVar: "RATE_LIMIT_GENERATE_WEEK_WINDOW_SEC",
        defaultMax: 20,
        defaultWindowSeconds: 3600,
      },
    });
  });

  it("parsePositiveIntEnv returns fallback silently on unset/blank and honors valid bounds", () => {
    const { parsePositiveIntEnv } = getConfig();
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    for (const empty of [undefined, null, "", "   "]) {
      expect(parsePositiveIntEnv(empty, 10, { min: 1, max: 100, envName: "TEST_ENV" })).toBe(10);
    }
    expect(parsePositiveIntEnv("1", 10, { min: 1, max: 100 })).toBe(1);
    expect(parsePositiveIntEnv(" 100 ", 10, { min: 1, max: 100 })).toBe(100);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it.each<[unknown, number, number, number, string]>([
    ["0", 10, 1, 1000, "RATE_LIMIT_GENERATE_PLAN_MAX"],
    ["-5", 10, 1, 1000, "RATE_LIMIT_GENERATE_PLAN_MAX"],
    ["12.5", 10, 1, 1000, "RATE_LIMIT_GENERATE_PLAN_MAX"],
    ["secret-bad-token", 10, 1, 1000, "RATE_LIMIT_GENERATE_PLAN_MAX"],
    ["1001", 10, 1, 1000, "RATE_LIMIT_GENERATE_PLAN_MAX"],
    [42, 10, 1, 1000, "RATE_LIMIT_GENERATE_PLAN_MAX"],
  ])(
    "parsePositiveIntEnv falls back on invalid %j without echoing raw value",
    (raw, fallback, min, max, envName) => {
      const { parsePositiveIntEnv } = getConfig();
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      expect(parsePositiveIntEnv(raw, fallback, { min, max, envName })).toBe(fallback);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      const logged = warnSpy.mock.calls.flat().map(String).join(" ");
      expect(logged).toContain(envName);
      expect(logged).toContain(String(fallback));
      if (typeof raw === "string") {
        expect(logged.replaceAll(String(fallback), "")).not.toContain(raw);
      }
    }
  );

  it("resolveRateLimitConfig resolves defaults, env overrides, and rejects invalid scopes", () => {
    const { resolveRateLimitConfig } = getConfig();
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(resolveRateLimitConfig("generatePlan", {})).toEqual({
      scope: "generatePlan",
      limit: 10,
      windowSeconds: 3600,
      timeoutMs: 3000,
    });
    expect(
      resolveRateLimitConfig("generateWeek", {
        RATE_LIMIT_GENERATE_WEEK_MAX: "35",
        RATE_LIMIT_GENERATE_WEEK_WINDOW_SEC: "600",
        RATE_LIMIT_TIMEOUT_MS: "4500",
      })
    ).toEqual({
      scope: "generateWeek",
      limit: 35,
      windowSeconds: 600,
      timeoutMs: 4500,
    });
    expect(warnSpy).not.toHaveBeenCalled();

    for (const badScope of ["unknown", "__proto__", "constructor", "toString", null, undefined, 42]) {
      expect(resolveRateLimitConfig(badScope, {})).toBeNull();
    }
  });

  it("builds URI-encoded keys, rate-limit headers, and standardized 429/503 responses", async () => {
    const { buildRateLimitKey, buildRateLimitHeaders, createRateLimitErrorResponse } = getConfig();

    expect(buildRateLimitKey("generatePlan", "  uid:a/b c?d  ")).toBe(
      "fitgen:rl:v1:generatePlan:uid%3Aa%2Fb%20c%3Fd"
    );

    const allowedHeaders = buildRateLimitHeaders({
      allowed: true,
      limit: 10,
      remaining: 8,
      resetAtEpochSeconds: 1700003600,
    });
    expect(allowedHeaders).toEqual({
      "X-RateLimit-Limit": "10",
      "X-RateLimit-Remaining": "8",
      "X-RateLimit-Reset": "1700003600",
    });
    expect("Retry-After" in allowedHeaders).toBe(false);

    const deniedRes = createRateLimitErrorResponse({
      allowed: false,
      status: 429,
      code: "RATE_LIMIT_EXCEEDED",
      limit: 10,
      remaining: 0,
      count: 10,
      windowSeconds: 3600,
      retryAfterSeconds: 90,
      resetAtEpochSeconds: 1700000090,
    });
    expect(deniedRes.status).toBe(429);
    for (const [k, v] of Object.entries(corsHeaders)) expect(deniedRes.headers.get(k)).toBe(v);
    expect(deniedRes.headers.get("Retry-After")).toBe("90");
    expect(deniedRes.headers.get("X-RateLimit-Limit")).toBe("10");
    expect(deniedRes.headers.get("X-RateLimit-Remaining")).toBe("0");
    expect(deniedRes.headers.get("X-RateLimit-Reset")).toBe("1700000090");
    await expect(deniedRes.json()).resolves.toEqual({
      error: "Too many requests. Please wait 2 minutes before trying again.",
      code: "RATE_LIMIT_EXCEEDED",
      retryAfterSeconds: 90,
      limit: 10,
      windowSeconds: 3600,
    });

    const unavailableRes = createRateLimitErrorResponse({
      allowed: false,
      status: 503,
      code: "RATE_LIMIT_UNAVAILABLE",
      reason: "timeout",
    });
    expect(unavailableRes.status).toBe(503);
    for (const [k, v] of Object.entries(corsHeaders)) expect(unavailableRes.headers.get(k)).toBe(v);
    expect(unavailableRes.headers.get("Retry-After")).toBeNull();
    expect(unavailableRes.headers.get("X-RateLimit-Limit")).toBeNull();
    await expect(unavailableRes.json()).resolves.toEqual({
      error: "Rate limiting service is temporarily unavailable. Please try again shortly.",
      code: "RATE_LIMIT_UNAVAILABLE",
    });
  });
});
