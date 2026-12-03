import { useCallback, useRef } from "react";
import generateNextWeekPlan from "../utils/generateNextWeekPlan";
import { activeWorkoutStore } from "../services/storage/activeWorkoutStore";
import { useAuthContext } from "../context/AuthContext";
import { useDataContext } from "../context/DataContext";
import {
  buildActiveWorkoutDraft,
  syncSavedLogsWithDay,
  type WorkoutSessionState,
} from "../features/workout/workoutSessionReducer";
import { VIEWS } from "../views";
import type {
  ActiveWorkoutDraft,
  ActiveWorkoutSession,
  AppView,
  ExerciseLog,
  WorkoutLogEntry,
  WorkoutLogPayload,
  WorkoutPlan,
} from "../types";

export const SYNC_PENDING_ERROR =
  "Still syncing your data from the cloud. Please try again in a moment.";

export const SYNC_FAILED_ERROR =
  "Cloud sync failed. Please retry sync before saving changes.";

export type StartWorkoutResult =
  | { status: "started" }
  | { status: "resumed" }
  | {
      status: "conflict";
      pausedWorkout: ActiveWorkoutDraft;
      requestedDay: ActiveWorkoutSession;
    };

export interface FinishWorkoutInput {
  workout?: Partial<ActiveWorkoutSession> | null;
  weekNumber?: number;
  dayNumber?: number | null;
  dayName?: string;
  focus?: string;
  logs?: ExerciseLog[];
  duration?: number;
}

export interface UseWorkoutResult {
  handleGenerateNextWeek: (feedback?: string | null) => Promise<WorkoutPlan>;
  handleReplaceExercise: (
    weekIndex: number,
    dayIndex: number,
    exerciseIndex: number,
    newExerciseName: string
  ) => Promise<WorkoutPlan>;
  handleStartWorkout: (day: ActiveWorkoutSession) => StartWorkoutResult;
  handleResumePausedWorkout: (
    pausedWorkout: ActiveWorkoutDraft | null | undefined
  ) => boolean;
  handleDiscardAndStartWorkout: (day: ActiveWorkoutSession) => void;
  handleSaveWorkoutDraft: (
    session: WorkoutSessionState,
    elapsedOverride?: number
  ) => ActiveWorkoutDraft | null;
  handlePauseWorkout: (
    session: WorkoutSessionState,
    elapsedOverride?: number
  ) => ActiveWorkoutDraft | null;
  handleDiscardActiveWorkout: () => void;
  handleFinishWorkout: (
    log: FinishWorkoutInput
  ) => Promise<WorkoutLogEntry | null>;
}

export function useWorkout(): UseWorkoutResult {
  const { user } = useAuthContext();
  const {
    status = "ready",
    plan = null,
    profile = null,
    workouts = [],
    updatePlan,
    addWorkout,
    setView,
    setActiveWorkout,
  } = useDataContext();
  const isFinishingRef = useRef<boolean>(false);

  const assertCloudSynced = (): void => {
    if (!user) {
      return;
    }
    if (status === "error") {
      throw new Error(SYNC_FAILED_ERROR);
    }
    if (status === "loading") {
      throw new Error(SYNC_PENDING_ERROR);
    }
  };

  const handleGenerateNextWeek = async (
    feedback?: string | null
  ): Promise<WorkoutPlan> => {
    assertCloudSynced();

    const result = await generateNextWeekPlan(
      profile,
      plan,
      workouts,
      feedback
    );
    const newWeek = result.weeks[0];
    const newWeekPlan: WorkoutPlan = {
      ...plan!,
      programName: result.programName || plan!.programName,
      description: result.description || plan!.description,
      weeks: [...plan!.weeks, newWeek],
    };

    await updatePlan(newWeekPlan);
    setView(VIEWS.PLAN as AppView);
    return newWeekPlan;
  };

  const handleReplaceExercise = async (
    weekIndex: number,
    dayIndex: number,
    exerciseIndex: number,
    newExerciseName: string
  ): Promise<WorkoutPlan> => {
    assertCloudSynced();

    const newPlan: WorkoutPlan = {
      ...plan!,
      weeks: plan!.weeks.map((week, wIdx) => {
        if (wIdx !== weekIndex) return week;
        return {
          ...week,
          schedule: week.schedule.map((day, dIdx) => {
            if (dIdx !== dayIndex) return day;
            return {
              ...day,
              exercises: day.exercises.map((exercise, eIdx) => {
                if (eIdx !== exerciseIndex) return exercise;
                const currentAlternatives = Array.isArray(exercise.alternatives)
                  ? exercise.alternatives
                  : [];
                return {
                  ...exercise,
                  name: newExerciseName,
                  alternatives: [
                    ...currentAlternatives.filter(
                      (alt) => alt !== newExerciseName
                    ),
                    exercise.name,
                  ],
                };
              }),
            };
          }),
        };
      }),
    };

    await updatePlan(newPlan);
    return newPlan;
  };

  const handleStartWorkout = (
    day: ActiveWorkoutSession
  ): StartWorkoutResult => {
    const saved = activeWorkoutStore.load();
    if (!saved) {
      setActiveWorkout(day);
      setView(VIEWS.ACTIVE as AppView);
      return { status: "started" };
    }

    if (activeWorkoutStore.matchesDay(saved, day)) {
      const syncedLogs = syncSavedLogsWithDay(saved.logs, day);
      setActiveWorkout({
        ...day,
        ...(syncedLogs ? { logs: syncedLogs } : {}),
        elapsed: saved.elapsed,
      });
      setView(VIEWS.ACTIVE as AppView);
      return { status: "resumed" };
    }

    return {
      status: "conflict",
      pausedWorkout: saved,
      requestedDay: day,
    };
  };

  const handleResumePausedWorkout = (
    pausedWorkout: ActiveWorkoutDraft | null | undefined
  ): boolean => {
    let targetDay: ActiveWorkoutSession | null = null;
    if (pausedWorkout && Array.isArray(plan?.weeks)) {
      const matchingWeek = plan.weeks.find(
        (week) => week.weekNumber === pausedWorkout.weekNumber
      );
      if (matchingWeek && Array.isArray(matchingWeek.schedule)) {
        const matchingDay = matchingWeek.schedule.find((day) =>
          activeWorkoutStore.matchesDay(pausedWorkout, {
            ...day,
            weekNumber: matchingWeek.weekNumber,
          })
        );
        if (matchingDay) {
          targetDay = { ...matchingDay, weekNumber: matchingWeek.weekNumber };
        }
      }
    }

    if (!targetDay && pausedWorkout?.workout) {
      targetDay = {
        ...pausedWorkout.workout,
        weekNumber:
          pausedWorkout.workout.weekNumber ?? pausedWorkout.weekNumber,
      };
    }

    if (!targetDay || !pausedWorkout) {
      activeWorkoutStore.clear();
      return false;
    }

    const syncedLogs = syncSavedLogsWithDay(pausedWorkout.logs, targetDay);
    setActiveWorkout({
      ...targetDay,
      ...(syncedLogs ? { logs: syncedLogs } : {}),
      elapsed: pausedWorkout.elapsed ?? 0,
    });
    setView(VIEWS.ACTIVE as AppView);
    return true;
  };

  const handleDiscardAndStartWorkout = (day: ActiveWorkoutSession): void => {
    activeWorkoutStore.clear();
    setActiveWorkout(day);
    setView(VIEWS.ACTIVE as AppView);
  };

  const handleSaveWorkoutDraft = useCallback(
    (
      session: WorkoutSessionState,
      elapsedOverride?: number
    ): ActiveWorkoutDraft | null => {
      const draft = buildActiveWorkoutDraft(session, elapsedOverride);
      if (draft) {
        activeWorkoutStore.save(draft);
      }
      return draft;
    },
    []
  );

  const handlePauseWorkout = useCallback(
    (
      session: WorkoutSessionState,
      elapsedOverride?: number
    ): ActiveWorkoutDraft | null => {
      const draft = handleSaveWorkoutDraft(session, elapsedOverride);
      setView(VIEWS.PLAN as AppView);
      return draft;
    },
    [handleSaveWorkoutDraft, setView]
  );

  const handleDiscardActiveWorkout = useCallback((): void => {
    activeWorkoutStore.clear();
    setActiveWorkout(null);
    setView(VIEWS.PLAN as AppView);
  }, [setActiveWorkout, setView]);

  const handleFinishWorkout = async (
    log: FinishWorkoutInput
  ): Promise<WorkoutLogEntry | null> => {
    if (isFinishingRef.current) {
      return null;
    }
    assertCloudSynced();

    isFinishingRef.current = true;
    try {
      const workoutMeta = log?.workout || {};
      const workoutPayload: WorkoutLogPayload = {
        weekNumber: log?.weekNumber ?? workoutMeta.weekNumber ?? 0,
        dayNumber: log?.dayNumber ?? workoutMeta.dayNumber ?? null,
        dayName: log?.dayName ?? workoutMeta.dayName ?? "",
        focus: log?.focus ?? workoutMeta.focus ?? "",
        logs: Array.isArray(log?.logs) ? log.logs : [],
        duration:
          typeof log?.duration === "number" && Number.isFinite(log.duration)
            ? log.duration
            : 0,
        completedAt: new Date().toISOString(),
      };

      const savedEntry = await addWorkout(workoutPayload);

      activeWorkoutStore.clear();
      setActiveWorkout(null);
      setView(VIEWS.LOGS as AppView);
      return savedEntry;
    } finally {
      isFinishingRef.current = false;
    }
  };

  return {
    handleGenerateNextWeek,
    handleReplaceExercise,
    handleStartWorkout,
    handleResumePausedWorkout,
    handleDiscardAndStartWorkout,
    handleSaveWorkoutDraft,
    handlePauseWorkout,
    handleDiscardActiveWorkout,
    handleFinishWorkout,
  };
}
