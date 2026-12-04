import { isPlainObject } from "../src/shared/validation";
import type { Weekday } from "../src/shared/validation";
import type {
  GenerateWeekDaySummary,
  GenerateWeekExerciseSummary,
  GenerateWeekLastWeekSummary,
  GenerateWeekProfilePayload,
} from "../src/types/api";
import { resolveDurationMinutes } from "./_promptFormatters";
import {
  validateLenientOptionalProfileText,
  validateOptionalTrimmedString,
  validateRequiredString,
  validateSelectedDays,
} from "./_requestFieldValidators";
import type { ValidationResult } from "./_requestFieldValidators";

export interface NormalizedGenerateWeekProfile extends GenerateWeekProfilePayload {
  selectedDays: Weekday[];
  duration: number;
}

export interface NormalizedGenerateWeekBody {
  profile: NormalizedGenerateWeekProfile;
  programName: string;
  lastWeek: GenerateWeekLastWeekSummary;
  recentWorkouts: Record<string, unknown>[];
  feedback: string;
}

function validateWeekProfile(
  rawProfile: unknown,
  errors: string[]
): NormalizedGenerateWeekProfile | null {
  if (!isPlainObject(rawProfile)) {
    errors.push("profile: must be a plain object");
    return null;
  }

  const goal = validateRequiredString(rawProfile.goal, "profile.goal", 100, errors);
  const level = validateRequiredString(rawProfile.level, "profile.level", 100, errors);
  const equipment = validateRequiredString(rawProfile.equipment, "profile.equipment", 150, errors);
  const selectedDays = validateSelectedDays(rawProfile.selectedDays, "profile.selectedDays", errors);
  const duration = resolveDurationMinutes(rawProfile.duration);
  const exclusions = validateLenientOptionalProfileText(rawProfile.exclusions, "profile.exclusions", errors);
  const priorities = validateLenientOptionalProfileText(rawProfile.priorities, "profile.priorities", errors);

  return { goal, level, equipment, selectedDays, duration, exclusions, priorities };
}

function validateLastWeek(
  rawLastWeek: unknown,
  errors: string[]
): GenerateWeekLastWeekSummary | null {
  if (!isPlainObject(rawLastWeek)) {
    errors.push("lastWeek: must be a plain object");
    return null;
  }

  let weekNumber = 0;
  if (
    typeof rawLastWeek.weekNumber !== "number" ||
    !Number.isSafeInteger(rawLastWeek.weekNumber) ||
    rawLastWeek.weekNumber < 1 ||
    rawLastWeek.weekNumber > 100
  ) {
    errors.push("lastWeek.weekNumber: must be an integer between 1 and 100");
  } else {
    weekNumber = rawLastWeek.weekNumber;
  }

  const normalizedSchedule: GenerateWeekDaySummary[] = [];
  if (
    !Array.isArray(rawLastWeek.schedule) ||
    rawLastWeek.schedule.length < 1 ||
    rawLastWeek.schedule.length > 7
  ) {
    errors.push("lastWeek.schedule: must be an array with 1 to 7 day entries");
  } else {
    rawLastWeek.schedule.forEach((rawDay, dayIndex) => {
      const dayPath = `lastWeek.schedule[${dayIndex}]`;
      if (!isPlainObject(rawDay)) {
        errors.push(`${dayPath}: must be a plain object`);
        return;
      }

      const dayName = validateRequiredString(rawDay.dayName, `${dayPath}.dayName`, 50, errors);
      const focus = validateRequiredString(rawDay.focus, `${dayPath}.focus`, 150, errors);

      const normalizedExercises: GenerateWeekExerciseSummary[] = [];
      if (
        !Array.isArray(rawDay.exercises) ||
        rawDay.exercises.length < 1 ||
        rawDay.exercises.length > 30
      ) {
        errors.push(`${dayPath}.exercises: must be an array with 1 to 30 exercises`);
      } else {
        rawDay.exercises.forEach((rawEx, exIndex) => {
          const exPath = `${dayPath}.exercises[${exIndex}]`;
          if (!isPlainObject(rawEx)) {
            errors.push(`${exPath}: must be a plain object`);
            return;
          }
          const name = validateRequiredString(rawEx.name, `${exPath}.name`, 150, errors);
          normalizedExercises.push({ name });
        });
      }

      normalizedSchedule.push({
        ...(typeof rawDay.dayNumber === "number" && Number.isSafeInteger(rawDay.dayNumber)
          ? { dayNumber: rawDay.dayNumber }
          : {}),
        dayName,
        focus,
        exercises: normalizedExercises,
      });
    });
  }

  return { weekNumber, schedule: normalizedSchedule };
}

function validateRecentWorkouts(
  rawWorkouts: unknown,
  errors: string[]
): Record<string, unknown>[] {
  if (rawWorkouts === undefined || rawWorkouts === null) return [];
  if (!Array.isArray(rawWorkouts) || rawWorkouts.length > 50) {
    errors.push("recentWorkouts: must be an array with at most 50 workout entries");
    return [];
  }
  const normalized: Record<string, unknown>[] = [];
  rawWorkouts.forEach((entry, index) => {
    if (!isPlainObject(entry)) {
      errors.push(`recentWorkouts[${index}]: must be a plain object`);
      return;
    }
    normalized.push(entry);
  });
  return normalized;
}

/** Validates and normalizes the request payload for POST /api/generateWeek. */
export function validateGenerateWeekBody(
  body: unknown
): ValidationResult<NormalizedGenerateWeekBody> {
  if (!isPlainObject(body)) {
    return { ok: false, errors: ["body: must be a plain object"] };
  }

  const errors: string[] = [];
  const normalizedProfile = validateWeekProfile(body.profile, errors);
  const programName = validateOptionalTrimmedString(body.programName, "programName", 200, errors);
  const normalizedLastWeek = validateLastWeek(body.lastWeek, errors);
  const recentWorkouts = validateRecentWorkouts(body.recentWorkouts, errors);
  const feedback = validateOptionalTrimmedString(body.feedback, "feedback", 1000, errors);

  if (errors.length > 0 || normalizedProfile === null || normalizedLastWeek === null) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      profile: normalizedProfile,
      programName,
      lastWeek: normalizedLastWeek,
      recentWorkouts,
      feedback,
    },
  };
}
