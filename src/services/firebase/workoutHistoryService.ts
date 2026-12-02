import {
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  onSnapshot,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebaseHelper";
import {
  COLLECTIONS,
  stripUndefined,
  type FirestoreErrorCallback,
} from "./profilePlanService";
import type {
  ExerciseLog,
  WorkoutLogPayload,
  WorkoutLogEntry,
} from "../../types";

export interface RawNestedWorkout {
  weekNumber?: unknown;
  dayNumber?: unknown;
  dayName?: unknown;
  focus?: unknown;
  date?: unknown;
  [key: string]: unknown;
}

export interface RawWorkoutInput {
  weekNumber?: unknown;
  dayNumber?: unknown;
  dayName?: unknown;
  focus?: unknown;
  logs?: unknown;
  duration?: unknown;
  completedAt?: unknown;
  workout?: RawNestedWorkout | null;
  [key: string]: unknown;
}

export type WorkoutsCallback = (workouts: WorkoutLogEntry[]) => void;

export interface WorkoutHistoryService {
  addWorkout: (
    userId: string,
    workoutData: RawWorkoutInput | WorkoutLogPayload
  ) => Promise<WorkoutLogEntry>;
  getWorkouts: (userId: string) => Promise<WorkoutLogEntry[]>;
  subscribeWorkouts: (
    userId: string,
    onData: WorkoutsCallback,
    onError?: FirestoreErrorCallback
  ) => Unsubscribe;
}

export function normalizeWorkoutEntry(
  rawEntry: RawWorkoutInput | unknown,
  fallbackCompletedAt = ""
): WorkoutLogPayload {
  const entry: RawWorkoutInput =
    rawEntry && typeof rawEntry === "object"
      ? (rawEntry as RawWorkoutInput)
      : {};
  const nested: RawNestedWorkout =
    entry.workout && typeof entry.workout === "object" ? entry.workout : {};

  const rawWeek = entry.weekNumber ?? nested.weekNumber;
  const weekNumber =
    typeof rawWeek === "number" && Number.isFinite(rawWeek) && rawWeek >= 0
      ? Math.trunc(rawWeek)
      : 0;

  const rawDayNumber = entry.dayNumber ?? nested.dayNumber;
  const dayNumber =
    typeof rawDayNumber === "number" && Number.isFinite(rawDayNumber)
      ? Math.trunc(rawDayNumber)
      : null;

  const rawDayName = entry.dayName ?? nested.dayName;
  const dayName = typeof rawDayName === "string" ? rawDayName : "";

  const rawFocus = entry.focus ?? nested.focus;
  const focus = typeof rawFocus === "string" ? rawFocus : "";

  const logs = Array.isArray(entry.logs) ? (entry.logs as ExerciseLog[]) : [];

  const rawDuration = entry.duration;
  const duration =
    typeof rawDuration === "number" &&
    Number.isFinite(rawDuration) &&
    rawDuration >= 0
      ? rawDuration
      : 0;

  const rawCompletedAt =
    entry.completedAt ?? nested.date ?? fallbackCompletedAt;
  const completedAt =
    typeof rawCompletedAt === "string" ? rawCompletedAt : "";

  return stripUndefined({
    weekNumber,
    dayNumber,
    dayName,
    focus,
    logs,
    duration,
    completedAt,
  });
}

export async function addWorkout(
  userId: string,
  workoutData: RawWorkoutInput | WorkoutLogPayload
): Promise<WorkoutLogEntry> {
  if (!userId) {
    throw new Error("User ID is required to add a workout.");
  }
  try {
    const payload = normalizeWorkoutEntry(
      workoutData,
      new Date().toISOString()
    );
    const workoutsRef = collection(
      db,
      COLLECTIONS.USERS,
      userId,
      COLLECTIONS.WORKOUTS
    );
    const docRef = await addDoc(workoutsRef, payload);
    return { id: docRef.id, ...payload };
  } catch (error) {
    console.error("Error adding workout:", error);
    throw error;
  }
}

export async function getWorkouts(userId: string): Promise<WorkoutLogEntry[]> {
  if (!userId) {
    throw new Error("User ID is required to fetch workouts.");
  }
  try {
    const workoutsRef = collection(
      db,
      COLLECTIONS.USERS,
      userId,
      COLLECTIONS.WORKOUTS
    );
    const q = query(workoutsRef, orderBy("completedAt", "asc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({
      id: d.id,
      ...(d.data() as WorkoutLogPayload),
    }));
  } catch (error) {
    console.error("Error fetching workouts:", error);
    throw error;
  }
}

export function subscribeWorkouts(
  userId: string,
  onData: WorkoutsCallback,
  onError?: FirestoreErrorCallback
): Unsubscribe {
  if (!userId) {
    throw new Error("User ID is required to subscribe to workouts.");
  }
  if (typeof onData !== "function") {
    throw new Error("onData callback is required to subscribe to workouts.");
  }
  const workoutsRef = collection(
    db,
    COLLECTIONS.USERS,
    userId,
    COLLECTIONS.WORKOUTS
  );
  const q = query(workoutsRef, orderBy("completedAt", "asc"));
  return onSnapshot(
    q,
    (snapshot) => {
      const workouts = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as WorkoutLogPayload),
      }));
      onData(workouts);
    },
    (error) => {
      console.error("Error subscribing to workouts:", error);
      if (typeof onError === "function") {
        onError(error);
      }
    }
  );
}

export const workoutHistoryService: WorkoutHistoryService = {
  addWorkout,
  getWorkouts,
  subscribeWorkouts,
};
