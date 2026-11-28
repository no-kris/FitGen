// @vitest-environment jsdom
import { memo, useContext, useEffect } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, act, cleanup } from "@testing-library/react";
import { useAuthContext } from "./context/AuthContext";
import { useDataContext } from "./context/DataContext";
import { VIEWS } from "./views";

const authMocks = vi.hoisted(() => ({
  subscribeToAuthChanges: vi.fn(),
  logout: vi.fn(),
}));

const authCallbacks = vi.hoisted(() => ({
  listener: null,
}));

const firestoreServiceMock = vi.hoisted(() => ({
  getUserData: vi.fn(),
  getWorkouts: vi.fn(),
  saveUserData: vi.fn(),
  migrateLegacyHistory: vi.fn(),
  addWorkout: vi.fn(),
  clearUserData: vi.fn(),
  resetUserProgram: vi.fn(),
  deleteUserData: vi.fn(),
  subscribeUserData: vi.fn(),
  subscribeWorkouts: vi.fn(),
}));

const contextStore = vi.hoisted(() => ({
  auth: null,
  data: null,
  value: null,
}));

const probeStats = vi.hoisted(() => ({
  authRenders: 0,
  dataRenders: 0,
  lastAuthValue: null,
  lastDataValue: null,
}));

const toastProbe = vi.hoisted(() => ({
  ToastContext: null,
  actions: null,
}));

const TOAST_CONTEXT_PATH = "./context/ToastContext.js";

async function loadToastContext() {
  try {
    const mod = await import(TOAST_CONTEXT_PATH);
    return mod.ToastContext ?? null;
  } catch {
    return null;
  }
}

function resetTestStores() {
  contextStore.auth = null;
  contextStore.data = null;
  contextStore.value = null;
  probeStats.authRenders = 0;
  probeStats.dataRenders = 0;
  probeStats.lastAuthValue = null;
  probeStats.lastDataValue = null;
  toastProbe.ToastContext = null;
  toastProbe.actions = null;
}

const AuthOnlyProbe = memo(function AuthOnlyProbe() {
  const auth = useAuthContext();
  useEffect(() => {
    probeStats.authRenders += 1;
    probeStats.lastAuthValue = auth;
  });
  return null;
});

const DataOnlyProbe = memo(function DataOnlyProbe() {
  const data = useDataContext();
  useEffect(() => {
    probeStats.dataRenders += 1;
    probeStats.lastDataValue = data;
  });
  return null;
});

const ToastCaptureProbe = memo(function ToastCaptureProbe({ toastContext }) {
  const toast = useContext(toastContext);
  useEffect(() => {
    toastProbe.actions = toast;
  });
  return null;
});

function ContextCapture({ label, children = null }) {
  const auth = useAuthContext();
  const data = useDataContext();
  useEffect(() => {
    contextStore.auth = auth;
    contextStore.data = data;
    contextStore.value = { ...auth, ...data };
  });
  return <div>{children ?? label}</div>;
}

vi.mock("./services/firebase/authServices", () => ({
  authService: {
    subscribeToAuthChanges: authMocks.subscribeToAuthChanges,
    logout: authMocks.logout,
  },
}));

vi.mock("./services/firebase/firestoreServices", () => ({
  firestoreService: firestoreServiceMock,
}));

vi.mock("./features/onboarding/WelcomeScreen", () => ({
  default: function MockWelcomeScreen() {
    return <ContextCapture label="Welcome Harness" />;
  },
}));

vi.mock("./components/layout/Layout", () => ({
  default: function MockLayout({ children }) {
    return (
      <section aria-label="Layout Chrome">
        <AuthOnlyProbe />
        <DataOnlyProbe />
        {toastProbe.ToastContext && (
          <ToastCaptureProbe toastContext={toastProbe.ToastContext} />
        )}
        <ContextCapture label="Layout">{children}</ContextCapture>
      </section>
    );
  },
}));

vi.mock("./features/dashboard/PlanDashboard", () => ({
  default: function MockPlanDashboard() {
    return <ContextCapture label="Plan View" />;
  },
}));

vi.mock("./features/onboarding/ProfileSetupForm", () => ({
  default: function MockProfileSetupForm() {
    return <ContextCapture label="Profile Setup View" />;
  },
}));

vi.mock("./components/screens/ProfileScreen", () => ({
  default: function MockProfileScreen() {
    return <ContextCapture label="Profile View" />;
  },
}));

vi.mock("./components/screens/LogsScreen", () => ({
  default: function MockLogsScreen() {
    return <ContextCapture label="Logs View" />;
  },
}));

vi.mock("./features/workout/ActiveWorkout", () => ({
  default: function MockActiveWorkout() {
    return <ContextCapture label="Active View" />;
  },
}));

vi.mock("./features/auth/AuthModal", () => ({
  default: function MockAuthModal() {
    return <div>Auth Modal</div>;
  },
}));

import App from "./App";

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createSubscriptionHarness() {
  const userSubs = [];
  const workoutSubs = [];

  firestoreServiceMock.subscribeUserData.mockImplementation(
    (uid, onData, onError) => {
      const sub = {
        uid,
        onData,
        onError,
        unsub: vi.fn(),
        emit: (data) => {
          act(() => {
            onData(data);
          });
        },
        emitError: (err) => {
          act(() => {
            onError?.(err);
          });
        },
      };
      userSubs.push(sub);
      return sub.unsub;
    }
  );

  firestoreServiceMock.subscribeWorkouts.mockImplementation(
    (uid, onData, onError) => {
      const sub = {
        uid,
        onData,
        onError,
        unsub: vi.fn(),
        emit: (workouts) => {
          act(() => {
            onData(workouts);
          });
        },
        emitError: (err) => {
          act(() => {
            onError?.(err);
          });
        },
      };
      workoutSubs.push(sub);
      return sub.unsub;
    }
  );

  return {
    userSubs,
    workoutSubs,
    latestUserSub: () => {
      expect(userSubs.length).toBeGreaterThan(0);
      return userSubs[userSubs.length - 1];
    },
    latestWorkoutsSub: () => {
      expect(workoutSubs.length).toBeGreaterThan(0);
      return workoutSubs[workoutSubs.length - 1];
    },
    emitUser: (data) => {
      expect(userSubs.length).toBeGreaterThan(0);
      act(() => {
        userSubs[userSubs.length - 1].onData(data);
      });
    },
    emitUserError: (err) => {
      expect(userSubs.length).toBeGreaterThan(0);
      act(() => {
        userSubs[userSubs.length - 1].onError?.(err);
      });
    },
    emitWorkouts: (workouts) => {
      expect(workoutSubs.length).toBeGreaterThan(0);
      act(() => {
        workoutSubs[workoutSubs.length - 1].onData(workouts);
      });
    },
    emitWorkoutsError: (err) => {
      expect(workoutSubs.length).toBeGreaterThan(0);
      act(() => {
        workoutSubs[workoutSubs.length - 1].onError?.(err);
      });
    },
    emitInitial: (userData, workouts = []) => {
      expect(userSubs.length).toBeGreaterThan(0);
      act(() => {
        userSubs[userSubs.length - 1].onData(userData);
      });
      expect(workoutSubs.length).toBeGreaterThan(0);
      act(() => {
        workoutSubs[workoutSubs.length - 1].onData(workouts);
      });
    },
  };
}

describe("App handleSavePlan, handleResetSystem, and sync guards", () => {
  let subs;

  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();
    authCallbacks.listener = null;
    resetTestStores();
    subs = createSubscriptionHarness();
    authMocks.subscribeToAuthChanges.mockImplementation((cb) => {
      authCallbacks.listener = cb;
      return vi.fn();
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("blocks handleSavePlan while user is signed in and isSynced is false (pending), with zero Firestore writes", async () => {
    render(<App />);

    await act(async () => {
      authCallbacks.listener({ uid: "user-1", isAnonymous: false });
    });

    expect(firestoreServiceMock.subscribeUserData).toHaveBeenCalledTimes(1);
    expect(contextStore.value.status).toBe("loading");
    expect(contextStore.value.isSynced).toBe(false);
    expect(contextStore.value.syncError).toBeNull();

    await expect(
      Promise.resolve().then(() =>
        contextStore.value.handleSavePlan(
          { programName: "New Plan", weeks: [] },
          { goal: "strength" }
        )
      )
    ).rejects.toThrow(
      "Still syncing your data from the cloud. Please try again in a moment."
    );

    expect(firestoreServiceMock.saveUserData).not.toHaveBeenCalled();
    expect(contextStore.value.view).toBe("welcome");
  });

  it("distinguishes syncError from pending in handleSavePlan and handleResetSystem", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      render(<App />);

      await act(async () => {
        authCallbacks.listener({ uid: "user-sync-err", isAnonymous: false });
      });

      subs.emitUserError(new Error("Firestore offline"));

      expect(contextStore.value.status).toBe("error");
      expect(contextStore.value.syncError).toBeInstanceOf(Error);
      expect(contextStore.value.error).toBe(contextStore.value.syncError);
      expect(contextStore.value.isSynced).toBe(false);

      await expect(
        Promise.resolve().then(() =>
          contextStore.value.handleSavePlan(
            { programName: "Plan", weeks: [] },
            { goal: "strength" }
          )
        )
      ).rejects.toThrow(
        "Cloud sync failed. Please retry sync before saving your plan."
      );

      await expect(
        Promise.resolve().then(() => contextStore.value.handleResetSystem())
      ).rejects.toThrow(
        "Cloud sync failed. Please retry sync before resetting your program."
      );

      expect(firestoreServiceMock.saveUserData).not.toHaveBeenCalled();
      expect(firestoreServiceMock.resetUserProgram).not.toHaveBeenCalled();
      expect(firestoreServiceMock.deleteUserData).not.toHaveBeenCalled();
      expect(firestoreServiceMock.clearUserData).not.toHaveBeenCalled();
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("blocks handleResetSystem while sync is pending with zero Firestore writes", async () => {
    render(<App />);

    await act(async () => {
      authCallbacks.listener({ uid: "user-pending-reset", isAnonymous: false });
    });

    expect(firestoreServiceMock.subscribeUserData).toHaveBeenCalledTimes(1);
    expect(contextStore.value.status).toBe("loading");
    expect(contextStore.value.isSynced).toBe(false);
    expect(contextStore.value.syncError).toBeNull();

    await expect(
      Promise.resolve().then(() => contextStore.value.handleResetSystem())
    ).rejects.toThrow(
      "Still syncing your data from the cloud. Please try again in a moment."
    );

    expect(firestoreServiceMock.resetUserProgram).not.toHaveBeenCalled();
    expect(firestoreServiceMock.deleteUserData).not.toHaveBeenCalled();
    expect(firestoreServiceMock.clearUserData).not.toHaveBeenCalled();
  });

  it("awaits saveUserData in handleSavePlan once synced and leaves view unchanged on write failure", async () => {
    render(<App />);

    await act(async () => {
      authCallbacks.listener({ uid: "user-2", isAnonymous: false });
    });

    subs.emitInitial(null, []);

    expect(contextStore.value.isSynced).toBe(true);

    firestoreServiceMock.saveUserData.mockRejectedValueOnce(
      new Error("Firestore write failed")
    );

    await expect(
      Promise.resolve().then(() =>
        contextStore.value.handleSavePlan(
          { programName: "Plan A", weeks: [] },
          { goal: "muscle" }
        )
      )
    ).rejects.toThrow("Firestore write failed");

    expect(contextStore.value.view).not.toBe("plan");
    expect(contextStore.value.userData.plan).toBeNull();
    expect(contextStore.value.plan).toBeNull();

    const saveDeferred = createDeferred();
    firestoreServiceMock.saveUserData.mockReturnValueOnce(saveDeferred.promise);

    const pendingSave = contextStore.value.handleSavePlan(
      { programName: "Plan B", weeks: [] },
      { goal: "muscle" }
    );

    expect(contextStore.value.view).not.toBe("plan");

    await act(async () => {
      saveDeferred.resolve(undefined);
      await pendingSave;
    });

    await waitFor(() => {
      expect(contextStore.value.view).toBe("plan");
    });
    expect(contextStore.value.userData.plan.programName).toBe("Plan B");
    expect(contextStore.value.plan.programName).toBe("Plan B");
  });

  it("handleSavePlan shows optimistic plan/profile while pinning Profile Setup View until resolve, and rolls back cleanly on reject", async () => {
    render(<App />);

    await act(async () => {
      authCallbacks.listener({ uid: "user-opt-save", isAnonymous: false });
    });

    subs.emitInitial(null, []);

    expect(contextStore.value.isSynced).toBe(true);
    expect(contextStore.value.view).toBe("profile");

    expect(screen.getByText("Profile Setup View")).toBeTruthy();
    expect(screen.queryByText("Profile View")).toBeNull();

    // 1) In-flight write that fails: optimistic state is visible while Profile Setup View stays pinned
    const failDeferred = createDeferred();
    firestoreServiceMock.saveUserData.mockReturnValueOnce(failDeferred.promise);

    const draftPlan = { programName: "Optimistic Draft", weeks: [] };
    const draftProfile = { goal: "Build Muscle" };

    let pendingFail;
    act(() => {
      pendingFail = contextStore.value.handleSavePlan(draftPlan, draftProfile);
    });
    const caughtFail = pendingFail.catch((err) => err);

    expect(contextStore.value.plan).toEqual(draftPlan);
    expect(contextStore.value.profile).toEqual(draftProfile);
    expect(contextStore.value.userData.plan).toEqual(draftPlan);
    expect(contextStore.value.userData.profile).toEqual(draftProfile);
    expect(contextStore.value.view).toBe("profile");
    expect(screen.getByText("Profile Setup View")).toBeTruthy();
    expect(screen.queryByText("Profile View")).toBeNull();

    await act(async () => {
      failDeferred.reject(new Error("Cloud save failed"));
      await caughtFail;
    });

    expect((await caughtFail).message).toBe("Cloud save failed");
    expect(contextStore.value.plan).toBeNull();
    expect(contextStore.value.profile).toBeNull();
    expect(contextStore.value.userData.plan).toBeNull();
    expect(contextStore.value.userData.profile).toBeNull();
    expect(contextStore.value.view).toBe("profile");
    expect(screen.getByText("Profile Setup View")).toBeTruthy();
    expect(screen.queryByText("Profile View")).toBeNull();

    // 2) Retry that resolves: stays pinned while pending, then switches to Plan View on resolve
    const okDeferred = createDeferred();
    firestoreServiceMock.saveUserData.mockReturnValueOnce(okDeferred.promise);

    let pendingOk;
    act(() => {
      pendingOk = contextStore.value.handleSavePlan(draftPlan, draftProfile);
    });

    expect(contextStore.value.plan).toEqual(draftPlan);
    expect(contextStore.value.profile).toEqual(draftProfile);
    expect(contextStore.value.view).toBe("profile");
    expect(screen.getByText("Profile Setup View")).toBeTruthy();
    expect(screen.queryByText("Profile View")).toBeNull();

    await act(async () => {
      okDeferred.resolve(undefined);
      await pendingOk;
    });

    await waitFor(() => {
      expect(contextStore.value.view).toBe("plan");
    });
    expect(screen.getByText("Plan View")).toBeTruthy();
    expect(contextStore.value.plan).toEqual(draftPlan);
    expect(contextStore.value.profile).toEqual(draftProfile);
  });

  it("handleResetSystem optimistically clears plan/profile while pinning Profile View until resolve, rolls back on reject, and mounts Profile Setup View on resolve", async () => {
    const existingPlan = { programName: "PPL", weeks: [] };
    const existingProfile = { goal: "Build Muscle" };
    const existingHistory = [
      {
        id: "w-1",
        weekNumber: 1,
        dayNumber: 1,
        dayName: "Monday",
        focus: "Push",
        logs: [],
        duration: 1800,
        completedAt: "2026-11-20T10:00:00.000Z",
      },
    ];

    localStorage.setItem("fitgen:active:v1", JSON.stringify({ weekNumber: 1 }));

    render(<App />);

    await act(async () => {
      authCallbacks.listener({ uid: "user-opt-reset", isAnonymous: false });
    });

    subs.emitInitial(
      { plan: existingPlan, profile: existingProfile },
      existingHistory
    );

    expect(contextStore.value.isSynced).toBe(true);
    expect(contextStore.value.view).toBe("plan");

    const active = { dayName: "Monday", weekNumber: 1 };
    act(() => {
      contextStore.value.setActiveWorkout(active);
      contextStore.value.setView("profile");
    });

    expect(screen.getByText("Profile View")).toBeTruthy();
    expect(screen.queryByText("Profile Setup View")).toBeNull();

    // 1) In-flight reset that fails: plan/profile are optimistically null, workouts preserved, Profile View pinned
    const failDeferred = createDeferred();
    firestoreServiceMock.resetUserProgram.mockReturnValueOnce(
      failDeferred.promise
    );

    let pendingFail;
    act(() => {
      pendingFail = contextStore.value.handleResetSystem();
    });
    const caughtFail = pendingFail.catch((err) => err);

    expect(contextStore.value.plan).toBeNull();
    expect(contextStore.value.profile).toBeNull();
    expect(contextStore.value.userData.plan).toBeNull();
    expect(contextStore.value.userData.profile).toBeNull();
    expect(contextStore.value.workouts).toEqual(existingHistory);
    expect(contextStore.value.activeWorkout).toEqual(active);
    expect(localStorage.getItem("fitgen:active:v1")).not.toBeNull();
    expect(screen.getByText("Profile View")).toBeTruthy();
    expect(screen.queryByText("Profile Setup View")).toBeNull();

    await act(async () => {
      failDeferred.reject(new Error("Reset write rejected"));
      await caughtFail;
    });

    expect((await caughtFail).message).toBe("Reset write rejected");
    expect(contextStore.value.plan).toEqual(existingPlan);
    expect(contextStore.value.profile).toEqual(existingProfile);
    expect(contextStore.value.workouts).toEqual(existingHistory);
    expect(contextStore.value.activeWorkout).toEqual(active);
    expect(localStorage.getItem("fitgen:active:v1")).not.toBeNull();
    expect(screen.getByText("Profile View")).toBeTruthy();
    expect(screen.queryByText("Profile Setup View")).toBeNull();

    // 2) Retry reset that resolves: stays pinned while pending, then clears activeWorkout/storage and mounts Profile Setup View
    const okDeferred = createDeferred();
    firestoreServiceMock.resetUserProgram.mockReturnValueOnce(
      okDeferred.promise
    );

    let pendingOk;
    act(() => {
      pendingOk = contextStore.value.handleResetSystem();
    });

    expect(contextStore.value.plan).toBeNull();
    expect(contextStore.value.profile).toBeNull();
    expect(contextStore.value.workouts).toEqual(existingHistory);
    expect(screen.getByText("Profile View")).toBeTruthy();
    expect(screen.queryByText("Profile Setup View")).toBeNull();

    await act(async () => {
      okDeferred.resolve(undefined);
      await pendingOk;
    });

    expect(contextStore.value.plan).toBeNull();
    expect(contextStore.value.profile).toBeNull();
    expect(contextStore.value.workouts).toEqual(existingHistory);
    expect(contextStore.value.activeWorkout).toBeNull();
    expect(localStorage.getItem("fitgen:active:v1")).toBeNull();
    expect(contextStore.value.view).toBe("profile");
    expect(screen.getByText("Profile Setup View")).toBeTruthy();
    expect(screen.queryByText("Profile View")).toBeNull();
  });

  it("handleResetSystem awaits resetUserProgram, clears plan/profile/activeWorkout/active storage, preserves history, and switches view to profile", async () => {
    const existingHistory = [
      { id: "w-1", weekNumber: 1, dayNumber: 1, dayName: "Monday", focus: "Push", logs: [], duration: 1800, completedAt: "2026-11-20T10:00:00.000Z" },
      { id: "w-2", weekNumber: 1, dayNumber: 2, dayName: "Wednesday", focus: "Pull", logs: [], duration: 1500, completedAt: "2026-11-22T10:00:00.000Z" },
    ];
    firestoreServiceMock.resetUserProgram.mockResolvedValueOnce(undefined);

    localStorage.setItem("fitgen:active:v1", JSON.stringify({ weekNumber: 1 }));
    localStorage.setItem("fitgen-active", JSON.stringify({ legacy: true }));
    localStorage.setItem("fitgen-active-w1-d1", "{}");
    localStorage.setItem("theme", "dark");

    render(<App />);

    await act(async () => {
      authCallbacks.listener({ uid: "user-reset-ok", isAnonymous: false });
    });

    subs.emitInitial(
      {
        plan: { programName: "PPL", weeks: [] },
        profile: { goal: "Build Muscle" },
      },
      existingHistory
    );

    expect(contextStore.value.isSynced).toBe(true);
    expect(contextStore.value.view).toBe("plan");

    act(() => {
      contextStore.value.setActiveWorkout({ dayName: "Monday", weekNumber: 1 });
    });
    expect(contextStore.value.activeWorkout).not.toBeNull();

    await act(async () => {
      await contextStore.value.handleResetSystem();
    });

    expect(firestoreServiceMock.resetUserProgram).toHaveBeenCalledTimes(1);
    expect(firestoreServiceMock.resetUserProgram).toHaveBeenCalledWith(
      "user-reset-ok"
    );
    expect(firestoreServiceMock.deleteUserData).not.toHaveBeenCalled();
    expect(firestoreServiceMock.clearUserData).not.toHaveBeenCalled();

    expect(contextStore.value.plan).toBeNull();
    expect(contextStore.value.profile).toBeNull();
    expect(contextStore.value.workouts).toEqual(existingHistory);
    expect(contextStore.value.userData.plan).toBeNull();
    expect(contextStore.value.userData.profile).toBeNull();
    expect(contextStore.value.userData.history).toEqual(existingHistory);
    expect(contextStore.value.activeWorkout).toBeNull();
    expect(contextStore.value.view).toBe("profile");

    expect(localStorage.getItem("fitgen:active:v1")).toBeNull();
    expect(localStorage.getItem("fitgen-active")).toBeNull();
    expect(localStorage.getItem("fitgen-active-w1-d1")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("handleResetSystem rethrows on resetUserProgram failure and leaves state, activeWorkout, storage, and view unchanged", async () => {
    const existingHistory = [
      { id: "w-1", weekNumber: 1, dayNumber: 1, dayName: "Monday", focus: "Push", logs: [], duration: 1200, completedAt: "2026-11-20T10:00:00.000Z" },
    ];
    const existingPlan = { programName: "PPL", weeks: [] };
    const existingProfile = { goal: "Build Muscle" };

    firestoreServiceMock.resetUserProgram.mockRejectedValueOnce(
      new Error("Reset failed on server")
    );

    localStorage.setItem("fitgen:active:v1", JSON.stringify({ weekNumber: 1 }));

    render(<App />);

    await act(async () => {
      authCallbacks.listener({ uid: "user-reset-fail", isAnonymous: false });
    });

    subs.emitInitial(
      { plan: existingPlan, profile: existingProfile },
      existingHistory
    );

    expect(contextStore.value.isSynced).toBe(true);
    expect(contextStore.value.view).toBe("plan");

    const active = { dayName: "Monday", weekNumber: 1 };
    act(() => {
      contextStore.value.setActiveWorkout(active);
    });

    await expect(
      Promise.resolve().then(() => contextStore.value.handleResetSystem())
    ).rejects.toThrow("Reset failed on server");

    expect(contextStore.value.userData.plan).toEqual(existingPlan);
    expect(contextStore.value.userData.profile).toEqual(existingProfile);
    expect(contextStore.value.userData.history).toEqual(existingHistory);
    expect(contextStore.value.activeWorkout).toEqual(active);
    expect(localStorage.getItem("fitgen:active:v1")).not.toBeNull();
    expect(contextStore.value.view).toBe("plan");
  });

  it("clearStorage resets unified data state, activeWorkout, and all fitgen:active* and fitgen-active* storage keys", async () => {
    localStorage.setItem("fitgen:active:v1", JSON.stringify({ weekNumber: 1 }));
    localStorage.setItem("fitgen-active", JSON.stringify({ old: true }));
    localStorage.setItem("fitgen-active-w1-d1", "{}");
    localStorage.setItem("fitgen:active:v0", "{}");
    localStorage.setItem("theme", "dark");

    render(<App />);

    await act(async () => {
      await contextStore.value.savePlan(
        { programName: "PPL", weeks: [] },
        { goal: "muscle" }
      );
      await contextStore.value.addWorkout({
        weekNumber: 1,
        dayNumber: 1,
        dayName: "Monday",
        focus: "Push",
        logs: [],
        duration: 600,
        completedAt: "2026-11-24T10:00:00.000Z",
      });
      contextStore.value.setActiveWorkout({ weekNumber: 1, dayName: "Monday" });
    });

    expect(contextStore.value.plan).not.toBeNull();
    expect(contextStore.value.profile).not.toBeNull();
    expect(contextStore.value.workouts).toHaveLength(1);
    expect(contextStore.value.activeWorkout).not.toBeNull();

    act(() => {
      contextStore.value.clearStorage();
    });

    expect(contextStore.value.profile).toBeNull();
    expect(contextStore.value.plan).toBeNull();
    expect(contextStore.value.workouts).toEqual([]);
    expect(contextStore.value.userData).toEqual({
      profile: null,
      plan: null,
      history: [],
    });
    expect(contextStore.value.activeWorkout).toBeNull();
    expect(localStorage.getItem("fitgen:active:v1")).toBeNull();
    expect(localStorage.getItem("fitgen-active")).toBeNull();
    expect(localStorage.getItem("fitgen-active-w1-d1")).toBeNull();
    expect(localStorage.getItem("fitgen:active:v0")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("integrates status, retrySync, and deleteAll through AppContext end-to-end", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const initialErr = new Error("Initial sync timeout");

    try {
      render(<App />);
      expect(contextStore.value.status).toBe("ready");
      expect(contextStore.value.isSynced).toBe(false);

      await act(async () => {
        authCallbacks.listener({ uid: "user-e2e", isAnonymous: false });
      });

      subs.emitUserError(initialErr);

      expect(contextStore.value.status).toBe("error");
      expect(contextStore.value.error).toBe(initialErr);
      expect(contextStore.value.syncError).toBe(initialErr);

      act(() => {
        contextStore.value.retrySync();
      });

      expect(contextStore.value.status).toBe("loading");
      expect(contextStore.value.error).toBeNull();
      expect(contextStore.value.syncError).toBeNull();

      subs.emitInitial(
        {
          plan: { programName: "E2E Plan", weeks: [] },
          profile: { goal: "strength" },
        },
        [{ id: "w-e2e", weekNumber: 1, dayNumber: 1, dayName: "Monday" }]
      );

      expect(contextStore.value.status).toBe("ready");
      expect(contextStore.value.isSynced).toBe(true);
      expect(contextStore.value.plan.programName).toBe("E2E Plan");
      expect(contextStore.value.profile.goal).toBe("strength");
      expect(contextStore.value.workouts).toHaveLength(1);
      expect(contextStore.value.userData).toEqual({
        profile: contextStore.value.profile,
        plan: contextStore.value.plan,
        history: contextStore.value.workouts,
      });

      firestoreServiceMock.deleteUserData.mockResolvedValueOnce({
        deletedWorkoutsCount: 1,
      });

      let deleteResult;
      await act(async () => {
        deleteResult = await contextStore.value.deleteAll();
      });

      expect(firestoreServiceMock.deleteUserData).toHaveBeenCalledWith(
        "user-e2e"
      );
      expect(deleteResult).toEqual({ deletedWorkoutsCount: 1 });
      expect(contextStore.value.plan).toBeNull();
      expect(contextStore.value.profile).toBeNull();
      expect(contextStore.value.workouts).toEqual([]);
      expect(contextStore.value.userData).toEqual({
        profile: null,
        plan: null,
        history: [],
      });
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("propagates live multi-device users/{uid} and workouts snapshots through AppContext without resetting view, surfaces mid-session listener errors, and recovers via retrySync", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const w1 = {
      id: "w-1",
      weekNumber: 1,
      dayNumber: 1,
      dayName: "Monday",
      focus: "Push",
      logs: [],
      duration: 1200,
      completedAt: "2026-11-20T10:00:00.000Z",
    };
    const w2 = {
      id: "w-2",
      weekNumber: 1,
      dayNumber: 2,
      dayName: "Wednesday",
      focus: "Pull",
      logs: [],
      duration: 1500,
      completedAt: "2026-11-22T10:00:00.000Z",
    };
    const w3 = {
      id: "w-3",
      weekNumber: 1,
      dayNumber: 3,
      dayName: "Friday",
      focus: "Legs",
      logs: [],
      duration: 1800,
      completedAt: "2026-11-24T10:00:00.000Z",
    };

    try {
      render(<App />);

      await act(async () => {
        authCallbacks.listener({ uid: "user-live-app", isAnonymous: false });
      });

      subs.emitInitial(
        {
          plan: { programName: "Initial Plan", weeks: [] },
          profile: { goal: "muscle" },
        },
        [w1]
      );

      expect(contextStore.value.status).toBe("ready");
      expect(contextStore.value.isSynced).toBe(true);
      expect(contextStore.value.view).toBe("plan");
      expect(contextStore.value.plan.programName).toBe("Initial Plan");

      // Navigate away from plan to logs; live updates must NOT reset view
      act(() => {
        contextStore.value.setView("logs");
      });
      expect(contextStore.value.view).toBe("logs");

      // Live users/{uid} update from another device
      const remotePlan = { programName: "Device B Plan", weeks: [{ weekNumber: 1 }] };
      const remoteProfile = { goal: "strength" };
      subs.emitUser({ plan: remotePlan, profile: remoteProfile });

      expect(contextStore.value.plan).toEqual(remotePlan);
      expect(contextStore.value.profile).toEqual(remoteProfile);
      expect(contextStore.value.userData.plan).toEqual(remotePlan);
      expect(contextStore.value.userData.profile).toEqual(remoteProfile);
      expect(contextStore.value.workouts).toEqual([w1]);
      expect(contextStore.value.view).toBe("logs");

      // Live workouts update from another device
      subs.emitWorkouts([w1, w2]);

      expect(contextStore.value.workouts).toEqual([w1, w2]);
      expect(contextStore.value.userData).toEqual({
        profile: remoteProfile,
        plan: remotePlan,
        history: [w1, w2],
      });
      expect(contextStore.value.view).toBe("logs");

      // Mid-session listener error surfaces status: "error" & syncError (never masked as loading)
      const midErr = new Error("Listener disconnected");
      subs.emitWorkoutsError(midErr);

      expect(contextStore.value.status).toBe("error");
      expect(contextStore.value.error).toBe(midErr);
      expect(contextStore.value.syncError).toBe(midErr);
      expect(contextStore.value.isSynced).toBe(false);
      expect(contextStore.value.view).toBe("logs");
      expect(contextStore.value.plan).toEqual(remotePlan);
      expect(contextStore.value.workouts).toEqual([w1, w2]);

      // retrySync() transitions to loading and recovers cleanly on fresh snapshots
      act(() => {
        contextStore.value.retrySync();
      });

      expect(contextStore.value.status).toBe("loading");
      expect(contextStore.value.error).toBeNull();
      expect(contextStore.value.syncError).toBeNull();
      expect(contextStore.value.isSynced).toBe(false);

      const recoveredPlan = { programName: "Recovered Live Plan", weeks: [] };
      const recoveredProfile = { goal: "endurance" };
      subs.emitInitial(
        { plan: recoveredPlan, profile: recoveredProfile },
        [w1, w2, w3]
      );

      expect(contextStore.value.status).toBe("ready");
      expect(contextStore.value.isSynced).toBe(true);
      expect(contextStore.value.error).toBeNull();
      expect(contextStore.value.syncError).toBeNull();
      expect(contextStore.value.plan).toEqual(recoveredPlan);
      expect(contextStore.value.profile).toEqual(recoveredProfile);
      expect(contextStore.value.workouts).toEqual([w1, w2, w3]);
      expect(contextStore.value.userData).toEqual({
        profile: recoveredProfile,
        plan: recoveredPlan,
        history: [w1, w2, w3],
      });
      expect(contextStore.value.view).toBe("logs");
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });
});

describe("App auth context, logout hygiene, and anonymous sign-out", () => {
  let subs;

  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();
    authCallbacks.listener = null;
    resetTestStores();
    subs = createSubscriptionHarness();
    authMocks.logout.mockResolvedValue(undefined);
    authMocks.subscribeToAuthChanges.mockImplementation((cb) => {
      authCallbacks.listener = cb;
      return vi.fn();
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("exposes strictly disjoint 4-key AuthContext and 21-key DataContext without setUserData", () => {
    render(<App />);

    const authKeys = Object.keys(contextStore.auth).sort();
    const dataKeys = Object.keys(contextStore.data).sort();
    const overlap = authKeys.filter((key) => dataKeys.includes(key));

    expect(authKeys).toEqual(["setShowAuth", "setUser", "showAuth", "user"]);
    expect(dataKeys).toEqual([
      "activeWorkout",
      "addWorkout",
      "clearStorage",
      "deleteAll",
      "error",
      "handleResetSystem",
      "handleSavePlan",
      "isSynced",
      "plan",
      "profile",
      "resetProgram",
      "retrySync",
      "savePlan",
      "setActiveWorkout",
      "setView",
      "status",
      "syncError",
      "updatePlan",
      "userData",
      "view",
      "workouts",
    ]);
    expect(overlap).toEqual([]);
    expect(contextStore.auth.setUserData).toBeUndefined();
    expect(contextStore.data.setUserData).toBeUndefined();
  });

  it("clears userData, activeWorkout, all active workout localStorage keys, and sets view to welcome on null auth transition", async () => {
    localStorage.setItem("fitgen:active:v1", JSON.stringify({ weekNumber: 1 }));
    localStorage.setItem("fitgen-active", JSON.stringify({ legacy: true }));
    localStorage.setItem("fitgen-active-w2-d3", "{}");
    localStorage.setItem("theme", "dark");

    render(<App />);

    await act(async () => {
      authCallbacks.listener({ uid: "user-signed-in", isAnonymous: false });
    });

    subs.emitInitial(
      {
        plan: { programName: "PPL", weeks: [] },
        profile: { goal: "muscle" },
      },
      [{ id: "w-1" }]
    );

    expect(contextStore.value.isSynced).toBe(true);
    expect(contextStore.value.view).toBe("plan");
    const activeUserSub = subs.latestUserSub();
    const activeWorkoutsSub = subs.latestWorkoutsSub();

    act(() => {
      contextStore.value.setActiveWorkout({ weekNumber: 1, dayName: "Monday" });
    });

    await act(async () => {
      authCallbacks.listener(null);
    });

    expect(activeUserSub.unsub).toHaveBeenCalledTimes(1);
    expect(activeWorkoutsSub.unsub).toHaveBeenCalledTimes(1);
    expect(contextStore.value.user).toBeNull();
    expect(contextStore.value.profile).toBeNull();
    expect(contextStore.value.plan).toBeNull();
    expect(contextStore.value.workouts).toEqual([]);
    expect(contextStore.value.userData).toEqual({
      profile: null,
      plan: null,
      history: [],
    });
    expect(contextStore.value.activeWorkout).toBeNull();
    expect(contextStore.value.view).toBe("welcome");
    expect(localStorage.getItem("fitgen:active:v1")).toBeNull();
    expect(localStorage.getItem("fitgen-active")).toBeNull();
    expect(localStorage.getItem("fitgen-active-w2-d3")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("signs out an anonymous auth event, clears activeWorkout and active storage, stays on welcome, and skips Firestore sync", async () => {
    localStorage.setItem("fitgen:active:v1", JSON.stringify({ weekNumber: 1 }));
    localStorage.setItem("fitgen-active", JSON.stringify({ legacy: true }));
    localStorage.setItem("fitgen-active-anon", "{}");

    render(<App />);

    act(() => {
      contextStore.value.setActiveWorkout({ weekNumber: 1, dayName: "Monday" });
    });

    await act(async () => {
      authCallbacks.listener({ uid: "anon-1", isAnonymous: true });
    });

    expect(authMocks.logout).toHaveBeenCalledTimes(1);
    expect(contextStore.value.user).toBeNull();
    expect(contextStore.value.activeWorkout).toBeNull();
    expect(contextStore.value.view).toBe("welcome");
    expect(localStorage.getItem("fitgen:active:v1")).toBeNull();
    expect(localStorage.getItem("fitgen-active")).toBeNull();
    expect(localStorage.getItem("fitgen-active-anon")).toBeNull();
    expect(firestoreServiceMock.subscribeUserData).not.toHaveBeenCalled();
    expect(firestoreServiceMock.subscribeWorkouts).not.toHaveBeenCalled();
    expect(firestoreServiceMock.getUserData).not.toHaveBeenCalled();
    expect(firestoreServiceMock.getWorkouts).not.toHaveBeenCalled();
  });
});

describe("App context memoization, re-render isolation, and declarative view registry", () => {
  let subs;

  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();
    authCallbacks.listener = null;
    resetTestStores();
    subs = createSubscriptionHarness();
    authMocks.logout.mockResolvedValue(undefined);
    authMocks.subscribeToAuthChanges.mockImplementation((cb) => {
      authCallbacks.listener = cb;
      return vi.fn();
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("isolates AuthContext and DataContext provider references and prevents cross-context re-renders", async () => {
    render(<App />);

    await act(async () => {
      authCallbacks.listener({ uid: "user-iso", isAnonymous: false });
    });

    subs.emitInitial(
      {
        plan: { programName: "PPL", weeks: [] },
        profile: { goal: "strength" },
      },
      []
    );

    expect(screen.getByLabelText("Layout Chrome")).toBeTruthy();
    expect(probeStats.authRenders).toBeGreaterThan(0);
    expect(probeStats.dataRenders).toBeGreaterThan(0);

    // 1) Toggling showAuth updates AuthContext only; DataContext ref and render count stay unchanged
    const authRendersBeforeShowAuth = probeStats.authRenders;
    const dataRendersBeforeShowAuth = probeStats.dataRenders;
    const authRefBeforeShowAuth = probeStats.lastAuthValue;
    const dataRefBeforeShowAuth = probeStats.lastDataValue;

    act(() => {
      contextStore.auth.setShowAuth(true);
    });

    expect(probeStats.authRenders).toBeGreaterThan(authRendersBeforeShowAuth);
    expect(probeStats.lastAuthValue).not.toBe(authRefBeforeShowAuth);
    expect(probeStats.lastAuthValue.showAuth).toBe(true);
    expect(probeStats.dataRenders).toBe(dataRendersBeforeShowAuth);
    expect(probeStats.lastDataValue).toBe(dataRefBeforeShowAuth);

    const authRendersOpen = probeStats.authRenders;
    const authRefOpen = probeStats.lastAuthValue;
    act(() => {
      contextStore.auth.setShowAuth(false);
    });

    expect(probeStats.authRenders).toBeGreaterThan(authRendersOpen);
    expect(probeStats.lastAuthValue).not.toBe(authRefOpen);
    expect(probeStats.lastAuthValue.showAuth).toBe(false);
    expect(probeStats.dataRenders).toBe(dataRendersBeforeShowAuth);
    expect(probeStats.lastDataValue).toBe(dataRefBeforeShowAuth);

    // 2) Data/view/snapshot mutations update DataContext only; AuthContext ref and render count stay unchanged
    const authRendersBeforeData = probeStats.authRenders;
    const authRefBeforeData = probeStats.lastAuthValue;

    const dataRendersBeforeView = probeStats.dataRenders;
    const dataRefBeforeView = probeStats.lastDataValue;
    act(() => {
      contextStore.data.setView(VIEWS.LOGS);
    });
    expect(probeStats.dataRenders).toBeGreaterThan(dataRendersBeforeView);
    expect(probeStats.lastDataValue).not.toBe(dataRefBeforeView);
    expect(probeStats.authRenders).toBe(authRendersBeforeData);
    expect(probeStats.lastAuthValue).toBe(authRefBeforeData);

    const dataRendersBeforeActive = probeStats.dataRenders;
    const dataRefBeforeActive = probeStats.lastDataValue;
    act(() => {
      contextStore.data.setActiveWorkout({ weekNumber: 1, dayName: "Monday" });
    });
    expect(probeStats.dataRenders).toBeGreaterThan(dataRendersBeforeActive);
    expect(probeStats.lastDataValue).not.toBe(dataRefBeforeActive);
    expect(probeStats.authRenders).toBe(authRendersBeforeData);
    expect(probeStats.lastAuthValue).toBe(authRefBeforeData);

    const dataRendersBeforeSnap = probeStats.dataRenders;
    const dataRefBeforeSnap = probeStats.lastDataValue;
    subs.emitUser({
      plan: { programName: "Updated Remote Plan", weeks: [] },
      profile: { goal: "hypertrophy" },
    });
    expect(probeStats.dataRenders).toBeGreaterThan(dataRendersBeforeSnap);
    expect(probeStats.lastDataValue).not.toBe(dataRefBeforeSnap);
    expect(probeStats.authRenders).toBe(authRendersBeforeData);
    expect(probeStats.lastAuthValue).toBe(authRefBeforeData);
  });

  it("renders all five registry views with expected Layout chrome, wrapper class, and activeWorkout guard", async () => {
    render(<App />);

    // Welcome view: full-screen without Layout
    expect(screen.getByText("Welcome Harness")).toBeTruthy();
    expect(screen.queryByLabelText("Layout Chrome")).toBeNull();

    await act(async () => {
      authCallbacks.listener({ uid: "user-views", isAnonymous: false });
    });

    subs.emitInitial(
      {
        plan: { programName: "PPL", weeks: [] },
        profile: { goal: "strength" },
      },
      []
    );

    // Plan view: inside Layout, no .view-container wrapper
    expect(screen.getByLabelText("Layout Chrome")).toBeTruthy();
    const planEl = screen.getByText("Plan View");
    expect(planEl).toBeTruthy();
    expect(planEl.closest(".view-container")).toBeNull();

    // Logs view: inside Layout and wrapped in .view-container
    act(() => {
      contextStore.data.setView(VIEWS.LOGS);
    });
    const logsEl = screen.getByText("Logs View");
    expect(logsEl).toBeTruthy();
    expect(logsEl.closest(".view-container")).not.toBeNull();

    // Profile view with plan: ProfileScreen inside .view-container
    act(() => {
      contextStore.data.setView(VIEWS.PROFILE);
    });
    const profileEl = screen.getByText("Profile View");
    expect(profileEl).toBeTruthy();
    expect(profileEl.closest(".view-container")).not.toBeNull();

    // Profile view without plan: ProfileSetupForm inside .view-container
    subs.emitUser({ plan: null, profile: null });
    const setupEl = screen.getByText("Profile Setup View");
    expect(setupEl).toBeTruthy();
    expect(setupEl.closest(".view-container")).not.toBeNull();

    // Active view without activeWorkout: stays in Layout with no ActiveWorkout mounted
    act(() => {
      contextStore.data.setView(VIEWS.ACTIVE);
    });
    expect(screen.getByLabelText("Layout Chrome")).toBeTruthy();
    expect(screen.queryByText("Active View")).toBeNull();

    // Active view with activeWorkout: mounts ActiveWorkout inside Layout without .view-container
    act(() => {
      contextStore.data.setActiveWorkout({ weekNumber: 1, dayName: "Monday" });
    });
    const activeEl = screen.getByText("Active View");
    expect(activeEl).toBeTruthy();
    expect(activeEl.closest(".view-container")).toBeNull();
  });

  it.each(["nonexistent", "toString"])(
    "falls back to WelcomeScreen without Layout when view is invalid key %j",
    async (invalidView) => {
      render(<App />);

      await act(async () => {
        authCallbacks.listener({ uid: "user-fallback", isAnonymous: false });
      });

      subs.emitInitial(
        {
          plan: { programName: "PPL", weeks: [] },
          profile: { goal: "strength" },
        },
        []
      );
      expect(screen.getByText("Plan View")).toBeTruthy();

      expect(() => {
        act(() => {
          contextStore.data.setView(invalidView);
        });
      }).not.toThrow();

      expect(screen.getByText("Welcome Harness")).toBeTruthy();
      expect(screen.queryByLabelText("Layout Chrome")).toBeNull();
    }
  );

  it("wraps App in ToastProvider and triggers showToast/dismissToast without re-rendering AuthOnlyProbe or DataOnlyProbe", async () => {
    const ToastContext = await loadToastContext();
    expect(ToastContext).not.toBeNull();
    toastProbe.ToastContext = ToastContext;

    render(<App />);

    await act(async () => {
      authCallbacks.listener({ uid: "user-toast-iso", isAnonymous: false });
    });

    subs.emitInitial(
      {
        plan: { programName: "PPL", weeks: [] },
        profile: { goal: "strength" },
      },
      []
    );

    expect(screen.getByLabelText("Layout Chrome")).toBeTruthy();
    expect(toastProbe.actions).not.toBeNull();
    expect(Object.keys(toastProbe.actions).sort()).toEqual([
      "clearToasts",
      "dismissToast",
      "showToast",
    ]);

    const authRendersBefore = probeStats.authRenders;
    const dataRendersBefore = probeStats.dataRenders;
    const authRefBefore = probeStats.lastAuthValue;
    const dataRefBefore = probeStats.lastDataValue;

    let toastId;
    act(() => {
      toastId = toastProbe.actions.showToast({
        message: "Account successfully created! Welcome email sent.",
        variant: "success",
        duration: null,
      });
    });

    expect(typeof toastId).toBe("string");
    expect(screen.getByRole("status").textContent).toContain(
      "Account successfully created! Welcome email sent."
    );
    expect(probeStats.authRenders).toBe(authRendersBefore);
    expect(probeStats.dataRenders).toBe(dataRendersBefore);
    expect(probeStats.lastAuthValue).toBe(authRefBefore);
    expect(probeStats.lastDataValue).toBe(dataRefBefore);

    act(() => {
      toastProbe.actions.dismissToast(toastId);
    });

    expect(screen.queryByRole("status")).toBeNull();
    expect(probeStats.authRenders).toBe(authRendersBefore);
    expect(probeStats.dataRenders).toBe(dataRendersBefore);
    expect(probeStats.lastAuthValue).toBe(authRefBefore);
    expect(probeStats.lastDataValue).toBe(dataRefBefore);
  });
});
