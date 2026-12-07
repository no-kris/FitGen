import type { NextWeekPlanResult, WorkoutPlan } from "./plan";
import type { WorkoutLogEntry } from "./workout";

export interface GeneratePlanRequest {
  goal: string;
  level: string;
  selectedDays: string[];
  equipment: string;
  duration: number;
  weeks: number;
  exclusions: string;
  priorities: string;
}

export interface GeneratePlanResponse {
  plan: WorkoutPlan;
}

export interface GenerateWeekProfilePayload {
  goal: string;
  level: string;
  equipment: string;
  selectedDays: string[];
  duration?: number;
  exclusions: string;
  priorities: string;
}

export interface GenerateWeekExerciseSummary {
  name: string;
}

export interface GenerateWeekDaySummary {
  dayNumber?: number;
  dayName: string;
  focus: string;
  exercises: GenerateWeekExerciseSummary[];
}

export interface GenerateWeekLastWeekSummary {
  weekNumber: number;
  schedule: GenerateWeekDaySummary[];
}

export interface GenerateWeekRequest {
  profile: GenerateWeekProfilePayload;
  programName: string;
  lastWeek: GenerateWeekLastWeekSummary;
  recentWorkouts: WorkoutLogEntry[];
  feedback: string;
}

export interface GenerateWeekResponse {
  plan: NextWeekPlanResult;
}

export type ApiErrorCode =
  | "INVALID_REQUEST"
  | "INVALID_TOKEN"
  | "ANONYMOUS_NOT_ALLOWED"
  | "USER_DISABLED"
  | "MISSING_TOKEN"
  | "INVALID_AI_OUTPUT"
  | "PLAN_VALIDATION_FAILED"
  | "INVALID_RESPONSE"
  | "RATE_LIMIT_EXCEEDED"
  | "RATE_LIMIT_UNAVAILABLE"
  | "CONFIG_ERROR"
  | "UPSTREAM_ERROR"
  | "UPSTREAM_INVALID_RESPONSE"
  | "UPSTREAM_TIMEOUT"
  | "TIMEOUT"
  | "NETWORK_ERROR";

export interface ApiErrorResponse {
  error: string;
  code?: ApiErrorCode | string;
  details?: string[];
  retryAfterSeconds?: number;
  limit?: number;
  windowSeconds?: number;
}

export interface ApiRequestOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
  baseUrl?: string;
}
