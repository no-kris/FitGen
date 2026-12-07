// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor, act, cleanup } from "@testing-library/react";
import type {
  UserProfile,
  WorkoutLogEntry,
  WorkoutLogPayload,
  WorkoutPlan,
} from "../types";
import type {
  DeleteUserDataResult,
  UserDocument,
} from "../services/firebase/firestoreServices";

const firestoreServiceMock = vi.hoisted(() => ({
  getUserData: vi.fn(),
  saveUserData: vi.fn(),
  getWorkouts: vi.fn(),
  addWorkout: vi.fn(),
  resetUserProgram: vi.fn(),
  deleteUserData: vi.fn(),
  subscribeUserData: vi.fn(),
  subscribeWorkouts: vi.fn(),
}));

vi.mock("../services/firebase/firestoreServices", () => ({
  firestoreService: firestoreServiceMock,
}));

import { useUserData } from "./useUserData";

const currentDir = dirname(fileURLToPath(import.meta.url));
const MSG_PENDING = "Still syncing your data from the cloud. Please try again in a moment.";
const MSG_ERR_DEFAULT = "Cloud sync failed. Please retry sync before saving changes.";
const MSG_ERR_SAVE = "Cloud sync failed. Please retry sync before saving your plan.";
const MSG_ERR_RESET = "Cloud sync failed. Please retry sync before resetting your program.";

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}
function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function makePlan(programName = "PPL"): WorkoutPlan {
  return { programName, totalWeeks: 4, weeks: [] };
}
function makeProfile(goal = "muscle"): UserProfile {
  return { goal, level: "intermediate", selectedDays: ["Monday", "Wednesday"], equipment: "full gym" };
}
function makeWorkoutPayload(overrides: Partial<WorkoutLogPayload> = {}): WorkoutLogPayload {
  return { weekNumber: 1, dayNumber: 1, dayName: "Monday", focus: "Push", logs: [], duration: 1800, completedAt: "2026-11-20T10:00:00.000Z", ...overrides };
}
function makeWorkout(id = "w-1", overrides: Partial<WorkoutLogEntry> = {}): WorkoutLogEntry {
  return { id, ...makeWorkoutPayload(), ...overrides };
}

interface SubRecord<T> {
  uid: string;
  onData: (value: T) => void;
  onError?: (err: Error) => void;
  unsub: ReturnType<typeof vi.fn>;
  emit: (value: T) => void;
  emitError: (err: Error) => void;
}

function createSubscriptionHarness() {
  const userSubs: SubRecord<UserDocument | null>[] = [];
  const workoutSubs: SubRecord<WorkoutLogEntry[]>[] = [];

  const register = <T,>(
    list: SubRecord<T>[],
    uid: string,
    onData: (v: T) => void,
    onError?: (e: Error) => void
  ) => {
    const sub: SubRecord<T> = {
      uid, onData, onError, unsub: vi.fn(),
      emit: (v) => act(() => { onData(v); }),
      emitError: (e) => act(() => { onError?.(e); }),
    };
    list.push(sub);
    return sub.unsub;
  };

  firestoreServiceMock.subscribeUserData.mockImplementation(
    (uid: string, onData: (d: UserDocument | null) => void, onError?: (e: Error) => void) =>
      register(userSubs, uid, onData, onError)
  );
  firestoreServiceMock.subscribeWorkouts.mockImplementation(
    (uid: string, onData: (w: WorkoutLogEntry[]) => void, onError?: (e: Error) => void) =>
      register(workoutSubs, uid, onData, onError)
  );

  const latest = <T,>(list: SubRecord<T>[]) => {
    expect(list.length).toBeGreaterThan(0);
    return list[list.length - 1];
  };

  return {
    userSubs, workoutSubs,
    latestUserSub: () => latest(userSubs),
    latestWorkoutsSub: () => latest(workoutSubs),
    emitUser: (d: UserDocument | null) => latest(userSubs).emit(d),
    emitUserError: (e: Error) => latest(userSubs).emitError(e),
    emitWorkouts: (w: WorkoutLogEntry[]) => latest(workoutSubs).emit(w),
    emitWorkoutsError: (e: Error) => latest(workoutSubs).emitError(e),
    emitInitial: (d: UserDocument | null, w: WorkoutLogEntry[] = []) => {
      latest(userSubs).emit(d);
      latest(workoutSubs).emit(w);
    },
  };
}

async function withMutedConsoleError<T>(fn: () => Promise<T> | T): Promise<T> {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  try { return await fn(); } finally { spy.mockRestore(); }
}

describe("useUserData", () => {
  let subs: ReturnType<typeof createSubscriptionHarness>;

  beforeEach(() => {
    vi.resetAllMocks();
    subs = createSubscriptionHarness();
  });
  afterEach(() => { cleanup(); });

  it("splits useUserData.js into focused TypeScript modules", () => {
    for (const file of ["useUserData.ts", "userDataState.ts", "userDataSubscription.ts"]) {
      expect(existsSync(resolve(currentDir, file))).toBe(true);
    }
    expect(existsSync(resolve(currentDir, "useUserData.js"))).toBe(false);
  });

  it("returns exact 12 canonical keys when logged out, makes retrySync a no-op, and supports local in-memory mutations", async () => {
    const onSyncComplete = vi.fn();
    const { result } = renderHook(() => useUserData(null, { onSyncComplete }));

    expect(Object.keys(result.current).sort()).toEqual([
      "addWorkout", "clearLocalData", "deleteAll", "error", "plan", "profile",
      "resetProgram", "retrySync", "savePlan", "status", "updatePlan", "workouts",
    ]);
    for (const alias of ["userData", "isSynced", "syncError", "setUserData"]) {
      expect(alias in result.current).toBe(false);
    }
    expect(result.current).toMatchObject({ profile: null, plan: null, workouts: [], status: "ready", error: null });

    act(() => { result.current.retrySync(); });

    const p1 = makePlan("Local 1");
    const p2 = makePlan("Local 2");
    const prof = makeProfile("strength");
    await act(async () => {
      await expect(result.current.savePlan(p1, prof)).resolves.toEqual({ plan: p1, profile: prof });
      await expect(result.current.updatePlan(p2)).resolves.toEqual(p2);
      const saved = await result.current.addWorkout(makeWorkoutPayload({ focus: "Full Body" }));
      expect(saved.id).toMatch(/^local-/);
      expect(saved.focus).toBe("Full Body");
    });
    expect(result.current).toMatchObject({ plan: p2, profile: prof });
    expect(result.current.workouts).toHaveLength(1);

    await act(async () => { await result.current.resetProgram(); });
    expect(result.current.plan).toBeNull();
    expect(result.current.profile).toBeNull();
    expect(result.current.workouts).toHaveLength(1);
    expect(firestoreServiceMock.subscribeUserData).not.toHaveBeenCalled();
    expect(firestoreServiceMock.saveUserData).not.toHaveBeenCalled();
    expect(onSyncComplete).not.toHaveBeenCalled();
  });

  it("hydrates strictly subscribeUserData -> subscribeWorkouts (ignoring legacy history), invokes latest onSyncComplete once, and keeps stable subscriptions", () => {
    const firstCb = vi.fn();
    const secondCb = vi.fn();
    const { result, rerender } = renderHook(
      ({ user, onSyncComplete }: { user: { uid: string }; onSyncComplete: (h: boolean) => void }) =>
        useUserData(user, { onSyncComplete }),
      { initialProps: { user: { uid: "u-1" }, onSyncComplete: firstCb } }
    );

    expect(result.current).toMatchObject({ status: "loading", error: null });
    expect(firestoreServiceMock.subscribeUserData).toHaveBeenCalledTimes(1);
    expect(firestoreServiceMock.subscribeWorkouts).not.toHaveBeenCalled();

    const cloudPlan = makePlan("Cloud PPL");
    const cloudProfile = makeProfile("strength");
    subs.emitUser({ plan: cloudPlan, profile: cloudProfile, history: [{ workout: { dayName: "Monday" } }] });
    expect(firestoreServiceMock.subscribeWorkouts).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("loading");

    rerender({ user: { uid: "u-1" }, onSyncComplete: secondCb });
    const workouts = [makeWorkout("w-1")];
    subs.emitWorkouts(workouts);

    expect(result.current).toMatchObject({ status: "ready", error: null, plan: cloudPlan, profile: cloudProfile, workouts });
    expect(firstCb).not.toHaveBeenCalled();
    expect(secondCb).toHaveBeenCalledTimes(1);
    expect(secondCb).toHaveBeenCalledWith(true);

    // Live updates & identity churn must not resubscribe or re-invoke onSyncComplete
    rerender({ user: { uid: "u-1" }, onSyncComplete: vi.fn() });
    const updatedPlan = makePlan("Multi-device Plan");
    const updatedWorkouts = [makeWorkout("w-1"), makeWorkout("w-2")];
    subs.emitUser({ plan: updatedPlan, profile: cloudProfile });
    subs.emitWorkouts(updatedWorkouts);
    expect(result.current).toMatchObject({ plan: updatedPlan, workouts: updatedWorkouts });
    expect(firestoreServiceMock.subscribeUserData).toHaveBeenCalledTimes(1);
    expect(firestoreServiceMock.subscribeWorkouts).toHaveBeenCalledTimes(1);
    expect(secondCb).toHaveBeenCalledTimes(1);
  });

  it("hydrates null plan/profile while preserving workouts after Reset Program", () => {
    const onSyncComplete = vi.fn();
    const workouts = [makeWorkout("w-1"), makeWorkout("w-2")];
    const { result } = renderHook(() => useUserData({ uid: "u-reset" }, { onSyncComplete }));
    subs.emitInitial({ plan: null, profile: null }, workouts);
    expect(result.current).toMatchObject({ status: "ready", plan: null, profile: null, workouts });
    expect(onSyncComplete).toHaveBeenCalledWith(false);
  });

  it("bootstraps pre-login plan/profile once on empty cloud, retries via retrySync on failure, and never leaks across account switch", async () => {
    const localPlan = makePlan("Pre-login Plan");
    const localProfile = makeProfile("hypertrophy");
    const { result, rerender } = renderHook(
      ({ user }: { user: { uid: string } | null }) => useUserData(user),
      { initialProps: { user: null as { uid: string } | null } }
    );

    await act(async () => {
      await result.current.savePlan(localPlan, localProfile);
      await result.current.addWorkout(makeWorkoutPayload());
    });

    await withMutedConsoleError(async () => {
      const bootDeferred = createDeferred<void>();
      firestoreServiceMock.saveUserData.mockReturnValueOnce(bootDeferred.promise);
      rerender({ user: { uid: "u-boot" } });
      expect(result.current.plan).toBeNull();
      subs.emitInitial(null, []);
      // Echoed snapshot during bootstrap must not trigger a second saveUserData
      subs.emitWorkouts([]);
      expect(firestoreServiceMock.saveUserData).toHaveBeenCalledTimes(1);
      expect(firestoreServiceMock.saveUserData).toHaveBeenCalledWith("u-boot", { plan: localPlan, profile: localProfile });

      await act(async () => { bootDeferred.reject(new Error("Bootstrap failed")); });
      await waitFor(() => expect(result.current.status).toBe("error"));
      expect(result.current.error?.message).toBe("Bootstrap failed");
      expect(subs.latestUserSub().unsub).toHaveBeenCalledTimes(1);
    });

    firestoreServiceMock.saveUserData.mockResolvedValueOnce(undefined);
    act(() => { result.current.retrySync(); });
    expect(result.current).toMatchObject({ status: "loading", error: null });
    subs.emitInitial(null, []);
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current).toMatchObject({ plan: localPlan, profile: localProfile, workouts: [] });

    // Direct userA -> userB switch must clear userA immediately and never bootstrap into userB
    rerender({ user: { uid: "u-b" } });
    expect(result.current).toMatchObject({ status: "loading", plan: null, profile: null, workouts: [] });
    subs.emitInitial(null, []);
    expect(result.current).toMatchObject({ status: "ready", plan: null, profile: null, workouts: [] });
    expect(firestoreServiceMock.saveUserData).toHaveBeenCalledTimes(2);
  });

  describe("sync guards", () => {
    it.each([
      ["savePlan", MSG_ERR_SAVE, (h: ReturnType<typeof useUserData>) => h.savePlan(makePlan("X"), makeProfile())],
      ["updatePlan", MSG_ERR_DEFAULT, (h: ReturnType<typeof useUserData>) => h.updatePlan(makePlan("X"))],
      ["addWorkout", MSG_ERR_DEFAULT, (h: ReturnType<typeof useUserData>) => h.addWorkout(makeWorkoutPayload())],
      ["resetProgram", MSG_ERR_RESET, (h: ReturnType<typeof useUserData>) => h.resetProgram()],
    ] as const)("blocks %s during loading and error states with exact messages and zero writes", async (_name, errorMsg, invoke) => {
      await withMutedConsoleError(async () => {
        const { result } = renderHook(() => useUserData({ uid: "u-guard" }));
        await expect(invoke(result.current)).rejects.toThrow(MSG_PENDING);
        subs.emitUserError(new Error("offline"));
        expect(result.current.status).toBe("error");
        await expect(invoke(result.current)).rejects.toThrow(errorMsg);
        expect(firestoreServiceMock.saveUserData).not.toHaveBeenCalled();
        expect(firestoreServiceMock.addWorkout).not.toHaveBeenCalled();
        expect(firestoreServiceMock.resetUserProgram).not.toHaveBeenCalled();
      });
    });
  });

  it("applies optimistic doc mutations (savePlan, updatePlan, resetProgram), reconciles live snapshots, and rolls back on failure", async () => {
    const initialPlan = makePlan("Initial");
    const initialProfile = makeProfile("muscle");
    const existingWorkouts = [makeWorkout("w-1")];
    const { result } = renderHook(() => useUserData({ uid: "u-doc" }));
    subs.emitInitial({ plan: initialPlan, profile: initialProfile }, existingWorkouts);

    const saveD = createDeferred<void>();
    firestoreServiceMock.saveUserData.mockReturnValueOnce(saveD.promise);
    const savedPlan = makePlan("Saved");
    const savedProfile = makeProfile("strength");
    let savePromise!: ReturnType<typeof result.current.savePlan>;
    act(() => { savePromise = result.current.savePlan(savedPlan, savedProfile); });
    expect(result.current).toMatchObject({ plan: savedPlan, profile: savedProfile, workouts: existingWorkouts });
    await act(async () => { saveD.resolve(undefined); await expect(savePromise).resolves.toEqual({ plan: savedPlan, profile: savedProfile }); });

    // Pending updatePlan + live remote snapshot updates untouched profile; reject rolls back to live plan baseline
    const updateD = createDeferred<void>();
    firestoreServiceMock.saveUserData.mockReturnValueOnce(updateD.promise);
    let updatePromise!: ReturnType<typeof result.current.updatePlan>;
    act(() => { updatePromise = result.current.updatePlan(makePlan("Optimistic Update")); });
    const caughtUpdate = updatePromise.catch((e: unknown) => e);
    expect(result.current.plan?.programName).toBe("Optimistic Update");

    const remotePlan = makePlan("Remote Plan");
    const remoteProfile = makeProfile("endurance");
    subs.emitUser({ plan: remotePlan, profile: remoteProfile });
    expect(result.current).toMatchObject({ plan: makePlan("Optimistic Update"), profile: remoteProfile });

    await act(async () => { updateD.reject(new Error("update boom")); await caughtUpdate; });
    expect((await caughtUpdate as Error).message).toBe("update boom");
    expect(result.current).toMatchObject({ plan: remotePlan, profile: remoteProfile, workouts: existingWorkouts });

    // resetProgram optimistically clears plan/profile, preserves workouts, resolves
    firestoreServiceMock.resetUserProgram.mockResolvedValueOnce(undefined);
    await act(async () => { await result.current.resetProgram(); });
    expect(result.current).toMatchObject({ plan: null, profile: null, workouts: existingWorkouts });
  });

  it("awaits addWorkout without inserting temp entries, forwards payload verbatim, deduplicates by id, and preserves state on failure", async () => {
    const baseline = [makeWorkout("w-1")];
    const { result } = renderHook(() => useUserData({ uid: "u-wo" }));
    subs.emitInitial({ plan: makePlan(), profile: makeProfile() }, baseline);

    // 1) Resolve after snapshot echo: no temp entry while pending, zero duplicates after resolve
    const d1 = createDeferred<WorkoutLogEntry>();
    firestoreServiceMock.addWorkout.mockReturnValueOnce(d1.promise);
    const payload1 = makeWorkoutPayload({ focus: "Pull" });
    const payloadSnapshot = structuredClone(payload1);
    const saved1 = makeWorkout("w-real-1", { focus: "Pull" });

    let p1!: Promise<WorkoutLogEntry>;
    act(() => { p1 = result.current.addWorkout(payload1); });
    expect(result.current.workouts).toEqual(baseline);
    expect(firestoreServiceMock.addWorkout).toHaveBeenCalledWith("u-wo", payload1);
    expect(payload1).toEqual(payloadSnapshot);

    subs.emitWorkouts([...baseline, saved1]);
    await act(async () => { d1.resolve(saved1); await expect(p1).resolves.toEqual(saved1); });
    expect(result.current.workouts).toEqual([...baseline, saved1]);

    // 2) Resolve before snapshot echo: upserted by real id, subsequent echo does not duplicate
    const saved2 = makeWorkout("w-real-2", { focus: "Legs" });
    firestoreServiceMock.addWorkout.mockResolvedValueOnce(saved2);
    await act(async () => { await expect(result.current.addWorkout(makeWorkoutPayload({ focus: "Legs" }))).resolves.toEqual(saved2); });
    expect(result.current.workouts).toEqual([...baseline, saved1, saved2]);
    subs.emitWorkouts([...baseline, saved1, saved2]);
    expect(result.current.workouts).toEqual([...baseline, saved1, saved2]);

    // 3) Reject leaves workouts untouched
    firestoreServiceMock.addWorkout.mockRejectedValueOnce(new Error("add failed"));
    await expect(result.current.addWorkout(makeWorkoutPayload())).rejects.toThrow("add failed");
    expect(result.current.workouts).toEqual([...baseline, saved1, saved2]);
  });

  it("handles deleteAll (guards bypassed, flicker suppressed, failure recovery, teardown) and clearLocalData", async () => {
    const { result: loggedOut } = renderHook(() => useUserData(null));
    await expect(loggedOut.current.deleteAll()).rejects.toThrow("User ID is required to delete user data.");

    // Bypasses loading & error sync guards
    const { result: loadingHook } = renderHook(() => useUserData({ uid: "u-del-load" }));
    firestoreServiceMock.deleteUserData.mockResolvedValueOnce({ deletedWorkoutsCount: 0 });
    await act(async () => { await expect(loadingHook.current.deleteAll()).resolves.toEqual({ deletedWorkoutsCount: 0 }); });

    await withMutedConsoleError(async () => {
      const { result: errorHook } = renderHook(() => useUserData({ uid: "u-del-err" }));
      subs.emitUserError(new Error("offline"));
      expect(errorHook.current.status).toBe("error");
      firestoreServiceMock.deleteUserData.mockResolvedValueOnce({ deletedWorkoutsCount: 2 });
      await act(async () => { await expect(errorHook.current.deleteAll()).resolves.toEqual({ deletedWorkoutsCount: 2 }); });
    });

    const { result } = renderHook(() => useUserData({ uid: "u-del" }));
    const initialPlan = makePlan("Active");
    const initialWorkouts = [makeWorkout("w-1")];
    subs.emitInitial({ plan: initialPlan, profile: makeProfile() }, initialWorkouts);
    const userSub = subs.latestUserSub();
    const workoutsSub = subs.latestWorkoutsSub();

    // Pending delete suppresses partial snapshots; failure keeps state and resumes live snapshots
    const failDel = createDeferred<DeleteUserDataResult>();
    firestoreServiceMock.deleteUserData.mockReturnValueOnce(failDel.promise);
    let failP!: Promise<DeleteUserDataResult>;
    act(() => { failP = result.current.deleteAll(); });
    const caughtDel = failP.catch((e: unknown) => e);
    subs.emitWorkouts([]);
    subs.emitUser(null);
    expect(result.current).toMatchObject({ plan: initialPlan, workouts: initialWorkouts });

    await act(async () => { failDel.reject(new Error("delete failed")); await caughtDel; });
    expect((await caughtDel as Error).message).toBe("delete failed");
    expect(userSub.unsub).not.toHaveBeenCalled();
    const refreshed = [makeWorkout("w-after-fail")];
    subs.emitWorkouts(refreshed);
    expect(result.current.workouts).toEqual(refreshed);

    // Resolve clears state and tears down listeners once
    firestoreServiceMock.deleteUserData.mockResolvedValueOnce({ deletedWorkoutsCount: 1 });
    await act(async () => { await expect(result.current.deleteAll()).resolves.toEqual({ deletedWorkoutsCount: 1 }); });
    expect(result.current).toMatchObject({ plan: null, profile: null, workouts: [] });
    expect(userSub.unsub).toHaveBeenCalledTimes(1);
    expect(workoutsSub.unsub).toHaveBeenCalledTimes(1);
    userSub.emit({ plan: makePlan("Late"), profile: makeProfile() });
    expect(result.current.plan).toBeNull();

    // clearLocalData clears state and tears down listeners with zero Firestore writes
    const { result: clearHook } = renderHook(() => useUserData({ uid: "u-clear" }));
    subs.emitInitial({ plan: makePlan("Local Clear"), profile: makeProfile() }, [makeWorkout("w-c")]);
    const clearSub = subs.latestUserSub();
    const saveCallsBefore = firestoreServiceMock.saveUserData.mock.calls.length;
    act(() => { clearHook.current.clearLocalData(); });
    expect(clearHook.current).toMatchObject({ plan: null, profile: null, workouts: [] });
    expect(clearSub.unsub).toHaveBeenCalledTimes(1);
    expect(firestoreServiceMock.saveUserData).toHaveBeenCalledTimes(saveCallsBefore);
  });

  it("handles synchronous, initial, and mid-session listener errors and recovers via retrySync", async () => {
    await withMutedConsoleError(() => {
      const syncUnsub = vi.fn();
      const syncErr = new Error("sync-subscribe-error");
      firestoreServiceMock.subscribeUserData.mockImplementationOnce(
        (_uid: string, _onData: unknown, onError?: (e: Error) => void) => {
          onError?.(syncErr);
          return syncUnsub;
        }
      );

      const onSyncComplete = vi.fn();
      const { result } = renderHook(() => useUserData({ uid: "u-err" }, { onSyncComplete }));
      expect(result.current).toMatchObject({ status: "error", error: syncErr });
      expect(syncUnsub).toHaveBeenCalledTimes(1);
      expect(onSyncComplete).toHaveBeenCalledWith(false);

      // Recover via retrySync -> hydrates ready
      act(() => { result.current.retrySync(); });
      expect(result.current).toMatchObject({ status: "loading", error: null });
      const plan = makePlan("Recovered");
      subs.emitInitial({ plan, profile: makeProfile() }, [makeWorkout("w-ok")]);
      expect(result.current).toMatchObject({ status: "ready", error: null, plan });
      expect(onSyncComplete).toHaveBeenCalledTimes(2);
      expect(onSyncComplete).toHaveBeenLastCalledWith(true);

      // Mid-session listener error preserves hydrated data, tears down listeners, does not re-fire onSyncComplete
      const midErr = new Error("mid-session-disconnect");
      const activeUserSub = subs.latestUserSub();
      const activeWorkoutsSub = subs.latestWorkoutsSub();
      subs.emitWorkoutsError(midErr);
      expect(result.current).toMatchObject({ status: "error", error: midErr, plan });
      expect(activeUserSub.unsub).toHaveBeenCalledTimes(1);
      expect(activeWorkoutsSub.unsub).toHaveBeenCalledTimes(1);
      expect(onSyncComplete).toHaveBeenCalledTimes(2);
    });
  });

  it("isolates unmount, logout, same-UID re-login, and account switch from late snapshots and late write settlements", async () => {
    const { result, rerender, unmount } = renderHook(
      ({ user }: { user: { uid: string } | null }) => useUserData(user),
      { initialProps: { user: { uid: "u-iso" } as { uid: string } | null } }
    );
    subs.emitInitial({ plan: makePlan("S1"), profile: makeProfile() }, [makeWorkout("w-1")]);
    const s1Sub = subs.latestUserSub();

    const okWrite = createDeferred<void>();
    const failWrite = createDeferred<WorkoutLogEntry>();
    firestoreServiceMock.saveUserData.mockReturnValueOnce(okWrite.promise);
    firestoreServiceMock.addWorkout.mockReturnValueOnce(failWrite.promise);

    let pOk!: Promise<WorkoutPlan>;
    let pFail!: Promise<WorkoutLogEntry>;
    act(() => {
      pOk = result.current.updatePlan(makePlan("Stale S1"));
      pFail = result.current.addWorkout(makeWorkoutPayload());
    });
    const caughtFail = pFail.catch((e: unknown) => e);

    // Logout -> same-UID re-login -> fresh Session 2
    rerender({ user: null });
    expect(result.current).toMatchObject({ status: "ready", plan: null, profile: null, workouts: [] });
    expect(s1Sub.unsub).toHaveBeenCalledTimes(1);
    s1Sub.emit({ plan: makePlan("Late Snapshot"), profile: makeProfile() });
    expect(result.current.plan).toBeNull();

    rerender({ user: { uid: "u-iso" } });
    expect(result.current.status).toBe("loading");
    const s2Plan = makePlan("S2");
    subs.emitInitial({ plan: s2Plan, profile: makeProfile("s2") }, []);

    await act(async () => {
      okWrite.resolve(undefined);
      failWrite.reject(new Error("late s1 failure"));
      await pOk;
      await caughtFail;
    });
    expect((await caughtFail as Error).message).toBe("late s1 failure");
    expect(result.current).toMatchObject({ plan: s2Plan, workouts: [] });

    const s2UserSub = subs.latestUserSub();
    const s2WorkoutsSub = subs.latestWorkoutsSub();
    unmount();
    expect(s2UserSub.unsub).toHaveBeenCalledTimes(1);
    expect(s2WorkoutsSub.unsub).toHaveBeenCalledTimes(1);
  });
});
