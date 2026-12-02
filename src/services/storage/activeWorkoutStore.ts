import type {
  ActiveWorkoutDraft,
  ActiveWorkoutSession,
  ExerciseLog,
} from "../../types";

export const STORAGE_KEYS = {
  ACTIVE_WORKOUT: "fitgen:active:v1",
  LEGACY_ACTIVE_WORKOUT: "fitgen-active",
} as const;

export interface ActiveWorkoutSaveInput {
  weekNumber?: number;
  dayNumber?: number | null;
  dayName?: string;
  focus?: string;
  workout?: ActiveWorkoutSession | null;
  logs?: ExerciseLog[] | null;
  elapsed?: number;
}

export interface WorkoutDayIdentity {
  weekNumber?: number;
  dayNumber?: number | null;
  dayName?: string;
}

export interface ActiveWorkoutStore {
  save: (payload: ActiveWorkoutSaveInput | null | undefined) => void;
  load: () => ActiveWorkoutDraft | null;
  clear: () => void;
  matchesDay: (
    saved: WorkoutDayIdentity | null | undefined,
    day: WorkoutDayIdentity | null | undefined
  ) => boolean;
}

const ACTIVE_KEY_PREFIXES = ["fitgen-active", "fitgen:active"] as const;

interface RawActiveWorkoutPayload {
  weekNumber?: unknown;
  dayNumber?: unknown;
  dayName?: unknown;
  focus?: unknown;
  workout?: unknown;
  logs?: unknown;
  elapsed?: unknown;
}

interface RawWorkoutFields {
  weekNumber?: unknown;
  dayNumber?: unknown;
  dayName?: unknown;
  focus?: unknown;
}

function normalizePayload(parsed: unknown): ActiveWorkoutDraft | null {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }

  const record = parsed as RawActiveWorkoutPayload;
  const rawWorkout =
    record.workout &&
    typeof record.workout === "object" &&
    !Array.isArray(record.workout)
      ? (record.workout as RawWorkoutFields)
      : null;

  const weekNumber = record.weekNumber ?? rawWorkout?.weekNumber;
  const rawDayNumber = record.dayNumber ?? rawWorkout?.dayNumber ?? null;
  const rawDayName = record.dayName ?? rawWorkout?.dayName ?? "";
  const rawFocus = record.focus ?? rawWorkout?.focus ?? "";

  const hasValidWeek =
    typeof weekNumber === "number" && Number.isFinite(weekNumber);
  const hasValidDayNumber =
    typeof rawDayNumber === "number" && Number.isFinite(rawDayNumber);
  const hasValidDayName =
    typeof rawDayName === "string" && rawDayName.length > 0;

  if (!hasValidWeek || (!hasValidDayNumber && !hasValidDayName)) {
    return null;
  }

  return {
    weekNumber,
    dayNumber: hasValidDayNumber ? rawDayNumber : null,
    dayName: typeof rawDayName === "string" ? rawDayName : "",
    focus: typeof rawFocus === "string" ? rawFocus : "",
    workout: (record.workout ?? null) as ActiveWorkoutSession | null,
    logs: Array.isArray(record.logs) ? (record.logs as ExerciseLog[]) : null,
    elapsed:
      typeof record.elapsed === "number" &&
      Number.isFinite(record.elapsed) &&
      record.elapsed >= 0
        ? record.elapsed
        : 0,
  };
}

export const activeWorkoutStore: ActiveWorkoutStore = {
  save(payload) {
    try {
      const normalized = {
        weekNumber: payload?.weekNumber ?? payload?.workout?.weekNumber,
        dayNumber: payload?.dayNumber ?? payload?.workout?.dayNumber ?? null,
        dayName: payload?.dayName ?? payload?.workout?.dayName ?? "",
        focus: payload?.focus ?? payload?.workout?.focus ?? "",
        workout: payload?.workout ?? null,
        logs: Array.isArray(payload?.logs) ? payload.logs : null,
        elapsed:
          typeof payload?.elapsed === "number" &&
          Number.isFinite(payload.elapsed) &&
          payload.elapsed >= 0
            ? payload.elapsed
            : 0,
      };
      localStorage.setItem(
        STORAGE_KEYS.ACTIVE_WORKOUT,
        JSON.stringify(normalized)
      );
      localStorage.removeItem(STORAGE_KEYS.LEGACY_ACTIVE_WORKOUT);
    } catch (error) {
      console.error("Error saving active workout:", error);
    }
  },

  load() {
    try {
      const raw =
        localStorage.getItem(STORAGE_KEYS.ACTIVE_WORKOUT) ??
        localStorage.getItem(STORAGE_KEYS.LEGACY_ACTIVE_WORKOUT);
      if (!raw) {
        return null;
      }
      const parsed: unknown = JSON.parse(raw);
      return normalizePayload(parsed);
    } catch {
      return null;
    }
  },

  clear() {
    try {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_WORKOUT);
      localStorage.removeItem(STORAGE_KEYS.LEGACY_ACTIVE_WORKOUT);
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (
          typeof key === "string" &&
          ACTIVE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))
        ) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        localStorage.removeItem(key);
      }
    } catch (error) {
      console.error("Error clearing active workout:", error);
    }
  },

  matchesDay(saved, day) {
    if (!saved || !day) {
      return false;
    }
    if (saved.weekNumber !== day.weekNumber) {
      return false;
    }
    if (saved.dayNumber != null && day.dayNumber != null) {
      return saved.dayNumber === day.dayNumber;
    }
    return (
      typeof saved.dayName === "string" &&
      saved.dayName.length > 0 &&
      saved.dayName === day.dayName
    );
  },
};
