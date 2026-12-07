import type {
  ExerciseLog,
  SyncStatus,
  UserProfile,
  WorkoutLogEntry,
  WorkoutLogPayload,
  WorkoutPlan,
} from "../types";
import type {
  RawNestedWorkout,
  RawWorkoutInput,
  UserDocument,
} from "../services/firebase/firestoreServices";

export const EMPTY_WORKOUTS: WorkoutLogEntry[] = [];

export const SYNC_ERRORS = {
  PENDING:
    "Still syncing your data from the cloud. Please try again in a moment.",
  FAILED_DEFAULT:
    "Cloud sync failed. Please retry sync before saving changes.",
  FAILED_SAVE_PLAN:
    "Cloud sync failed. Please retry sync before saving your plan.",
  FAILED_RESET:
    "Cloud sync failed. Please retry sync before resetting your program.",
  DELETE_REQUIRES_UID: "User ID is required to delete user data.",
} as const;

export interface UserDataState {
  ownerUid: string | null;
  profile: UserProfile | null;
  plan: WorkoutPlan | null;
  workouts: WorkoutLogEntry[];
}

export const EMPTY_DATA_STATE: UserDataState = {
  ownerUid: null,
  profile: null,
  plan: null,
  workouts: EMPTY_WORKOUTS,
};

export interface DocFields {
  plan: WorkoutPlan | null;
  profile: UserProfile | null;
}

export interface DocPatchInput {
  hasPlan: boolean;
  plan?: WorkoutPlan | null;
  hasProfile: boolean;
  profile?: UserProfile | null;
}

export interface PendingDocPatch extends DocPatchInput {
  id: number;
}

export interface DocSyncState {
  committed: DocFields;
  committedPlanId: number;
  committedProfileId: number;
  pending: PendingDocPatch[];
  nextId: number;
}

export interface DocTransitionResult {
  state: DocSyncState;
  fields: DocFields;
}

export interface EnqueueDocPatchResult extends DocTransitionResult {
  patchId: number;
}

export function createDocSyncState(
  initial?: Partial<DocFields>,
  nextId = 1
): DocSyncState {
  return {
    committed: {
      plan: initial?.plan ?? null,
      profile: initial?.profile ?? null,
    },
    committedPlanId: 0,
    committedProfileId: 0,
    pending: [],
    nextId,
  };
}

export function deriveDocFields(state: DocSyncState): DocFields {
  let plan = state.committed.plan;
  let profile = state.committed.profile;

  for (const patch of state.pending) {
    if (patch.hasPlan && patch.id > state.committedPlanId) {
      plan = patch.plan ?? null;
    }
    if (patch.hasProfile && patch.id > state.committedProfileId) {
      profile = patch.profile ?? null;
    }
  }

  return { plan, profile };
}

export function clearPendingDocPatches(state: DocSyncState): DocSyncState {
  return {
    ...state,
    pending: [],
  };
}

export function applyCommittedDocSnapshot(
  state: DocSyncState,
  cloudDoc: UserDocument | null
): DocTransitionResult {
  const nextState: DocSyncState = {
    ...state,
    committed: {
      plan: cloudDoc?.plan ?? null,
      profile: cloudDoc?.profile ?? null,
    },
  };
  return { state: nextState, fields: deriveDocFields(nextState) };
}

export function enqueueDocPatch(
  state: DocSyncState,
  patch: DocPatchInput
): EnqueueDocPatchResult {
  const patchId = state.nextId;
  const pendingPatch: PendingDocPatch = { id: patchId, ...patch };
  const nextState: DocSyncState = {
    ...state,
    pending: [...state.pending, pendingPatch],
    nextId: patchId + 1,
  };
  return { state: nextState, fields: deriveDocFields(nextState), patchId };
}

export function commitDocPatch(
  state: DocSyncState,
  patchId: number
): DocTransitionResult {
  const patch = state.pending.find((item) => item.id === patchId);
  if (!patch) {
    return { state, fields: deriveDocFields(state) };
  }

  let committed = state.committed;
  let committedPlanId = state.committedPlanId;
  let committedProfileId = state.committedProfileId;

  if (patch.hasPlan && patchId > committedPlanId) {
    committed = { ...committed, plan: patch.plan ?? null };
    committedPlanId = patchId;
  }
  if (patch.hasProfile && patchId > committedProfileId) {
    committed = { ...committed, profile: patch.profile ?? null };
    committedProfileId = patchId;
  }

  const nextState: DocSyncState = {
    ...state,
    committed,
    committedPlanId,
    committedProfileId,
    pending: state.pending.filter((item) => item.id !== patchId),
  };
  return { state: nextState, fields: deriveDocFields(nextState) };
}

export function rollbackDocPatch(
  state: DocSyncState,
  patchId: number
): DocTransitionResult {
  const nextState: DocSyncState = {
    ...state,
    pending: state.pending.filter((item) => item.id !== patchId),
  };
  return { state: nextState, fields: deriveDocFields(nextState) };
}

export function upsertWorkoutById(
  workouts: WorkoutLogEntry[],
  entry: WorkoutLogEntry
): WorkoutLogEntry[] {
  const idx = workouts.findIndex((item) => item.id === entry.id);
  if (idx === -1) {
    return [...workouts, entry];
  }
  return workouts.map((item, i) => (i === idx ? entry : item));
}

export function buildLocalWorkoutEntry(
  id: string,
  rawEntry: WorkoutLogPayload | RawWorkoutInput,
  fallbackCompletedAt = ""
): WorkoutLogEntry {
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
  const completedAt = typeof rawCompletedAt === "string" ? rawCompletedAt : "";

  return {
    id,
    weekNumber,
    dayNumber,
    dayName,
    focus,
    logs,
    duration,
    completedAt,
  };
}

export function assertReadyForCloudWrite(
  uid: string | null,
  status: SyncStatus,
  failedMessage: string = SYNC_ERRORS.FAILED_DEFAULT
): void {
  if (!uid) {
    return;
  }
  if (status === "error") {
    throw new Error(failedMessage);
  }
  if (status !== "ready") {
    throw new Error(SYNC_ERRORS.PENDING);
  }
}

export function toError(err: unknown): Error {
  return err instanceof Error ? err : new Error(String(err));
}
