import { normalizeProfileText } from "../src/shared/normalizeProfileText";
import { isPlainObject } from "../src/shared/validation";
import type { GenerateWeekLastWeekSummary } from "../src/types/api";

export { normalizeProfileText };

export const DEFAULT_DURATION_MINUTES = 60;

export const NO_RECENT_WORKOUTS_TEXT =
  "No logs recorded yet (assume standard progression).";

/**
 * Resolves canonical session duration in minutes, falling back to 60 minutes.
 */
export function resolveDurationMinutes(rawDuration: unknown): number {
  if (
    typeof rawDuration === "number" ||
    (typeof rawDuration === "string" && rawDuration.trim() !== "")
  ) {
    const parsed = Number(rawDuration);
    const rounded = Math.round(parsed);
    if (Number.isFinite(parsed) && rounded > 0) {
      return rounded;
    }
  }
  return DEFAULT_DURATION_MINUTES;
}

/**
 * Formats the most recent 10 workout logs for next-week prompt context.
 * Supports both flat and legacy nested workout log shapes.
 */
export function formatRecentWorkouts(recentWorkouts: unknown): string {
  if (!Array.isArray(recentWorkouts) || recentWorkouts.length === 0) {
    return NO_RECENT_WORKOUTS_TEXT;
  }

  const validLogs = recentWorkouts.slice(-10).filter(isPlainObject);

  if (validLogs.length === 0) {
    return NO_RECENT_WORKOUTS_TEXT;
  }

  return validLogs
    .map((log) => {
      const nestedWorkout = isPlainObject(log.workout) ? log.workout : null;
      const focus =
        typeof log.focus === "string" && log.focus.trim()
          ? log.focus.trim()
          : nestedWorkout &&
              typeof nestedWorkout.focus === "string" &&
              nestedWorkout.focus.trim()
            ? nestedWorkout.focus.trim()
            : "Workout";
      const exerciseCount = Array.isArray(log.logs) ? log.logs.length : 0;
      const rawDurationSec =
        typeof log.duration === "number" &&
        Number.isFinite(log.duration) &&
        log.duration > 0
          ? log.duration
          : 0;
      const durationMinutes = Math.floor(rawDurationSec / 60);

      return `${focus}: ${exerciseCount} exercises completed. Duration: ${durationMinutes} minutes.`;
    })
    .join("\n");
}

/**
 * Serializes the previous week's schedule summary for next-week prompt context.
 */
export function formatPreviousWeekSummary(
  lastWeek: GenerateWeekLastWeekSummary
): string {
  return JSON.stringify(
    lastWeek.schedule.map((d) => ({
      day: d.dayName,
      focus: d.focus,
      exercises: d.exercises.map((e) => e.name),
    }))
  );
}

/**
 * Maps an equipment label to a prompt-ready equipment constraint instruction.
 */
export function getEquipmentInstruction(equipment: string): string {
  switch (equipment.trim().toLowerCase()) {
    case "full gym":
      return "Use a full gym with a wide range of equipment to perform a variety of exercises.";
    case "home gym (basic equipment)":
      return "Use basic equipment at home, such as dumbbells, resistance bands, and a mat.";
    case "bodyweight":
      return "Use only bodyweight exercises to perform a variety of exercises.";
    default:
      return `Use only the user's available equipment: ${equipment}.`;
  }
}

/**
 * Maps a primary fitness goal label to a prompt-ready training specificity instruction.
 */
export function getGoalInstruction(goal: string): string {
  switch (goal.trim().toLowerCase()) {
    case "build muscle":
      return "Focus on higher reps (8-12), moderate weights, and shorter rest periods (2-3m) to build muscle.";
    case "lose weight":
      return "Focus on metabolic conditioning, high reps (12-15+), circuit training or supersets, and short rest periods (1-2m) to keep heart rate up.";
    case "gain strength":
      return "Focus on lower reps (4-6), heavy weights, and longer rest periods (3-5m) to maximize strength.";
    default:
      return `Tailor reps, intensity, and rest periods specifically to achieve: ${goal}.`;
  }
}
