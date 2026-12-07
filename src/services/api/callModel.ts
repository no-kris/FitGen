import type {
  ApiErrorCode,
  ApiRequestOptions,
  GeneratePlanRequest,
  GenerateWeekRequest,
  NextWeekPlanResult,
  WorkoutPlan,
} from "../../types";
import {
  ApiError,
  executeWithRetry,
  isRetryableResponse,
  isRetryableStatus,
  parseErrorResponse,
  parseRetryAfterSeconds,
  type ApiErrorInit,
} from "./httpRetry";

export {
  ApiError,
  isRetryableResponse,
  isRetryableStatus,
  parseRetryAfterSeconds,
};
export type { ApiErrorInit };

export type PlanEnvelope = WorkoutPlan | NextWeekPlanResult;

interface RawAiEndpointResponse {
  error?: unknown;
  code?: ApiErrorCode | string | null;
  plan?: unknown;
}

export function resolveEndpointUrl(
  endpointPath: string,
  configuredBase: string = import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_BACKEND_URL ||
    ""
): string {
  let normalizedPath = String(endpointPath || "").trim();
  if (!normalizedPath.startsWith("/")) {
    normalizedPath = `/${normalizedPath}`;
  }
  if (!normalizedPath.startsWith("/api/")) {
    normalizedPath = `/api${normalizedPath}`;
  }

  if (typeof configuredBase !== "string" || configuredBase.trim() === "") {
    return normalizedPath;
  }

  let base = configuredBase.trim().replace(/\/+$/, "");
  if (/\/api\/callmodel$/i.test(base)) {
    base = base.replace(/\/api\/callmodel$/i, "");
  } else if (/\/api$/i.test(base)) {
    base = base.replace(/\/api$/i, "");
  }
  base = base.replace(/\/+$/, "");

  return `${base}${normalizedPath}`;
}

function isValidPlanEnvelope(plan: unknown): plan is PlanEnvelope {
  if (plan === null || typeof plan !== "object" || Array.isArray(plan)) {
    return false;
  }
  const candidate = plan as { weeks?: unknown };
  return Array.isArray(candidate.weeks) && candidate.weeks.length > 0;
}

export async function requestAiEndpoint<
  TPlan extends PlanEnvelope = PlanEnvelope,
>(
  endpointPath: string,
  payload: unknown,
  token: string,
  options: ApiRequestOptions = {}
): Promise<TPlan> {
  const { maxAttempts, baseDelayMs, timeoutMs, sleep, baseUrl } = options;

  if (typeof token !== "string" || token.trim().length === 0) {
    throw new ApiError("Missing authorization token", {
      status: 401,
      code: "MISSING_TOKEN",
      retryable: false,
    });
  }

  const trimmedToken = token.trim();
  const url =
    baseUrl !== undefined
      ? resolveEndpointUrl(endpointPath, baseUrl)
      : resolveEndpointUrl(endpointPath);

  return executeWithRetry<TPlan>(
    async (signal) => {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${trimmedToken}`,
        },
        body: JSON.stringify(payload),
        signal,
      });

      if (!response.ok) {
        throw await parseErrorResponse(response);
      }

      let parsed: unknown;
      try {
        parsed = await response.json();
      } catch {
        throw new ApiError("Invalid JSON response from server", {
          status: 502,
          code: "INVALID_RESPONSE",
          retryable: true,
        });
      }

      const data =
        parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? (parsed as RawAiEndpointResponse)
          : null;

      if (data?.error) {
        throw new ApiError(String(data.error), {
          status: 500,
          code: data.code ?? null,
          retryable: true,
        });
      }

      if (!isValidPlanEnvelope(data?.plan)) {
        throw new ApiError("Invalid plan response from server", {
          status: 502,
          code: "INVALID_RESPONSE",
          retryable: true,
        });
      }

      return data.plan as TPlan;
    },
    { maxAttempts, baseDelayMs, timeoutMs, sleep }
  );
}

export function requestInitialPlan(
  profileData: GeneratePlanRequest,
  token: string,
  options?: ApiRequestOptions
): Promise<WorkoutPlan> {
  return requestAiEndpoint<WorkoutPlan>(
    "/api/generatePlan",
    profileData,
    token,
    options
  );
}

export function requestNextWeekPlan(
  payload: GenerateWeekRequest,
  token: string,
  options?: ApiRequestOptions
): Promise<NextWeekPlanResult> {
  return requestAiEndpoint<NextWeekPlanResult>(
    "/api/generateWeek",
    payload,
    token,
    options
  );
}

export default requestAiEndpoint;
