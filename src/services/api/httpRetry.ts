import { formatRetryWait } from "../../shared/formatRetryWait.js";
import type { ApiErrorCode, ApiErrorResponse } from "../../types";

export interface ApiErrorInit {
  status?: number | null;
  code?: ApiErrorCode | string | null;
  details?: string[] | null;
  retryable?: boolean;
  retryAfterSeconds?: number | null;
}

export interface RetryLoopOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export class ApiError extends Error {
  status: number | null;
  code: ApiErrorCode | string | null;
  details: string[] | null;
  retryable: boolean;
  retryAfterSeconds: number | null;

  constructor(message: string, init: ApiErrorInit = {}) {
    const {
      status = null,
      code = null,
      details = null,
      retryable = false,
      retryAfterSeconds = null,
    } = init;
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryable = retryable;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function parseRetryAfterSeconds(
  headerValue: unknown,
  nowMs: number = Date.now()
): number | null {
  if (typeof headerValue !== "string") {
    return null;
  }

  const trimmed = headerValue.trim();
  if (trimmed.length === 0) {
    return null;
  }

  if (/^\d+$/.test(trimmed)) {
    const parsed = Number.parseInt(trimmed, 10);
    return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null;
  }

  if (/^[+-]?\d+(?:\.\d+)?$/.test(trimmed)) {
    return null;
  }

  const timestampMs = Date.parse(trimmed);
  if (Number.isFinite(timestampMs)) {
    const deltaSeconds = Math.ceil((timestampMs - nowMs) / 1000);
    return deltaSeconds >= 1 ? deltaSeconds : null;
  }

  return null;
}

export function isRetryableStatus(status: unknown): boolean {
  return (
    typeof status === "number" &&
    (status === 422 || (status >= 500 && status < 600))
  );
}

export function isRetryableResponse(
  status: unknown,
  code: string | null = null
): boolean {
  if (code === "RATE_LIMIT_UNAVAILABLE") {
    return false;
  }
  return isRetryableStatus(status);
}

export function computeBackoffDelayMs(
  attempt: number,
  baseDelayMs: number
): number {
  return baseDelayMs * Math.pow(2, attempt);
}

export function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function parseErrorResponse(
  response: Response
): Promise<ApiError> {
  let errData: Partial<ApiErrorResponse> | null = null;
  try {
    const parsed: unknown = await response.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      errData = parsed as Partial<ApiErrorResponse>;
    }
  } catch {
    // Non-JSON error body; fall back to default error message.
  }

  const code =
    errData?.code ?? (response.status === 429 ? "RATE_LIMIT_EXCEEDED" : null);
  const retryAfterSeconds =
    typeof errData?.retryAfterSeconds === "number" &&
    Number.isSafeInteger(errData.retryAfterSeconds) &&
    errData.retryAfterSeconds >= 1
      ? errData.retryAfterSeconds
      : parseRetryAfterSeconds(response.headers?.get?.("Retry-After"));

  let message: string;
  if (typeof errData?.error === "string" && errData.error.trim().length > 0) {
    message = errData.error;
  } else if (response.status === 429) {
    message =
      retryAfterSeconds !== null
        ? `Too many requests. Please wait ${formatRetryWait(retryAfterSeconds)} before trying again.`
        : "Too many requests. Please try again shortly.";
  } else {
    message = "Failed to call backend API";
  }

  return new ApiError(message, {
    status: response.status,
    code,
    details: errData?.details ?? null,
    retryable: isRetryableResponse(response.status, code),
    retryAfterSeconds,
  });
}

export function normalizeRequestError(
  error: unknown,
  isAborted: boolean = false
): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  const errorRecord =
    error && typeof error === "object"
      ? (error as { name?: unknown; message?: unknown })
      : null;

  if (errorRecord?.name === "AbortError" || isAborted) {
    return new ApiError("Request timed out. Please try again.", {
      status: null,
      code: "TIMEOUT",
      retryable: true,
    });
  }

  const message =
    typeof errorRecord?.message === "string" && errorRecord.message.length > 0
      ? errorRecord.message
      : "Network error";

  return new ApiError(message, {
    status: null,
    code: "NETWORK_ERROR",
    retryable: true,
  });
}

export async function executeWithRetry<T>(
  runAttempt: (signal: AbortSignal, attempt: number) => Promise<T>,
  options: RetryLoopOptions = {}
): Promise<T> {
  const {
    maxAttempts = 3,
    baseDelayMs = 300,
    timeoutMs = 30000,
    sleep = defaultSleep,
  } = options;

  let lastError: ApiError | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      try {
        return await runAttempt(controller.signal, attempt);
      } finally {
        clearTimeout(timerId);
      }
    } catch (error) {
      if (error instanceof ApiError && !error.retryable) {
        throw error;
      }

      const normalizedError = normalizeRequestError(
        error,
        controller.signal.aborted
      );
      lastError = normalizedError;
      console.warn(`Attempt ${attempt + 1} failed:`, normalizedError.message);

      if (attempt < maxAttempts - 1) {
        const delayMs = computeBackoffDelayMs(attempt, baseDelayMs);
        if (delayMs > 0) {
          await sleep(delayMs);
        }
      }
    }
  }

  throw lastError;
}
