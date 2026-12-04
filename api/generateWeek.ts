import type {
  ApiErrorResponse,
  GenerateWeekRequest,
  GenerateWeekResponse,
} from "../src/types/api";
import type { NextWeekPlanResult } from "../src/types/plan";
import { withAuth, createJsonResponse } from "./_utils";
import { validateGenerateWeekBody } from "./_requestValidation";
import {
  checkRateLimit,
  buildRateLimitHeaders,
  createRateLimitErrorResponse,
} from "./_rateLimit";
import { buildNextWeekPrompt } from "./_prompts";
import { callAIProvider, AIProviderError } from "./_aiClient";
import { extractJsonFromText } from "./_extractJsonFromText";
import { validatePlan } from "./_validatePlan";

export const config = {
  runtime: "edge",
};

export default withAuth(async (body, auth) => {
  const reqCheck = validateGenerateWeekBody(body);
  if (reqCheck.ok === false) {
    const errorPayload: ApiErrorResponse = {
      error: "Invalid request payload",
      code: "INVALID_REQUEST",
      details: reqCheck.errors,
    };
    return createJsonResponse(errorPayload, 400);
  }

  const rateLimit = await checkRateLimit(auth?.uid, "generateWeek");
  if (rateLimit.allowed === false) {
    return createRateLimitErrorResponse(rateLimit);
  }
  const rateLimitHeaders = buildRateLimitHeaders(rateLimit);

  const { profile, programName, lastWeek, recentWorkouts, feedback } =
    reqCheck.data as GenerateWeekRequest;
  const expectedWeekNumber = lastWeek.weekNumber + 1;

  const prompt = buildNextWeekPrompt({
    profile,
    programName,
    lastWeek,
    recentWorkouts,
    feedback,
  });

  let aiText: string;
  try {
    aiText = await callAIProvider(prompt);
  } catch (err: unknown) {
    if (err instanceof AIProviderError) {
      const errorPayload: ApiErrorResponse = {
        error: err.message,
        code: err.code,
      };
      return createJsonResponse(errorPayload, err.status, rateLimitHeaders);
    }
    throw err;
  }

  const parsed = extractJsonFromText(aiText);
  if (parsed === null) {
    const errorPayload: ApiErrorResponse = {
      error: "AI response could not be parsed as valid JSON",
      code: "INVALID_AI_OUTPUT",
    };
    return createJsonResponse(errorPayload, 422, rateLimitHeaders);
  }

  const planCheck = validatePlan(parsed, {
    mode: "week",
    selectedDays: profile.selectedDays,
    expectedWeekNumber,
  });

  if (planCheck.ok === false) {
    const errorPayload: ApiErrorResponse = {
      error: "AI response failed plan validation",
      code: "PLAN_VALIDATION_FAILED",
      details: planCheck.errors,
    };
    return createJsonResponse(errorPayload, 422, rateLimitHeaders);
  }

  const responsePayload: GenerateWeekResponse = {
    plan: planCheck.plan as NextWeekPlanResult,
  };
  return createJsonResponse(responsePayload, 200, rateLimitHeaders);
});
