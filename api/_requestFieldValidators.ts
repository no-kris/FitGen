import { normalizeWeekday } from "../src/shared/validation";
import type { Weekday } from "../src/shared/validation";
import { normalizeProfileText } from "../src/shared/normalizeProfileText";
import { MAX_TEXT_INPUT_LENGTH } from "../src/shared/inputLimits";

const DURATION_STRING_PATTERN = /^\s*\d+(?:\.\d+)?\s*$/;
const INTEGER_STRING_PATTERN = /^\s*\d+\s*$/;

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; errors: string[] };

/** Validates a required trimmed string within [1, maxLength] characters. */
export function validateRequiredString(
  value: unknown,
  fieldPath: string,
  maxLength: number,
  errors: string[]
): string {
  if (typeof value !== "string") {
    errors.push(`${fieldPath}: must be a non-empty string`);
    return "";
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > maxLength) {
    errors.push(`${fieldPath}: must be between 1 and ${maxLength} characters`);
    return "";
  }
  return trimmed;
}

/** Validates an optional string (null/undefined -> "") bounded by maxLength characters. */
export function validateOptionalTrimmedString(
  value: unknown,
  fieldPath: string,
  maxLength: number,
  errors: string[]
): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" || value.length > maxLength) {
    errors.push(`${fieldPath}: must be a string of at most ${maxLength} characters`);
    return "";
  }
  return value.trim();
}

/** Validates 1..7 weekday entries, canonicalizing and deduplicating in first-seen order. */
export function validateSelectedDays(
  value: unknown,
  fieldPath: string,
  errors: string[]
): Weekday[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 7) {
    errors.push(`${fieldPath}: must be an array with 1 to 7 weekday entries`);
    return [];
  }

  const seen = new Set<Weekday>();
  const canonicalDays: Weekday[] = [];

  value.forEach((entry, index) => {
    const canonical = normalizeWeekday(entry);
    if (!canonical) {
      errors.push(`${fieldPath}[${index}]: must be a valid weekday name`);
      return;
    }
    if (!seen.has(canonical)) {
      seen.add(canonical);
      canonicalDays.push(canonical);
    }
  });

  return canonicalDays;
}

/** Validates session duration in minutes (10..240) from a finite number or numeric string. */
export function validateDuration(value: unknown, errors: string[]): number {
  let parsed = Number.NaN;
  if (typeof value === "number") {
    if (Number.isFinite(value)) parsed = value;
  } else if (typeof value === "string" && DURATION_STRING_PATTERN.test(value)) {
    parsed = Number(value);
  }

  const rounded = Math.round(parsed);
  if (!Number.isFinite(parsed) || !Number.isInteger(rounded) || rounded < 10 || rounded > 240) {
    errors.push("duration: must be a number between 10 and 240");
    return 0;
  }
  return rounded;
}

/** Validates program length in weeks (1..52) from a safe integer or integer string. */
export function validateWeeks(value: unknown, errors: string[]): number {
  let parsed = Number.NaN;
  if (typeof value === "number") {
    if (Number.isSafeInteger(value)) parsed = value;
  } else if (typeof value === "string" && INTEGER_STRING_PATTERN.test(value)) {
    parsed = Number(value.trim());
  }

  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 52) {
    errors.push("weeks: must be an integer between 1 and 52");
    return 0;
  }
  return parsed;
}

/** Strictly validates optional profile text (exclusions/priorities) as string or string[]. */
export function validateStrictOptionalProfileText(
  value: unknown,
  fieldPath: string,
  errors: string[]
): string {
  if (value === undefined || value === null) return "None";

  if (typeof value === "string") {
    if (value.length > MAX_TEXT_INPUT_LENGTH) {
      errors.push(`${fieldPath}: must be at most ${MAX_TEXT_INPUT_LENGTH} characters`);
      return "None";
    }
    return normalizeProfileText(value);
  }

  if (Array.isArray(value)) {
    if (value.length > 20) {
      errors.push(`${fieldPath}: must contain at most 20 items`);
      return "None";
    }
    let hasInvalidItem = false;
    value.forEach((item, index) => {
      if (typeof item !== "string" || item.length > 100) {
        hasInvalidItem = true;
        errors.push(`${fieldPath}[${index}]: must be a string of at most 100 characters`);
      }
    });
    return hasInvalidItem ? "None" : normalizeProfileText(value);
  }

  errors.push(`${fieldPath}: must be a string or an array of strings`);
  return "None";
}

/** Leniently validates optional profile text, rejecting strings over MAX_TEXT_INPUT_LENGTH characters. */
export function validateLenientOptionalProfileText(
  value: unknown,
  fieldPath: string,
  errors: string[]
): string {
  if (typeof value === "string" && value.length > MAX_TEXT_INPUT_LENGTH) {
    errors.push(`${fieldPath}: must be at most ${MAX_TEXT_INPUT_LENGTH} characters`);
    return "None";
  }
  return normalizeProfileText(value);
}
