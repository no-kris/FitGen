import type { PlanDay } from "./plan";

export interface SetLog {
  weight: string;
  reps: string;
  completed: boolean;
}

export interface ExerciseLog {
  name: string;
  sets: SetLog[];
}

export interface ActiveWorkoutSession extends PlanDay {
  weekNumber: number;
  logs?: ExerciseLog[];
  elapsed?: number;
}

export interface ActiveWorkoutDraft {
  weekNumber: number;
  dayNumber: number | null;
  dayName: string;
  focus: string;
  workout: ActiveWorkoutSession | null;
  logs: ExerciseLog[] | null;
  elapsed: number;
}

export interface WorkoutLogPayload {
  weekNumber: number;
  dayNumber: number | null;
  dayName: string;
  focus: string;
  logs: ExerciseLog[];
  duration: number;
  completedAt: string;
}

export interface WorkoutLogEntry extends WorkoutLogPayload {
  id: string;
}
