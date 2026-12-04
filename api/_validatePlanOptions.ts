import { isPlainObject, normalizeWeekday } from "../src/shared/validation";
import type { Weekday } from "../src/shared/validation";

export type PlanValidationMode = "initial" | "week";

export interface ValidatePlanOptions {
  mode?: PlanValidationMode;
  selectedDays?: string[];
  expectedWeekNumber?: number;
  expectedTotalWeeks?: number;
}

export type ValidatePlanOptionsResult =
  | { ok: false; errors: string[] }
  | {
      ok: true;
      mode: PlanValidationMode;
      selectedDaysSet: Set<Weekday> | null;
      expectedWeekNumber: number | undefined;
      expectedTotalWeeks: number | undefined;
    };

/**
 * Parses a positive safe integer (>= 1) from a number or trimmed digit string.
 */
export function parsePositiveInt(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value >= 1 ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^\d+$/.test(trimmed)) {
      const parsed = Number(trimmed);
      return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null;
    }
  }
  return null;
}

/**
 * Trims a string value or falls back to an empty string for non-strings.
 */
export function sanitizeOptionalString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Validates options passed to `validatePlan` and normalizes `selectedDays` to a Set of Weekdays.
 */
export function validatePlanOptions(
  options: unknown
): ValidatePlanOptionsResult {
  let opts: Record<string, unknown>;
  if (options === undefined) {
    opts = {};
  } else if (isPlainObject(options)) {
    opts = options;
  } else {
    return {
      ok: false,
      errors: ["options: must be a plain object"],
    };
  }
  const errors: string[] = [];

  const rawMode = opts.mode === undefined ? "initial" : opts.mode;
  let mode: PlanValidationMode = "initial";
  if (rawMode === "initial" || rawMode === "week") {
    mode = rawMode;
  } else {
    errors.push('mode: must be "initial" or "week"');
  }

  let selectedDaysSet: Set<Weekday> | null = null;
  if (opts.selectedDays !== undefined) {
    if (!Array.isArray(opts.selectedDays) || opts.selectedDays.length === 0) {
      errors.push(
        "selectedDays: must be a non-empty array of valid weekday names"
      );
    } else {
      const normalizedDays = new Set<Weekday>();
      opts.selectedDays.forEach((day, idx) => {
        const canonical = normalizeWeekday(day);
        if (!canonical) {
          errors.push(`selectedDays[${idx}]: must be a valid weekday name`);
        } else {
          normalizedDays.add(canonical);
        }
      });
      selectedDaysSet = normalizedDays;
    }
  }

  let expectedWeekNumber: number | undefined;
  if (opts.expectedWeekNumber !== undefined) {
    if (
      typeof opts.expectedWeekNumber !== "number" ||
      !Number.isInteger(opts.expectedWeekNumber) ||
      opts.expectedWeekNumber < 1
    ) {
      errors.push("expectedWeekNumber: must be a positive integer (>= 1)");
    } else {
      expectedWeekNumber = opts.expectedWeekNumber;
    }
  }

  let expectedTotalWeeks: number | undefined;
  if (opts.expectedTotalWeeks !== undefined) {
    if (
      typeof opts.expectedTotalWeeks !== "number" ||
      !Number.isInteger(opts.expectedTotalWeeks) ||
      opts.expectedTotalWeeks < 1
    ) {
      errors.push("expectedTotalWeeks: must be a positive integer (>= 1)");
    } else {
      expectedTotalWeeks = opts.expectedTotalWeeks;
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    mode,
    selectedDaysSet,
    expectedWeekNumber,
    expectedTotalWeeks,
  };
}
