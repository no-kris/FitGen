import type { Unsubscribe } from "firebase/firestore";
import {
  firestoreService,
  type UserDocument,
} from "../services/firebase/firestoreServices";
import type { UserProfile, WorkoutLogEntry, WorkoutPlan } from "../types";
import { EMPTY_WORKOUTS, toError, type DocFields } from "./userDataState";

export interface InitialHydrationPayload {
  profile: UserProfile | null;
  plan: WorkoutPlan | null;
  workouts: WorkoutLogEntry[];
  hasPlan: boolean;
}

export interface StartUserDataSessionParams {
  uid: string;
  isSessionActive: () => boolean;
  isSuppressingSnapshots: () => boolean;
  getPreLoginBootstrapData: () => DocFields | null;
  onInitialReady: (payload: InitialHydrationPayload) => void;
  onUserDocUpdate: (cloudDoc: UserDocument | null) => void;
  onWorkoutsUpdate: (workouts: WorkoutLogEntry[]) => void;
  onSyncError: (error: Error, shouldNotifySyncComplete: boolean) => void;
}

function safeUnsubscribe(unsub: Unsubscribe | undefined): void {
  if (typeof unsub === "function") {
    try {
      unsub();
    } catch (err) {
      console.error("Error unsubscribing Firestore listener:", err);
    }
  }
}

export function startUserDataSession(
  params: StartUserDataSessionParams
): () => void {
  const { uid } = params;
  const unsubscribers: Unsubscribe[] = [];

  let isDisposed = false;
  let hasFailed = false;
  let hasReceivedInitialUser = false;
  let hasAttachedWorkouts = false;
  let hasHandledInitialWorkouts = false;
  let isInitialReady = false;
  let hasCompletedInitialSync = false;
  let latestUserData: UserDocument | null = null;
  let latestWorkouts: WorkoutLogEntry[] = EMPTY_WORKOUTS;

  const dispose = (): void => {
    isDisposed = true;
    const active = unsubscribers.splice(0, unsubscribers.length);
    for (const unsub of active) {
      safeUnsubscribe(unsub);
    }
  };

  const isActive = (): boolean =>
    !isDisposed && !hasFailed && params.isSessionActive();

  const handleSyncFailure = (err: unknown): void => {
    if (!isActive() || params.isSuppressingSnapshots()) {
      return;
    }
    const normalizedError = toError(err);
    hasFailed = true;
    console.error("Sync Error:", normalizedError);
    dispose();
    const shouldNotifySyncComplete = !hasCompletedInitialSync;
    hasCompletedInitialSync = true;
    params.onSyncError(normalizedError, shouldNotifySyncComplete);
  };

  const completeInitialHydration = (
    profile: UserProfile | null,
    plan: WorkoutPlan | null,
    workouts: WorkoutLogEntry[]
  ): void => {
    if (!isActive() || isInitialReady) {
      return;
    }
    isInitialReady = true;
    hasCompletedInitialSync = true;
    params.onInitialReady({
      profile,
      plan,
      workouts,
      hasPlan: Boolean(plan),
    });
  };

  const onWorkoutsSnap = (cloudWorkouts: WorkoutLogEntry[]): void => {
    if (!isActive() || params.isSuppressingSnapshots()) {
      return;
    }
    const normalizedWorkouts = Array.isArray(cloudWorkouts)
      ? cloudWorkouts
      : EMPTY_WORKOUTS;

    if (!hasHandledInitialWorkouts) {
      hasHandledInitialWorkouts = true;
      latestWorkouts = normalizedWorkouts;

      if (latestUserData || latestWorkouts.length > 0) {
        completeInitialHydration(
          latestUserData?.profile ?? null,
          latestUserData?.plan ?? null,
          latestWorkouts
        );
        return;
      }

      const bootstrapData = params.getPreLoginBootstrapData();
      if (bootstrapData && (bootstrapData.plan || bootstrapData.profile)) {
        firestoreService
          .saveUserData(uid, {
            plan: bootstrapData.plan,
            profile: bootstrapData.profile,
          })
          .then(() => {
            if (!isActive()) {
              return;
            }
            const hydratedProfile =
              latestUserData?.profile ?? bootstrapData.profile ?? null;
            const hydratedPlan =
              latestUserData?.plan ?? bootstrapData.plan ?? null;
            completeInitialHydration(
              hydratedProfile,
              hydratedPlan,
              latestWorkouts
            );
          })
          .catch((err: unknown) => {
            handleSyncFailure(err);
          });
        return;
      }

      completeInitialHydration(null, null, EMPTY_WORKOUTS);
      return;
    }

    if (!isInitialReady) {
      latestWorkouts = normalizedWorkouts;
      return;
    }

    params.onWorkoutsUpdate(normalizedWorkouts);
  };

  const attachWorkoutsListener = (): void => {
    if (!isActive() || hasAttachedWorkouts) {
      return;
    }
    hasAttachedWorkouts = true;
    try {
      const unsubWorkouts = firestoreService.subscribeWorkouts(
        uid,
        onWorkoutsSnap,
        handleSyncFailure
      );
      if (!isActive()) {
        safeUnsubscribe(unsubWorkouts);
        return;
      }
      unsubscribers.push(unsubWorkouts);
    } catch (err: unknown) {
      handleSyncFailure(err);
    }
  };

  const onUserSnap = (cloudData: UserDocument | null): void => {
    if (!isActive() || params.isSuppressingSnapshots()) {
      return;
    }

    if (!hasReceivedInitialUser) {
      hasReceivedInitialUser = true;
      latestUserData = cloudData;
      attachWorkoutsListener();
      return;
    }

    if (!isInitialReady) {
      latestUserData = cloudData;
      return;
    }

    params.onUserDocUpdate(cloudData);
  };

  try {
    const unsubUser = firestoreService.subscribeUserData(
      uid,
      onUserSnap,
      handleSyncFailure
    );
    if (!isActive()) {
      safeUnsubscribe(unsubUser);
    } else {
      unsubscribers.push(unsubUser);
    }
  } catch (err: unknown) {
    handleSyncFailure(err);
  }

  return dispose;
}
