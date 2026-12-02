import { existsSync } from "node:fs";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

interface ApiErrorInit {
  status?: number | null;
  code?: string | null;
  details?: string[] | null;
  retryable?: boolean;
  retryAfterSeconds?: number | null;
}

interface ApiErrorInstance extends Error {
  status: number | null;
  code: string | null;
  details: string[] | null;
  retryable: boolean;
  retryAfterSeconds: number | null;
}

interface RetryLoopOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

interface HttpRetryModule {
  ApiError: new (message: string, init?: ApiErrorInit) => ApiErrorInstance;
  parseRetryAfterSeconds: (headerValue: unknown, nowMs?: number) => number | null;
  isRetryableStatus: (status: unknown) => boolean;
  isRetryableResponse: (status: unknown, code?: string | null) => boolean;
  computeBackoffDelayMs: (attempt: number, baseDelayMs: number) => number;
  defaultSleep: (ms: number) => Promise<void>;
  parseErrorResponse: (response: Response) => Promise<ApiErrorInstance>;
  normalizeRequestError: (error: unknown, isAborted?: boolean) => ApiErrorInstance;
  executeWithRetry: <T>(
    runAttempt: (signal: AbortSignal, attempt: number) => Promise<T>,
    options?: RetryLoopOptions
  ) => Promise<T>;
}

const HTTP_RETRY_PATH = "./httpRetry";
const NOW_MS = Date.parse("Thu, 26 Nov 2026 18:04:15 GMT");
let httpRetryMod: HttpRetryModule | null = null;

beforeAll(async () => {
  if (!existsSync(new URL("./httpRetry.ts", import.meta.url))) {
    httpRetryMod = null;
    return;
  }
  try {
    httpRetryMod = (await import(HTTP_RETRY_PATH)) as HttpRetryModule;
  } catch {
    httpRetryMod = null;
  }
});

function getHttpRetry(): HttpRetryModule {
  expect(httpRetryMod, "src/services/api/httpRetry.ts must exist").not.toBeNull();
  return httpRetryMod as HttpRetryModule;
}

const jsonResponse = (
  body: unknown,
  status: number,
  headers: Record<string, string> = {}
): Response =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

describe("src/services/api/httpRetry", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("constructs ApiError with default and explicit metadata fields", () => {
    const { ApiError, defaultSleep } = getHttpRetry();

    const defaulted = new ApiError("Plain failure");
    expect(defaulted).toBeInstanceOf(Error);
    expect(defaulted).toBeInstanceOf(ApiError);
    expect(defaulted).toMatchObject({
      name: "ApiError",
      message: "Plain failure",
      status: null,
      code: null,
      details: null,
      retryable: false,
      retryAfterSeconds: null,
    });

    const explicit = new ApiError("Rate limited", {
      status: 429,
      code: "RATE_LIMIT_EXCEEDED",
      details: ["quota exceeded"],
      retryable: false,
      retryAfterSeconds: 60,
    });
    expect(explicit).toMatchObject({
      name: "ApiError",
      message: "Rate limited",
      status: 429,
      code: "RATE_LIMIT_EXCEEDED",
      details: ["quota exceeded"],
      retryable: false,
      retryAfterSeconds: 60,
    });
    expect(defaultSleep).toBeTypeOf("function");
  });

  it.each<[unknown, number | null, number]>([
    ["120", 120, NOW_MS],
    [" 1 ", 1, NOW_MS],
    ["Thu, 26 Nov 2026 18:05:00 GMT", 45, NOW_MS],
    ["Thu, 26 Nov 2026 18:04:16 GMT", 1, NOW_MS + 200],
    ["0", null, NOW_MS],
    ["-5", null, NOW_MS],
    ["12.5", null, NOW_MS],
    ["Thu, 26 Nov 2026 18:04:00 GMT", null, NOW_MS],
    ["", null, NOW_MS],
    [null, null, NOW_MS],
    [undefined, null, NOW_MS],
    [120, null, NOW_MS],
  ])("parseRetryAfterSeconds(%j) -> %j", (headerValue, expected, nowMs) => {
    const { parseRetryAfterSeconds } = getHttpRetry();
    expect(parseRetryAfterSeconds(headerValue, nowMs)).toBe(expected);
  });

  it.each<[unknown, string | null, boolean, boolean]>([
    [422, "INVALID_AI_OUTPUT", true, true],
    [500, null, true, true],
    [503, "UPSTREAM_ERROR", true, true],
    [503, "RATE_LIMIT_UNAVAILABLE", true, false],
    [599, null, true, true],
    [200, null, false, false],
    [302, null, false, false],
    [400, "INVALID_REQUEST", false, false],
    [429, "RATE_LIMIT_EXCEEDED", false, false],
    ["500", null, false, false],
  ])(
    "classifies status=%j code=%j -> status=%j response=%j",
    (status, code, expectedStatus, expectedResponse) => {
      const { isRetryableStatus, isRetryableResponse } = getHttpRetry();
      expect(isRetryableStatus(status)).toBe(expectedStatus);
      expect(isRetryableResponse(status, code)).toBe(expectedResponse);
    }
  );

  it.each<[number, number, number]>([
    [0, 300, 300],
    [1, 300, 600],
    [2, 300, 1200],
    [1, 0, 0],
  ])("computeBackoffDelayMs(%i, %i) -> %i", (attempt, baseDelayMs, expected) => {
    const { computeBackoffDelayMs } = getHttpRetry();
    expect(computeBackoffDelayMs(attempt, baseDelayMs)).toBe(expected);
  });

  it("parseErrorResponse preserves JSON metadata and falls back on non-JSON 429/500 responses", async () => {
    const { ApiError, parseErrorResponse } = getHttpRetry();

    const jsonErr = await parseErrorResponse(
      jsonResponse(
        {
          error: "Custom limit message",
          code: "RATE_LIMIT_EXCEEDED",
          details: ["window full"],
          retryAfterSeconds: 45,
        },
        429,
        { "Retry-After": "300" }
      )
    );
    expect(jsonErr).toBeInstanceOf(ApiError);
    expect(jsonErr).toMatchObject({
      message: "Custom limit message",
      status: 429,
      code: "RATE_LIMIT_EXCEEDED",
      details: ["window full"],
      retryable: false,
      retryAfterSeconds: 45,
    });

    const header429 = await parseErrorResponse(
      new Response("rate limited", { status: 429, headers: { "Retry-After": "90" } })
    );
    expect(header429).toMatchObject({
      message: "Too many requests. Please wait 2 minutes before trying again.",
      status: 429,
      code: "RATE_LIMIT_EXCEEDED",
      retryable: false,
      retryAfterSeconds: 90,
    });

    const bare429 = await parseErrorResponse(new Response("", { status: 429 }));
    expect(bare429).toMatchObject({
      message: "Too many requests. Please try again shortly.",
      status: 429,
      code: "RATE_LIMIT_EXCEEDED",
      retryable: false,
      retryAfterSeconds: null,
    });

    const nonJson500 = await parseErrorResponse(new Response("<html>err</html>", { status: 500 }));
    expect(nonJson500).toMatchObject({
      message: "Failed to call backend API",
      status: 500,
      code: null,
      details: null,
      retryable: true,
      retryAfterSeconds: null,
    });
  });

  it("normalizeRequestError preserves ApiError and maps timeout and network errors", () => {
    const { ApiError, normalizeRequestError } = getHttpRetry();

    const existing = new ApiError("Already normalized", {
      status: 502,
      code: "UPSTREAM_ERROR",
      retryable: true,
    });
    expect(normalizeRequestError(existing)).toBe(existing);

    const abortErr = Object.assign(new Error("Aborted"), { name: "AbortError" });
    expect(normalizeRequestError(abortErr)).toMatchObject({
      name: "ApiError",
      message: "Request timed out. Please try again.",
      status: null,
      code: "TIMEOUT",
      retryable: true,
    });
    expect(normalizeRequestError(new Error("Any"), true)).toMatchObject({
      code: "TIMEOUT",
      retryable: true,
    });

    expect(normalizeRequestError(new TypeError("Failed to fetch"))).toMatchObject({
      name: "ApiError",
      message: "Failed to fetch",
      status: null,
      code: "NETWORK_ERROR",
      retryable: true,
    });
    expect(normalizeRequestError(null)).toMatchObject({
      name: "ApiError",
      message: "Network error",
      status: null,
      code: "NETWORK_ERROR",
      retryable: true,
    });
  });

  it("executeWithRetry fast-fails non-retryable ApiError without sleeping or logging", async () => {
    const { ApiError, executeWithRetry } = getHttpRetry();
    const sleep = vi.fn(async (_ms: number) => {});
    const runAttempt = vi.fn(async () => {
      throw new ApiError("Forbidden", { status: 403, code: "FORBIDDEN", retryable: false });
    });

    await expect(
      executeWithRetry(runAttempt, { maxAttempts: 3, baseDelayMs: 300, sleep })
    ).rejects.toMatchObject({
      name: "ApiError",
      message: "Forbidden",
      status: 403,
      code: "FORBIDDEN",
      retryable: false,
    });

    expect(runAttempt).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("executeWithRetry retries TypeError, per-attempt timeout, and retryable ApiError with exponential backoff", async () => {
    const { ApiError, executeWithRetry } = getHttpRetry();
    const sleep = vi.fn(async (_ms: number) => {});

    const recoverAttempt = vi.fn(
      async (signal: AbortSignal, attempt: number): Promise<string> => {
        if (attempt === 0) throw new TypeError("Socket closed");
        if (attempt === 1) {
          return await new Promise<string>((_resolve, reject) => {
            signal.addEventListener("abort", () =>
              reject(Object.assign(new Error("Aborted"), { name: "AbortError" }))
            );
          });
        }
        return "recovered";
      }
    );

    const recovered = await executeWithRetry(recoverAttempt, {
      maxAttempts: 3,
      baseDelayMs: 300,
      timeoutMs: 15,
      sleep,
    });
    expect(recovered).toBe("recovered");
    expect(recoverAttempt).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([300, 600]);
    expect(console.warn).toHaveBeenCalledTimes(2);

    sleep.mockClear();
    const failingAttempt = vi.fn(async (_signal: AbortSignal, attempt: number) => {
      throw new ApiError(`Upstream ${attempt + 1}`, {
        status: 503,
        code: "UPSTREAM_ERROR",
        retryable: true,
      });
    });

    await expect(
      executeWithRetry(failingAttempt, { maxAttempts: 3, baseDelayMs: 100, sleep })
    ).rejects.toMatchObject({
      name: "ApiError",
      message: "Upstream 3",
      status: 503,
      code: "UPSTREAM_ERROR",
      retryable: true,
    });
    expect(failingAttempt).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([100, 200]);
  });
});
