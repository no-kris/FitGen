import {
  profilePlanService,
  type ProfilePlanService,
} from "./profilePlanService";
import {
  workoutHistoryService,
  type WorkoutHistoryService,
} from "./workoutHistoryService";
import {
  legacyHistoryMigrationService,
  type LegacyHistoryMigrationService,
} from "./legacyHistoryMigration";
import {
  accountDataService,
  type AccountDataService,
} from "./accountDataService";

export {
  COLLECTIONS,
  stripUndefined,
  profilePlanService,
  saveUserData,
  getUserData,
  subscribeUserData,
  type UserDocument,
  type UserDataWriteInput,
  type FirestoreErrorCallback,
  type UserDataCallback,
  type ProfilePlanService,
} from "./profilePlanService";

export {
  normalizeWorkoutEntry,
  workoutHistoryService,
  addWorkout,
  getWorkouts,
  subscribeWorkouts,
  type RawNestedWorkout,
  type RawWorkoutInput,
  type WorkoutsCallback,
  type WorkoutHistoryService,
} from "./workoutHistoryService";

export {
  buildMigrationWorkoutId,
  migrateLegacyHistory,
  legacyHistoryMigrationService,
  type MigrateLegacyHistoryResult,
  type LegacyHistoryMigrationService,
} from "./legacyHistoryMigration";

export {
  accountDataService,
  resetUserProgram,
  deleteUserData,
  type DeleteUserDataResult,
  type AccountDataService,
} from "./accountDataService";

export interface FirestoreService
  extends ProfilePlanService,
    WorkoutHistoryService,
    LegacyHistoryMigrationService,
    AccountDataService {}

export const firestoreService: FirestoreService = {
  saveUserData: profilePlanService.saveUserData,
  getUserData: profilePlanService.getUserData,
  subscribeUserData: profilePlanService.subscribeUserData,
  addWorkout: workoutHistoryService.addWorkout,
  getWorkouts: workoutHistoryService.getWorkouts,
  subscribeWorkouts: workoutHistoryService.subscribeWorkouts,
  migrateLegacyHistory: legacyHistoryMigrationService.migrateLegacyHistory,
  resetUserProgram: accountDataService.resetUserProgram,
  deleteUserData: accountDataService.deleteUserData,
};
