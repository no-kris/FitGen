import { isPlainObject, normalizeWeekday } from "../src/shared/validation";
import type { Weekday } from "../src/shared/validation";
import { parseSetsCount } from "../src/shared/parseSetsCount";
import { DEFAULT_REST_SECONDS, parseStrictRestSeconds } from "../src/shared/parseRestSeconds";
import { sanitizeOptionalString } from "./_validatePlanOptions";
import type { Exercise, PlanDay, PlanWeek } from "../src/types/plan";

export interface SanitizedExercise extends Exercise {
  sets: number;
  restSeconds: number;
  notes: string;
  alternatives: string[];
}

export interface SanitizedPlanDay extends PlanDay {
  dayNumber: number;
  exercises: SanitizedExercise[];
}

export interface SanitizedPlanWeek extends PlanWeek {
  description: string;
  coachNotes: string;
  schedule: SanitizedPlanDay[];
}

export interface WeekValidationContext {
  selectedDaysSet: Set<Weekday> | null;
  expectedWeekNumber: number | undefined;
}

function sanitizeRestSeconds(exercise: Record<string, unknown>): number {
  return parseStrictRestSeconds(exercise.restSeconds) ?? parseStrictRestSeconds(exercise.rest) ?? DEFAULT_REST_SECONDS;
}

function sanitizeAlternatives(rawAlternatives: unknown, exerciseName: string): string[] {
  if (!Array.isArray(rawAlternatives)) return [];
  const lowerExerciseName = exerciseName.toLowerCase();
  const seen = new Set<string>();
  const sanitized: string[] = [];

  for (const item of rawAlternatives) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (lower === lowerExerciseName || seen.has(lower)) continue;
    seen.add(lower);
    sanitized.push(trimmed);
  }
  return sanitized;
}

function hasValidUniqueDayNumbers(rawSchedule: unknown[]): boolean {
  const seen = new Set<number>();
  for (const day of rawSchedule) {
    if (
      !isPlainObject(day) ||
      typeof day.dayNumber !== "number" ||
      !Number.isInteger(day.dayNumber) ||
      day.dayNumber < 1 ||
      seen.has(day.dayNumber)
    ) {
      return false;
    }
    seen.add(day.dayNumber);
  }
  return true;
}

/** Validates and sanitizes a single exercise entry from an AI-generated workout plan. */
export function validateExercise(rawExercise: unknown, path: string, errors: string[]): SanitizedExercise | null {
  if (!isPlainObject(rawExercise)) {
    errors.push(`${path}: must be a plain object`);
    return null;
  }

  let name = "";
  if (typeof rawExercise.name !== "string" || rawExercise.name.trim().length === 0) {
    errors.push(`${path}.name: must be a non-empty string`);
  } else {
    name = rawExercise.name.trim();
  }

  let reps = "";
  if (typeof rawExercise.reps === "string" && rawExercise.reps.trim().length > 0) {
    reps = rawExercise.reps.trim();
  } else if (typeof rawExercise.reps === "number" && Number.isFinite(rawExercise.reps) && rawExercise.reps > 0) {
    reps = String(rawExercise.reps);
  } else {
    errors.push(`${path}.reps: must be a non-empty string or positive number`);
  }

  const sets = parseSetsCount(rawExercise.sets);
  const restSeconds = sanitizeRestSeconds(rawExercise);
  return { name, sets, reps, restSeconds, rest: `${restSeconds}s`, notes: sanitizeOptionalString(rawExercise.notes), alternatives: sanitizeAlternatives(rawExercise.alternatives, name) };
}

/** Validates and sanitizes a single week entry, including schedule days and exercises. */
export function validateWeek(rawWeek: unknown, weekIndex: number, context: WeekValidationContext, errors: string[]): SanitizedPlanWeek | null {
  const weekPath = `weeks[${weekIndex}]`;
  if (!isPlainObject(rawWeek)) {
    errors.push(`${weekPath}: must be a plain object`);
    return null;
  }

  let weekNumber = 0;
  if (typeof rawWeek.weekNumber !== "number" || !Number.isInteger(rawWeek.weekNumber) || rawWeek.weekNumber < 1) {
    errors.push(`${weekPath}.weekNumber: must be a positive integer (>= 1)`);
  } else {
    weekNumber = rawWeek.weekNumber;
    if (context.expectedWeekNumber !== undefined && weekNumber !== context.expectedWeekNumber) {
      errors.push(`${weekPath}.weekNumber: expected ${context.expectedWeekNumber}, received ${weekNumber}`);
    }
  }

  const description = sanitizeOptionalString(rawWeek.description);
  const coachNotes = sanitizeOptionalString(rawWeek.coachNotes);

  if (!Array.isArray(rawWeek.schedule) || rawWeek.schedule.length === 0) {
    errors.push(`${weekPath}.schedule: must be a non-empty array`);
    return null;
  }

  const preserveDayNumbers = hasValidUniqueDayNumbers(rawWeek.schedule);
  const seenDays = new Set<string>();
  const sanitizedSchedule: SanitizedPlanDay[] = [];

  rawWeek.schedule.forEach((rawDay, dayIndex) => {
    const dayPath = `${weekPath}.schedule[${dayIndex}]`;
    if (!isPlainObject(rawDay)) {
      errors.push(`${dayPath}: must be a plain object`);
      return;
    }

    let dayName = "";
    if (typeof rawDay.dayName !== "string" || rawDay.dayName.trim().length === 0) {
      errors.push(`${dayPath}.dayName: must be a non-empty string`);
    } else {
      const trimmedDay = rawDay.dayName.trim();
      const canonicalDay = normalizeWeekday(trimmedDay);
      dayName = canonicalDay ?? trimmedDay;
      if (context.selectedDaysSet && (!canonicalDay || !context.selectedDaysSet.has(canonicalDay))) {
        errors.push(`${dayPath}.dayName: "${dayName}" is not in selectedDays`);
      }
      const dayKey = dayName.toLowerCase();
      if (seenDays.has(dayKey)) {
        errors.push(`${dayPath}.dayName: duplicate day "${dayName}"`);
      } else {
        seenDays.add(dayKey);
      }
    }

    let focus = "";
    if (typeof rawDay.focus !== "string" || rawDay.focus.trim().length === 0) {
      errors.push(`${dayPath}.focus: must be a non-empty string`);
    } else {
      focus = rawDay.focus.trim();
    }

    const sanitizedExercises: SanitizedExercise[] = [];
    if (!Array.isArray(rawDay.exercises) || rawDay.exercises.length === 0) {
      errors.push(`${dayPath}.exercises: must be a non-empty array`);
    } else {
      rawDay.exercises.forEach((rawExercise, exIndex) => {
        const ex = validateExercise(rawExercise, `${dayPath}.exercises[${exIndex}]`, errors);
        if (ex) sanitizedExercises.push(ex);
      });
    }

    const dayNumber =
      preserveDayNumbers && typeof rawDay.dayNumber === "number" ? rawDay.dayNumber : dayIndex + 1;
    sanitizedSchedule.push({ dayNumber, dayName, focus, exercises: sanitizedExercises });
  });

  return { weekNumber, description, coachNotes, schedule: sanitizedSchedule };
}
