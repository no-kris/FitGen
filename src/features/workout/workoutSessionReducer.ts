import type {
  ActiveWorkoutDraft,
  ActiveWorkoutSession,
  ExerciseLog,
  PlanDay,
  SetLog,
} from "../../types";
import { parseSetsCount } from "../../utils/parseSetsCount";
import {
  parseRestSeconds,
  parseStrictRestSeconds,
} from "../../utils/parseRestSeconds";

export type WorkoutSessionStatus = "idle" | "active" | "finishing";

export type SetLogEditableField = "weight" | "reps";

export interface ActiveRestState {
  exerciseIndex: number;
  durationSeconds: number;
}

export interface WorkoutSessionState {
  status: WorkoutSessionStatus;
  workout: ActiveWorkoutSession | null;
  logs: ExerciseLog[];
  elapsed: number;
  activeRest: ActiveRestState | null;
  saveError: string | null;
}

export type WorkoutAction =
  | {
      type: "START_WORKOUT";
      workout: ActiveWorkoutSession;
    }
  | {
      type: "RESUME_WORKOUT";
      workout: ActiveWorkoutSession;
      savedLogs?: ExerciseLog[] | null;
      elapsed?: number;
    }
  | {
      type: "UPDATE_SET";
      exerciseIndex: number;
      setIndex: number;
      field: SetLogEditableField;
      value: string;
    }
  | {
      type: "TOGGLE_SET_COMPLETE";
      exerciseIndex: number;
      setIndex: number;
    }
  | {
      type: "ADD_SET";
      exerciseIndex: number;
    }
  | {
      type: "REMOVE_SET";
      exerciseIndex: number;
      setIndex: number;
    }
  | {
      type: "START_REST";
      exerciseIndex: number;
      durationSeconds?: number;
    }
  | {
      type: "DISMISS_REST";
    }
  | {
      type: "FINISH_REQUEST";
      elapsed?: number;
    }
  | {
      type: "FINISH_SUCCESS";
    }
  | {
      type: "FINISH_ERROR";
      error?: string;
    }
  | {
      type: "DISCARD_WORKOUT";
    };

export const DEFAULT_FINISH_ERROR_MESSAGE =
  "Failed to save workout. Please try again.";

export const INITIAL_WORKOUT_SESSION_STATE: WorkoutSessionState = {
  status: "idle",
  workout: null,
  logs: [],
  elapsed: 0,
  activeRest: null,
  saveError: null,
};

function createEmptySetLog(): SetLog {
  return {
    weight: "",
    reps: "",
    completed: false,
  };
}

function cloneSetLog(set: Partial<SetLog> | null | undefined): SetLog {
  return {
    weight: typeof set?.weight === "string" ? set.weight : "",
    reps: typeof set?.reps === "string" ? set.reps : "",
    completed: Boolean(set?.completed),
  };
}

function isValidIndex(index: number, length: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < length;
}

function isValidElapsed(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function normalizeElapsed(value: unknown): number {
  return isValidElapsed(value) ? value : 0;
}

export function sanitizeNumericInput(value: string): string {
  return String(value ?? "").replace(/[^0-9]/g, "");
}

export function createInitialExerciseLogs(
  day: PlanDay | ActiveWorkoutSession | null | undefined
): ExerciseLog[] {
  if (!Array.isArray(day?.exercises)) {
    return [];
  }

  return day.exercises.map((exercise) => ({
    name: exercise.name,
    sets: Array.from(
      { length: parseSetsCount(exercise.sets) },
      createEmptySetLog
    ),
  }));
}

export function syncSavedLogsWithDay(
  savedLogs: ExerciseLog[] | null | undefined,
  day: PlanDay | ActiveWorkoutSession | null | undefined
): ExerciseLog[] | null {
  if (!Array.isArray(savedLogs)) {
    return null;
  }

  if (!Array.isArray(day?.exercises)) {
    return savedLogs.map((log) => ({
      name: typeof log?.name === "string" ? log.name : "",
      sets: Array.isArray(log?.sets) ? log.sets.map(cloneSetLog) : [],
    }));
  }

  return day.exercises.map((exercise, index) => {
    const savedLog = savedLogs[index];
    if (savedLog && Array.isArray(savedLog.sets)) {
      return {
        name: exercise.name || savedLog.name || "",
        sets: savedLog.sets.map(cloneSetLog),
      };
    }

    return {
      name: exercise.name,
      sets: Array.from(
        { length: parseSetsCount(exercise.sets) },
        createEmptySetLog
      ),
    };
  });
}

export function initWorkoutSessionState(
  initialWorkout?: ActiveWorkoutSession | null
): WorkoutSessionState {
  if (!initialWorkout || typeof initialWorkout !== "object") {
    return INITIAL_WORKOUT_SESSION_STATE;
  }

  if (
    Array.isArray(initialWorkout.logs) ||
    (typeof initialWorkout.elapsed === "number" &&
      Number.isFinite(initialWorkout.elapsed) &&
      initialWorkout.elapsed > 0)
  ) {
    return workoutSessionReducer(INITIAL_WORKOUT_SESSION_STATE, {
      type: "RESUME_WORKOUT",
      workout: initialWorkout,
    });
  }

  return workoutSessionReducer(INITIAL_WORKOUT_SESSION_STATE, {
    type: "START_WORKOUT",
    workout: initialWorkout,
  });
}

export function buildActiveWorkoutDraft(
  state: WorkoutSessionState,
  elapsedOverride?: number
): ActiveWorkoutDraft | null {
  if (!state.workout) {
    return null;
  }

  return {
    weekNumber: state.workout.weekNumber,
    dayNumber: state.workout.dayNumber ?? null,
    dayName: state.workout.dayName ?? "",
    focus: state.workout.focus ?? "",
    workout: state.workout,
    logs: state.logs,
    elapsed: isValidElapsed(elapsedOverride) ? elapsedOverride : state.elapsed,
  };
}

export function workoutSessionReducer(
  state: WorkoutSessionState,
  action: WorkoutAction
): WorkoutSessionState {
  switch (action.type) {
    case "START_WORKOUT": {
      if (
        state.status === "finishing" ||
        !action.workout ||
        typeof action.workout !== "object"
      ) {
        return state;
      }

      return {
        status: "active",
        workout: action.workout,
        logs: createInitialExerciseLogs(action.workout),
        elapsed: 0,
        activeRest: null,
        saveError: null,
      };
    }

    case "RESUME_WORKOUT": {
      if (
        state.status === "finishing" ||
        !action.workout ||
        typeof action.workout !== "object"
      ) {
        return state;
      }

      const rawSavedLogs =
        action.savedLogs !== undefined ? action.savedLogs : action.workout.logs;
      const logs =
        syncSavedLogsWithDay(rawSavedLogs, action.workout) ??
        createInitialExerciseLogs(action.workout);
      const elapsed = normalizeElapsed(
        action.elapsed !== undefined ? action.elapsed : action.workout.elapsed
      );

      return {
        status: "active",
        workout: action.workout,
        logs,
        elapsed,
        activeRest: null,
        saveError: null,
      };
    }

    case "UPDATE_SET": {
      if (
        state.status !== "active" ||
        (action.field !== "weight" && action.field !== "reps") ||
        !isValidIndex(action.exerciseIndex, state.logs.length)
      ) {
        return state;
      }

      const targetExercise = state.logs[action.exerciseIndex];
      if (!isValidIndex(action.setIndex, targetExercise.sets.length)) {
        return state;
      }

      const cleanValue = sanitizeNumericInput(action.value);
      const targetSet = targetExercise.sets[action.setIndex];
      if (targetSet[action.field] === cleanValue) {
        return state;
      }

      const nextSets = targetExercise.sets.map((set, index) =>
        index === action.setIndex ? { ...set, [action.field]: cleanValue } : set
      );
      const nextLogs = state.logs.map((exercise, index) =>
        index === action.exerciseIndex
          ? { ...exercise, sets: nextSets }
          : exercise
      );

      return {
        ...state,
        logs: nextLogs,
      };
    }

    case "TOGGLE_SET_COMPLETE": {
      if (
        state.status !== "active" ||
        !isValidIndex(action.exerciseIndex, state.logs.length)
      ) {
        return state;
      }

      const targetExercise = state.logs[action.exerciseIndex];
      if (!isValidIndex(action.setIndex, targetExercise.sets.length)) {
        return state;
      }

      const nextSets = targetExercise.sets.map((set, index) =>
        index === action.setIndex ? { ...set, completed: !set.completed } : set
      );
      const nextLogs = state.logs.map((exercise, index) =>
        index === action.exerciseIndex
          ? { ...exercise, sets: nextSets }
          : exercise
      );

      return {
        ...state,
        logs: nextLogs,
      };
    }

    case "ADD_SET": {
      if (
        state.status !== "active" ||
        !isValidIndex(action.exerciseIndex, state.logs.length)
      ) {
        return state;
      }

      const nextLogs = state.logs.map((exercise, index) =>
        index === action.exerciseIndex
          ? { ...exercise, sets: [...exercise.sets, createEmptySetLog()] }
          : exercise
      );

      return {
        ...state,
        logs: nextLogs,
      };
    }

    case "REMOVE_SET": {
      if (
        state.status !== "active" ||
        !isValidIndex(action.exerciseIndex, state.logs.length)
      ) {
        return state;
      }

      const targetExercise = state.logs[action.exerciseIndex];
      if (!isValidIndex(action.setIndex, targetExercise.sets.length)) {
        return state;
      }

      const nextSets = targetExercise.sets.filter(
        (_set, index) => index !== action.setIndex
      );
      const nextLogs = state.logs.map((exercise, index) =>
        index === action.exerciseIndex
          ? { ...exercise, sets: nextSets }
          : exercise
      );

      return {
        ...state,
        logs: nextLogs,
      };
    }

    case "START_REST": {
      if (
        state.status !== "active" ||
        !isValidIndex(action.exerciseIndex, state.logs.length)
      ) {
        return state;
      }

      const overrideSeconds =
        action.durationSeconds !== undefined
          ? parseStrictRestSeconds(action.durationSeconds)
          : null;
      const exercise = state.workout?.exercises?.[action.exerciseIndex];
      const durationSeconds =
        overrideSeconds ??
        parseStrictRestSeconds(exercise?.restSeconds) ??
        parseRestSeconds(exercise?.rest);

      return {
        ...state,
        activeRest: {
          exerciseIndex: action.exerciseIndex,
          durationSeconds,
        },
      };
    }

    case "DISMISS_REST": {
      if (state.status !== "active" || state.activeRest === null) {
        return state;
      }

      return {
        ...state,
        activeRest: null,
      };
    }

    case "FINISH_REQUEST": {
      if (state.status !== "active" || state.workout === null) {
        return state;
      }

      const nextElapsed = isValidElapsed(action.elapsed)
        ? action.elapsed
        : state.elapsed;

      return {
        ...state,
        status: "finishing",
        elapsed: nextElapsed,
        activeRest: null,
        saveError: null,
      };
    }

    case "FINISH_SUCCESS": {
      if (state.status !== "finishing") {
        return state;
      }

      return INITIAL_WORKOUT_SESSION_STATE;
    }

    case "FINISH_ERROR": {
      if (state.status !== "finishing") {
        return state;
      }

      const message =
        typeof action.error === "string" && action.error.trim().length > 0
          ? action.error.trim()
          : DEFAULT_FINISH_ERROR_MESSAGE;

      return {
        ...state,
        status: "active",
        activeRest: null,
        saveError: message,
      };
    }

    case "DISCARD_WORKOUT": {
      if (state.status !== "active") {
        return state;
      }

      return INITIAL_WORKOUT_SESSION_STATE;
    }

    default:
      return state;
  }
}
