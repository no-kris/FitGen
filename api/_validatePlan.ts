import { isPlainObject } from "../src/shared/validation";
import type { NextWeekPlanResult, WorkoutPlan } from "../src/types/plan";
import {
  parsePositiveInt,
  sanitizeOptionalString,
  validatePlanOptions,
} from "./_validatePlanOptions";
import type { ValidatePlanOptions } from "./_validatePlanOptions";
import { validateWeek } from "./_validatePlanWeek";
import type { SanitizedPlanWeek } from "./_validatePlanWeek";

export type {
  PlanValidationMode,
  ValidatePlanOptions,
} from "./_validatePlanOptions";
export type {
  SanitizedExercise,
  SanitizedPlanDay,
  SanitizedPlanWeek,
} from "./_validatePlanWeek";

export interface ValidatedInitialPlan extends WorkoutPlan {
  description: string;
  weeks: SanitizedPlanWeek[];
}

export interface ValidatedWeekPlan extends NextWeekPlanResult {
  weeks: SanitizedPlanWeek[];
}

export interface ValidatePlanFailure {
  ok: false;
  errors: string[];
}

export interface ValidateInitialPlanSuccess {
  ok: true;
  plan: ValidatedInitialPlan;
}

export interface ValidateWeekPlanSuccess {
  ok: true;
  plan: ValidatedWeekPlan;
}

export type ValidatePlanResult =
  | ValidateInitialPlanSuccess
  | ValidateWeekPlanSuccess
  | ValidatePlanFailure;

/**
 * Strictly validates and sanitizes an AI-generated workout plan payload.
 * Pure, deterministic, Edge-safe, never mutates input, never emits undefined values.
 */
export function validatePlan(
  rawPlan: unknown,
  options: ValidatePlanOptions & { mode: "week" }
): ValidateWeekPlanSuccess | ValidatePlanFailure;
export function validatePlan(
  rawPlan: unknown,
  options?: ValidatePlanOptions & { mode?: "initial" }
): ValidateInitialPlanSuccess | ValidatePlanFailure;
export function validatePlan(
  rawPlan: unknown,
  options?: ValidatePlanOptions
): ValidatePlanResult;
export function validatePlan(
  rawPlan: unknown,
  options: unknown = {}
): ValidatePlanResult {
  const parsedOptions = validatePlanOptions(options);
  if (parsedOptions.ok === false) {
    return { ok: false, errors: parsedOptions.errors };
  }

  const { mode, selectedDaysSet, expectedWeekNumber, expectedTotalWeeks } =
    parsedOptions;

  if (!isPlainObject(rawPlan)) {
    return { ok: false, errors: ["plan: must be a plain object"] };
  }

  const errors: string[] = [];
  let sanitizedProgramName = "";
  let rawWeeks: unknown[] | null = null;
  let isBareWeek = false;

  if (mode === "initial") {
    if (
      typeof rawPlan.programName !== "string" ||
      rawPlan.programName.trim().length === 0
    ) {
      errors.push("programName: must be a non-empty string");
    } else {
      sanitizedProgramName = rawPlan.programName.trim();
    }

    if (!Array.isArray(rawPlan.weeks) || rawPlan.weeks.length === 0) {
      errors.push("weeks: must be a non-empty array");
    } else {
      rawWeeks = rawPlan.weeks;
      if (expectedWeekNumber !== undefined && rawWeeks.length !== 1) {
        errors.push(
          "weeks: must contain exactly 1 week when expectedWeekNumber is specified"
        );
      }
    }
  } else {
    if (rawPlan.weeks !== undefined) {
      if (!Array.isArray(rawPlan.weeks) || rawPlan.weeks.length !== 1) {
        errors.push("weeks: must be an array with 1 week");
      } else {
        rawWeeks = rawPlan.weeks;
      }
    } else if (rawPlan.schedule !== undefined) {
      isBareWeek = true;
      rawWeeks = [rawPlan];
    } else {
      errors.push("weeks: must be an array with 1 week");
    }
  }

  const sanitizedWeeks: SanitizedPlanWeek[] = [];
  if (rawWeeks) {
    const context = { selectedDaysSet, expectedWeekNumber };
    rawWeeks.forEach((rawWeek, weekIndex) => {
      const sanitizedWeek = validateWeek(rawWeek, weekIndex, context, errors);
      if (sanitizedWeek) {
        sanitizedWeeks.push(sanitizedWeek);
      }
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  if (mode === "initial") {
    const totalWeeks =
      expectedTotalWeeks ??
      parsePositiveInt(rawPlan.totalWeeks) ??
      sanitizedWeeks.length;

    return {
      ok: true,
      plan: {
        programName: sanitizedProgramName,
        description: sanitizeOptionalString(rawPlan.description),
        totalWeeks,
        weeks: sanitizedWeeks,
      },
    };
  }

  const weekPlan: ValidatedWeekPlan = {
    ...(!isBareWeek &&
    typeof rawPlan.programName === "string" &&
    rawPlan.programName.trim().length > 0
      ? { programName: rawPlan.programName.trim() }
      : {}),
    ...(!isBareWeek &&
    typeof rawPlan.description === "string" &&
    rawPlan.description.trim().length > 0
      ? { description: rawPlan.description.trim() }
      : {}),
    weeks: sanitizedWeeks,
  };

  return { ok: true, plan: weekPlan };
}

export default validatePlan;
