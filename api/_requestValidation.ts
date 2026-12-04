import { isPlainObject } from "../src/shared/validation";
import type { Weekday } from "../src/shared/validation";
import type { GeneratePlanRequest } from "../src/types/api";
import {
  validateDuration,
  validateRequiredString,
  validateSelectedDays,
  validateStrictOptionalProfileText,
  validateWeeks,
} from "./_requestFieldValidators";
import type { ValidationResult } from "./_requestFieldValidators";

export { validateGenerateWeekBody } from "./_validateGenerateWeekBody";
export type { ValidationResult } from "./_requestFieldValidators";
export type {
  NormalizedGenerateWeekBody,
  NormalizedGenerateWeekProfile,
} from "./_validateGenerateWeekBody";

export interface NormalizedGeneratePlanBody extends GeneratePlanRequest {
  selectedDays: Weekday[];
}

/**
 * Validates and normalizes the request payload for POST /api/generatePlan.
 */
export function validateGeneratePlanBody(
  body: unknown
): ValidationResult<NormalizedGeneratePlanBody> {
  if (!isPlainObject(body)) {
    return { ok: false, errors: ["body: must be a plain object"] };
  }

  const errors: string[] = [];

  const goal = validateRequiredString(body.goal, "goal", 100, errors);
  const level = validateRequiredString(body.level, "level", 100, errors);
  const equipment = validateRequiredString(
    body.equipment,
    "equipment",
    150,
    errors
  );
  const selectedDays = validateSelectedDays(
    body.selectedDays,
    "selectedDays",
    errors
  );
  const duration = validateDuration(body.duration, errors);
  const weeks = validateWeeks(body.weeks, errors);
  const exclusions = validateStrictOptionalProfileText(
    body.exclusions,
    "exclusions",
    errors
  );
  const priorities = validateStrictOptionalProfileText(
    body.priorities,
    "priorities",
    errors
  );

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      goal,
      level,
      selectedDays,
      equipment,
      duration,
      weeks,
      exclusions,
      priorities,
    },
  };
}
