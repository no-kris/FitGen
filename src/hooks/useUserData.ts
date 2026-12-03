import { useCallback, useEffect, useRef, useState } from "react";
import type { SavePlanResult } from "../context/DataContext";
import {
  firestoreService,
  type DeleteUserDataResult,
  type RawWorkoutInput,
} from "../services/firebase/firestoreServices";
import type {
  SyncStatus,
  UserProfile,
  WorkoutLogEntry,
  WorkoutLogPayload,
  WorkoutPlan,
} from "../types";
import {
  EMPTY_DATA_STATE,
  EMPTY_WORKOUTS,
  SYNC_ERRORS,
  applyCommittedDocSnapshot,
  assertReadyForCloudWrite,
  buildLocalWorkoutEntry,
  clearPendingDocPatches,
  commitDocPatch,
  createDocSyncState,
  enqueueDocPatch,
  rollbackDocPatch,
  upsertWorkoutById,
  type DocFields,
  type DocPatchInput,
  type DocSyncState,
  type UserDataState,
} from "./userDataState";
import { startUserDataSession } from "./userDataSubscription";

export interface UserIdentity {
  uid?: string | null;
}

export interface UseUserDataOptions {
  onSyncComplete?: (hasPlan: boolean) => void;
}

export interface UseUserDataResult {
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
  clearLocalData: () => void;
}

interface SyncState {
  uid: string | null;
  attempt: number;
  status: SyncStatus;
  error: Error | null;
}

export function useUserData(
  user: UserIdentity | null | undefined,
  options?: UseUserDataOptions
): UseUserDataResult {
  const { onSyncComplete } = options ?? {};
  const uid = user?.uid ?? null;

  const [prevUid, setPrevUid] = useState<string | null>(uid);
  const [syncAttempt, setSyncAttempt] = useState(0);
  const [syncState, setSyncState] = useState<SyncState>({
    uid: null,
    attempt: 0,
    status: "ready",
    error: null,
  });
  const [dataState, setDataState] = useState<UserDataState>(EMPTY_DATA_STATE);

  const currentUidRef = useRef<string | null>(uid);
  const localDataRef = useRef<UserDataState>(dataState);
  const onSyncCompleteRef = useRef<((hasPlan: boolean) => void) | undefined>(
    onSyncComplete
  );
  const sessionEpochRef = useRef(0);
  const docSyncRef = useRef<DocSyncState>(createDocSyncState());
  const localWorkoutSeqRef = useRef(1);
  const activeDisposeRef = useRef<(() => void) | null>(null);
  const activeDeleteCountRef = useRef(0);

  if (uid !== prevUid) {
    setPrevUid(uid);
    setSyncState({ uid: null, attempt: syncAttempt, status: "ready", error: null });
    if (prevUid !== null) {
      setDataState(EMPTY_DATA_STATE);
    }
  }

  useEffect(() => {
    currentUidRef.current = uid;
  }, [uid]);

  useEffect(() => {
    localDataRef.current = dataState;
  }, [dataState]);

  useEffect(() => {
    onSyncCompleteRef.current = onSyncComplete;
  }, [onSyncComplete]);

  const setDocFields = useCallback((ownerUid: string | null, fields: DocFields) => {
    setDataState((prev) => ({
      ...prev,
      ownerUid,
      plan: fields.plan,
      profile: fields.profile,
    }));
  }, []);

  const disposeActiveSession = useCallback(() => {
    const dispose = activeDisposeRef.current;
    activeDisposeRef.current = null;
    dispose?.();
  }, []);

  const retrySync = useCallback(() => {
    if (!uid) return;
    sessionEpochRef.current += 1;
    disposeActiveSession();
    docSyncRef.current = clearPendingDocPatches(docSyncRef.current);
    setSyncAttempt((prev) => prev + 1);
  }, [uid, disposeActiveSession]);

  useEffect(() => {
    sessionEpochRef.current += 1;
    const runEpoch = sessionEpochRef.current;
    docSyncRef.current = createDocSyncState(undefined, docSyncRef.current.nextId);
    activeDeleteCountRef.current = 0;
    disposeActiveSession();

    if (!uid) return;

    let isMounted = true;
    const isSessionActive = (): boolean =>
      isMounted &&
      sessionEpochRef.current === runEpoch &&
      currentUidRef.current === uid;

    const dispose = startUserDataSession({
      uid,
      isSessionActive,
      isSuppressingSnapshots: () => activeDeleteCountRef.current > 0,
      getPreLoginBootstrapData: () => {
        const local = localDataRef.current;
        return local.ownerUid === null && (local.plan || local.profile)
          ? { plan: local.plan, profile: local.profile }
          : null;
      },
      onInitialReady: ({ profile, plan, workouts, hasPlan }) => {
        docSyncRef.current = createDocSyncState(
          { plan, profile },
          docSyncRef.current.nextId
        );
        setDataState({ ownerUid: uid, profile, plan, workouts });
        setSyncState({ uid, attempt: syncAttempt, status: "ready", error: null });
        onSyncCompleteRef.current?.(hasPlan);
      },
      onUserDocUpdate: (cloudDoc) => {
        const next = applyCommittedDocSnapshot(docSyncRef.current, cloudDoc);
        docSyncRef.current = next.state;
        setDataState((prev) => ({
          ...prev,
          ownerUid: uid,
          plan: next.fields.plan,
          profile: next.fields.profile,
        }));
      },
      onWorkoutsUpdate: (workouts) => {
        setDataState((prev) => ({ ...prev, ownerUid: uid, workouts }));
      },
      onSyncError: (syncError, shouldNotifySyncComplete) => {
        sessionEpochRef.current += 1;
        disposeActiveSession();
        docSyncRef.current = clearPendingDocPatches(docSyncRef.current);
        setSyncState({
          uid,
          attempt: syncAttempt,
          status: "error",
          error: syncError,
        });
        if (shouldNotifySyncComplete && isMounted && currentUidRef.current === uid) {
          onSyncCompleteRef.current?.(false);
        }
      },
    });

    activeDisposeRef.current = dispose;

    return () => {
      isMounted = false;
      dispose();
      if (activeDisposeRef.current === dispose) {
        activeDisposeRef.current = null;
      }
    };
  }, [uid, syncAttempt, disposeActiveSession]);

  const isCurrentSync = Boolean(
    uid && syncState.uid === uid && syncState.attempt === syncAttempt
  );
  const status: SyncStatus = !uid
    ? "ready"
    : isCurrentSync
      ? syncState.status
      : "loading";
  const error: Error | null = uid && isCurrentSync ? syncState.error : null;

  const isDataVisible = dataState.ownerUid === uid;
  const profile = isDataVisible ? dataState.profile : null;
  const plan = isDataVisible ? dataState.plan : null;
  const workouts = isDataVisible ? dataState.workouts : EMPTY_WORKOUTS;

  const runOptimisticDocWrite = useCallback(
    async (
      writeUid: string | null,
      patch: DocPatchInput,
      writeFn: (resolvedUid: string) => Promise<void>
    ): Promise<void> => {
      if (!writeUid) {
        const current = docSyncRef.current;
        const fields: DocFields = {
          plan: patch.hasPlan ? (patch.plan ?? null) : current.committed.plan,
          profile: patch.hasProfile
            ? (patch.profile ?? null)
            : current.committed.profile,
        };
        docSyncRef.current = createDocSyncState(fields, current.nextId);
        setDocFields(null, fields);
        return;
      }

      const writeEpoch = sessionEpochRef.current;
      const enqueued = enqueueDocPatch(docSyncRef.current, patch);
      docSyncRef.current = enqueued.state;
      setDocFields(writeUid, enqueued.fields);

      try {
        await writeFn(writeUid);
        if (
          sessionEpochRef.current === writeEpoch &&
          currentUidRef.current === writeUid
        ) {
          const committed = commitDocPatch(docSyncRef.current, enqueued.patchId);
          docSyncRef.current = committed.state;
          setDocFields(writeUid, committed.fields);
        }
      } catch (err) {
        if (
          sessionEpochRef.current === writeEpoch &&
          currentUidRef.current === writeUid
        ) {
          const rolledBack = rollbackDocPatch(
            docSyncRef.current,
            enqueued.patchId
          );
          docSyncRef.current = rolledBack.state;
          setDocFields(writeUid, rolledBack.fields);
        }
        throw err;
      }
    },
    [setDocFields]
  );

  const savePlan = useCallback(
    async (
      nextPlan: WorkoutPlan,
      nextProfile: UserProfile
    ): Promise<SavePlanResult> => {
      assertReadyForCloudWrite(uid, status, SYNC_ERRORS.FAILED_SAVE_PLAN);
      await runOptimisticDocWrite(
        uid,
        { hasPlan: true, plan: nextPlan, hasProfile: true, profile: nextProfile },
        (resolvedUid) =>
          firestoreService.saveUserData(resolvedUid, {
            plan: nextPlan,
            profile: nextProfile,
          })
      );
      return { plan: nextPlan, profile: nextProfile };
    },
    [uid, status, runOptimisticDocWrite]
  );

  const updatePlan = useCallback(
    async (nextPlan: WorkoutPlan): Promise<WorkoutPlan> => {
      assertReadyForCloudWrite(uid, status, SYNC_ERRORS.FAILED_DEFAULT);
      await runOptimisticDocWrite(
        uid,
        { hasPlan: true, plan: nextPlan, hasProfile: false },
        (resolvedUid) =>
          firestoreService.saveUserData(resolvedUid, { plan: nextPlan })
      );
      return nextPlan;
    },
    [uid, status, runOptimisticDocWrite]
  );

  const addWorkout = useCallback(
    async (
      workoutPayload: WorkoutLogPayload | RawWorkoutInput
    ): Promise<WorkoutLogEntry> => {
      assertReadyForCloudWrite(uid, status, SYNC_ERRORS.FAILED_DEFAULT);
      const writeUid = uid;

      if (!writeUid) {
        const localId = `local-${Date.now()}-${localWorkoutSeqRef.current++}`;
        const localEntry = buildLocalWorkoutEntry(
          localId,
          workoutPayload,
          new Date().toISOString()
        );
        setDataState((prev) => ({
          ...prev,
          ownerUid: null,
          workouts: [...prev.workouts, localEntry],
        }));
        return localEntry;
      }

      const writeEpoch = sessionEpochRef.current;
      const savedEntry = await firestoreService.addWorkout(
        writeUid,
        workoutPayload
      );
      if (
        sessionEpochRef.current === writeEpoch &&
        currentUidRef.current === writeUid
      ) {
        setDataState((prev) => ({
          ...prev,
          ownerUid: writeUid,
          workouts: upsertWorkoutById(prev.workouts, savedEntry),
        }));
      }
      return savedEntry;
    },
    [uid, status]
  );

  const resetProgram = useCallback(async (): Promise<void> => {
    assertReadyForCloudWrite(uid, status, SYNC_ERRORS.FAILED_RESET);
    await runOptimisticDocWrite(
      uid,
      { hasPlan: true, plan: null, hasProfile: true, profile: null },
      (resolvedUid) => firestoreService.resetUserProgram(resolvedUid)
    );
  }, [uid, status, runOptimisticDocWrite]);

  const deleteAll = useCallback(async (): Promise<DeleteUserDataResult> => {
    if (!uid) {
      throw new Error(SYNC_ERRORS.DELETE_REQUIRES_UID);
    }
    const writeUid = uid;
    const writeEpoch = sessionEpochRef.current;
    activeDeleteCountRef.current += 1;

    try {
      const result = await firestoreService.deleteUserData(writeUid);
      if (
        sessionEpochRef.current === writeEpoch &&
        currentUidRef.current === writeUid
      ) {
        activeDeleteCountRef.current = Math.max(
          0,
          activeDeleteCountRef.current - 1
        );
        sessionEpochRef.current += 1;
        disposeActiveSession();
        docSyncRef.current = createDocSyncState(undefined, docSyncRef.current.nextId);
        setDataState({
          ownerUid: writeUid,
          profile: null,
          plan: null,
          workouts: EMPTY_WORKOUTS,
        });
      }
      return result;
    } catch (err) {
      if (
        sessionEpochRef.current === writeEpoch &&
        currentUidRef.current === writeUid
      ) {
        activeDeleteCountRef.current = Math.max(
          0,
          activeDeleteCountRef.current - 1
        );
      }
      throw err;
    }
  }, [uid, disposeActiveSession]);

  const clearLocalData = useCallback(() => {
    sessionEpochRef.current += 1;
    disposeActiveSession();
    docSyncRef.current = createDocSyncState(undefined, docSyncRef.current.nextId);
    setDataState(EMPTY_DATA_STATE);
  }, [disposeActiveSession]);

  return {
    profile,
    plan,
    workouts,
    status,
    error,
    retrySync,
    savePlan,
    updatePlan,
    addWorkout,
    resetProgram,
    deleteAll,
    clearLocalData,
  };
}
