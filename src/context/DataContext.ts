import {
  createContext,
  useContext,
  type Dispatch,
  type SetStateAction,
} from "react";
import type {
  ActiveWorkoutSession,
  AppView,
  SyncStatus,
  UserProfile,
  WorkoutLogEntry,
  WorkoutLogPayload,
  WorkoutPlan,
} from "../types";
import type {
  DeleteUserDataResult,
  RawWorkoutInput,
} from "../services/firebase/firestoreServices";

export interface SavePlanResult {
  plan: WorkoutPlan;
  profile: UserProfile;
}

export interface DataContextValue {
  profile: UserProfile | null;
  plan: WorkoutPlan | null;
  workouts: WorkoutLogEntry[];
  status: SyncStatus;
  error: Error | null;
  retrySync: () => void;
  savePlan: (
    nextPlan: WorkoutPlan,
    nextProfile: UserProfile
  ) => Promise<SavePlanResult>;
  updatePlan: (nextPlan: WorkoutPlan) => Promise<WorkoutPlan>;
  addWorkout: (
    workoutPayload: WorkoutLogPayload | RawWorkoutInput
  ) => Promise<WorkoutLogEntry>;
  resetProgram: () => Promise<void>;
  deleteAll: () => Promise<DeleteUserDataResult>;
  view: AppView;
  setView: Dispatch<SetStateAction<AppView>>;
  activeWorkout: ActiveWorkoutSession | null;
  setActiveWorkout: Dispatch<SetStateAction<ActiveWorkoutSession | null>>;
  clearStorage: () => void;
  handleSavePlan: (
    nextPlan: WorkoutPlan,
    nextProfile: UserProfile
  ) => Promise<void>;
  handleResetSystem: () => Promise<void>;
}

export const DataContext = createContext<DataContextValue | null>(null);

export function useDataContext(): DataContextValue {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error(
      "useDataContext must be used within a DataContext.Provider"
    );
  }
  return context;
}
