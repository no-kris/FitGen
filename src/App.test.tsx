// @vitest-environment jsdom
import { memo, useContext, useEffect, type ReactNode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
  cleanup,
} from "@testing-library/react";
import type { User } from "firebase/auth";
import type { FirestoreError } from "firebase/firestore";
import { useAuthContext, type AuthContextValue } from "./context/AuthContext";
import { useDataContext, type DataContextValue } from "./context/DataContext";
import { ToastContext, type ToastContextValue } from "./context/ToastContext";
import type {
  FirestoreErrorCallback,
  UserDataCallback,
  UserDocument,
  WorkoutsCallback,
} from "./services/firebase/firestoreServices";
import type {
  ActiveWorkoutSession,
  AppView,
  PlanWeek,
  UserProfile,
  WorkoutLogEntry,
  WorkoutPlan,
} from "./types";
import { VIEWS } from "./views";

const authMocks = vi.hoisted(() => ({
  subscribeToAuthChanges: vi.fn(),
  logout: vi.fn(),
}));

const authCallbacks = vi.hoisted<{ listener: ((user: User | null) => void) | null }>(() => ({
  listener: null,
}));

const firestoreServiceMock = vi.hoisted(() => ({
  getUserData: vi.fn(),
  getWorkouts: vi.fn(),
  saveUserData: vi.fn(),
  addWorkout: vi.fn(),
  clearUserData: vi.fn(),
  resetUserProgram: vi.fn(),
  deleteUserData: vi.fn(),
  subscribeUserData: vi.fn(),
  subscribeWorkouts: vi.fn(),
}));

const contextStore = vi.hoisted<{
  auth: AuthContextValue | null;
  data: DataContextValue | null;
}>(() => ({ auth: null, data: null }));

const probeStats = vi.hoisted<{
  authRenders: number;
  dataRenders: number;
  lastAuthValue: AuthContextValue | null;
  lastDataValue: DataContextValue | null;
  toastActions: ToastContextValue | null;
}>(() => ({
  authRenders: 0,
  dataRenders: 0,
  lastAuthValue: null,
  lastDataValue: null,
  toastActions: null,
}));

function resetTestStores() {
  contextStore.auth = null;
  contextStore.data = null;
  probeStats.authRenders = 0;
  probeStats.dataRenders = 0;
  probeStats.lastAuthValue = null;
  probeStats.lastDataValue = null;
  probeStats.toastActions = null;
}

function getAuth(): AuthContextValue {
  expect(contextStore.auth).not.toBeNull();
  return contextStore.auth as AuthContextValue;
}

function getData(): DataContextValue {
  expect(contextStore.data).not.toBeNull();
  return contextStore.data as DataContextValue;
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

const ToastCaptureProbe = memo(function ToastCaptureProbe() {
  const toast = useContext(ToastContext);
  useEffect(() => {
    probeStats.toastActions = toast;
  });
  return null;
});

function ContextCapture({
  label,
  children = null,
}: {
  label: string;
  children?: ReactNode;
}) {
  const auth = useAuthContext();
  const data = useDataContext();
  useEffect(() => {
    contextStore.auth = auth;
    contextStore.data = data;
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
  default: function MockLayout({ children }: { children: ReactNode }) {
    return (
      <section aria-label="Layout Chrome">
        <AuthOnlyProbe />
        <DataOnlyProbe />
        <ToastCaptureProbe />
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

vi.mock("./features/profile/ProfileScreen", () => ({
  default: function MockProfileScreen() {
    return <ContextCapture label="Profile View" />;
  },
}));

vi.mock("./features/logs/LogsScreen", () => ({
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
  default: function MockAuthModal({ onClose }: { onClose: () => void }) {
    return (
      <div>
        <span>Auth Modal</span>
        <button type="button" onClick={onClose}>
          Close Auth
        </button>
      </div>
    );
  },
}));

import App from "./App";

function createDeferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeUser(uid: string, isAnonymous = false): User {
  return { uid, isAnonymous } as User;
}

function makePlan(programName = "PPL", weeks: PlanWeek[] = []): WorkoutPlan {
  return { programName, totalWeeks: weeks.length || 4, weeks };
}

function makeProfile(goal = "strength"): UserProfile {
  return {
    goal,
    level: "intermediate",
    selectedDays: ["Monday", "Wednesday"],
    equipment: "full gym",
  };
}

function makeWorkout(
  id: string,
  dayNumber: number,
  dayName: string,
  focus: string
): WorkoutLogEntry {
  return {
    id,
    weekNumber: 1,
    dayNumber,
    dayName,
    focus,
    logs: [],
    duration: 1800,
    completedAt: "2026-11-20T10:00:00.000Z",
  };
}

function makeActiveWorkout(
  dayName = "Monday",
  weekNumber = 1
): ActiveWorkoutSession {
  return { weekNumber, dayNumber: 1, dayName, focus: "Push", exercises: [] };
}

function createSubscriptionHarness() {
  const userSubs: Array<{
    onData: UserDataCallback;
    onError?: FirestoreErrorCallback;
    unsub: ReturnType<typeof vi.fn>;
  }> = [];
  const workoutSubs: Array<{
    onData: WorkoutsCallback;
    onError?: FirestoreErrorCallback;
    unsub: ReturnType<typeof vi.fn>;
  }> = [];

  firestoreServiceMock.subscribeUserData.mockImplementation(
    (_uid: string, onData: UserDataCallback, onError?: FirestoreErrorCallback) => {
      const sub = { onData, onError, unsub: vi.fn() };
      userSubs.push(sub);
      return sub.unsub;
    }
  );
  firestoreServiceMock.subscribeWorkouts.mockImplementation(
    (_uid: string, onData: WorkoutsCallback, onError?: FirestoreErrorCallback) => {
      const sub = { onData, onError, unsub: vi.fn() };
      workoutSubs.push(sub);
      return sub.unsub;
    }
  );

  return {
    latestUserSub: () => userSubs[userSubs.length - 1],
    latestWorkoutsSub: () => workoutSubs[workoutSubs.length - 1],
    emitUser: (data: UserDocument | null) =>
      act(() => userSubs[userSubs.length - 1].onData(data)),
    emitUserError: (err: Error) =>
      act(() => userSubs[userSubs.length - 1].onError?.(err as FirestoreError)),
    emitWorkouts: (workouts: WorkoutLogEntry[]) =>
      act(() => workoutSubs[workoutSubs.length - 1].onData(workouts)),
    emitWorkoutsError: (err: Error) =>
      act(() => workoutSubs[workoutSubs.length - 1].onError?.(err as FirestoreError)),
    emitInitial: (userData: UserDocument | null, workouts: WorkoutLogEntry[] = []) => {
      act(() => userSubs[userSubs.length - 1].onData(userData));
      act(() => workoutSubs[workoutSubs.length - 1].onData(workouts));
    },
  };
}

async function signInAndSync(
  subs: ReturnType<typeof createSubscriptionHarness>,
  uid: string,
  userData: UserDocument | null = { plan: makePlan(), profile: makeProfile() },
  workouts: WorkoutLogEntry[] = []
) {
  await act(async () => {
    authCallbacks.listener?.(makeUser(uid));
  });
  subs.emitInitial(userData, workouts);
}

describe("App", () => {
  let subs: ReturnType<typeof createSubscriptionHarness>;

  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();
    authCallbacks.listener = null;
    resetTestStores();
    subs = createSubscriptionHarness();
    authMocks.logout.mockResolvedValue(undefined);
    authMocks.subscribeToAuthChanges.mockImplementation(
      (cb: (user: User | null) => void) => {
        authCallbacks.listener = cb;
        return vi.fn();
      }
    );
  });

  afterEach(() => {
    cleanup();
  });

  it("exposes strictly disjoint 4-key AuthContext and 18-key DataContext without legacy aliases", () => {
    render(<App />);
    const auth = getAuth();
    const data = getData();
    const authKeys = Object.keys(auth).sort();
    const dataKeys = Object.keys(data).sort();

    expect(authKeys).toEqual(["setShowAuth", "setUser", "showAuth", "user"]);
    expect(dataKeys).toEqual([
      "activeWorkout", "addWorkout", "clearStorage", "deleteAll", "error",
      "handleResetSystem", "handleSavePlan", "plan", "profile", "resetProgram",
      "retrySync", "savePlan", "setActiveWorkout", "setView", "status",
      "updatePlan", "view", "workouts",
    ]);
    expect(authKeys.filter((k) => dataKeys.includes(k))).toEqual([]);
    expect("setUserData" in auth).toBe(false);
    for (const legacyKey of ["setUserData", "userData", "isSynced", "syncError"]) {
      expect(legacyKey in data).toBe(false);
    }
  });

  it.each([
    {
      label: "loading (sync pending)",
      triggerError: false,
      saveMsg: "Still syncing your data from the cloud. Please try again in a moment.",
      resetMsg: "Still syncing your data from the cloud. Please try again in a moment.",
    },
    {
      label: "error (sync failed)",
      triggerError: true,
      saveMsg: "Cloud sync failed. Please retry sync before saving your plan.",
      resetMsg: "Cloud sync failed. Please retry sync before resetting your program.",
    },
  ])("blocks handleSavePlan and handleResetSystem when status is $label", async ({ triggerError, saveMsg, resetMsg }) => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      render(<App />);
      await act(async () => {
        authCallbacks.listener?.(makeUser("u-guard"));
      });
      if (triggerError) {
        subs.emitUserError(new Error("Firestore offline"));
        expect(getData().status).toBe("error");
      } else {
        expect(getData().status).toBe("loading");
      }

      await expect(
        getData().handleSavePlan(makePlan("Blocked"), makeProfile())
      ).rejects.toThrow(saveMsg);
      await expect(getData().handleResetSystem()).rejects.toThrow(resetMsg);

      expect(firestoreServiceMock.saveUserData).not.toHaveBeenCalled();
      expect(firestoreServiceMock.resetUserProgram).not.toHaveBeenCalled();
    } finally {
      errSpy.mockRestore();
    }
  });

  it("pins Profile Setup View during optimistic handleSavePlan, rolls back on reject, and switches to Plan View on retry", async () => {
    render(<App />);
    await signInAndSync(subs, "u-save", null, []);
    expect(getData().view).toBe(VIEWS.PROFILE);
    expect(screen.getByText("Profile Setup View")).toBeTruthy();

    const draftPlan = makePlan("Optimistic Draft");
    const draftProfile = makeProfile("Build Muscle");
    const failDef = createDeferred<void>();
    firestoreServiceMock.saveUserData.mockReturnValueOnce(failDef.promise);

    let pendingFail!: Promise<void>;
    act(() => {
      pendingFail = getData().handleSavePlan(draftPlan, draftProfile);
    });
    const caught = pendingFail.then(
      () => {
        throw new Error("Expected handleSavePlan to reject");
      },
      (e: Error) => e
    );

    expect(getData().plan).toEqual(draftPlan);
    expect(screen.getByText("Profile Setup View")).toBeTruthy();
    expect(screen.queryByText("Profile View")).toBeNull();

    await act(async () => {
      failDef.reject(new Error("Cloud save failed"));
      await caught;
    });
    expect((await caught).message).toBe("Cloud save failed");
    expect(getData().plan).toBeNull();
    expect(getData().profile).toBeNull();

    const okDef = createDeferred<void>();
    firestoreServiceMock.saveUserData.mockReturnValueOnce(okDef.promise);
    let pendingOk!: Promise<void>;
    act(() => {
      pendingOk = getData().handleSavePlan(draftPlan, draftProfile);
    });
    expect(screen.getByText("Profile Setup View")).toBeTruthy();

    await act(async () => {
      okDef.resolve();
      await pendingOk;
    });
    await waitFor(() => expect(getData().view).toBe(VIEWS.PLAN));
    expect(screen.getByText("Plan View")).toBeTruthy();
    expect(getData().plan).toEqual(draftPlan);
  });

  it("pins Profile View during handleResetSystem, rolls back on failure, and clears active keys while preserving history on retry", async () => {
    const existingPlan = makePlan("PPL");
    const existingProfile = makeProfile("Build Muscle");
    const history = [makeWorkout("w-1", 1, "Monday", "Push")];
    localStorage.setItem("fitgen:active:v1", "{}");
    localStorage.setItem("fitgen-active", "{}");
    localStorage.setItem("fitgen-active-w1-d1", "{}");
    localStorage.setItem("theme", "dark");

    render(<App />);
    await signInAndSync(subs, "u-reset", { plan: existingPlan, profile: existingProfile }, history);

    const active = makeActiveWorkout();
    act(() => {
      getData().setActiveWorkout(active);
      getData().setView(VIEWS.PROFILE);
    });
    expect(screen.getByText("Profile View")).toBeTruthy();

    const failDef = createDeferred<void>();
    firestoreServiceMock.resetUserProgram.mockReturnValueOnce(failDef.promise);
    let pendingFail!: Promise<void>;
    act(() => {
      pendingFail = getData().handleResetSystem();
    });
    const caught = pendingFail.then(
      () => {
        throw new Error("Expected handleResetSystem to reject");
      },
      (e: Error) => e
    );

    expect(getData().plan).toBeNull();
    expect(getData().workouts).toEqual(history);
    expect(screen.getByText("Profile View")).toBeTruthy();

    await act(async () => {
      failDef.reject(new Error("Reset rejected"));
      await caught;
    });
    expect((await caught).message).toBe("Reset rejected");
    expect(getData().plan).toEqual(existingPlan);
    expect(getData().activeWorkout).toEqual(active);
    expect(localStorage.getItem("fitgen:active:v1")).not.toBeNull();

    const okDef = createDeferred<void>();
    firestoreServiceMock.resetUserProgram.mockReturnValueOnce(okDef.promise);
    let pendingOk!: Promise<void>;
    act(() => {
      pendingOk = getData().handleResetSystem();
    });
    await act(async () => {
      okDef.resolve();
      await pendingOk;
    });

    expect(firestoreServiceMock.resetUserProgram).toHaveBeenCalledWith("u-reset");
    expect(getData().plan).toBeNull();
    expect(getData().profile).toBeNull();
    expect(getData().workouts).toEqual(history);
    expect(getData().activeWorkout).toBeNull();
    expect(localStorage.getItem("fitgen:active:v1")).toBeNull();
    expect(localStorage.getItem("fitgen-active")).toBeNull();
    expect(localStorage.getItem("fitgen-active-w1-d1")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("dark");
    expect(screen.getByText("Profile Setup View")).toBeTruthy();
  });

  it("clears unified data state, activeWorkout, and active storage keys via clearStorage while keeping theme", async () => {
    localStorage.setItem("fitgen:active:v1", "{}");
    localStorage.setItem("fitgen-active", "{}");
    localStorage.setItem("fitgen:active:v0", "{}");
    localStorage.setItem("theme", "dark");

    render(<App />);
    await act(async () => {
      await getData().savePlan(makePlan(), makeProfile());
      await getData().addWorkout(makeWorkout("w-loc", 1, "Monday", "Push"));
      getData().setActiveWorkout(makeActiveWorkout());
    });
    act(() => getData().clearStorage());

    expect(getData().profile).toBeNull();
    expect(getData().plan).toBeNull();
    expect(getData().workouts).toEqual([]);
    expect(getData().activeWorkout).toBeNull();
    expect(localStorage.getItem("fitgen:active:v1")).toBeNull();
    expect(localStorage.getItem("fitgen-active")).toBeNull();
    expect(localStorage.getItem("fitgen:active:v0")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("propagates live multi-device snapshots without resetting view, recovers via retrySync, and supports deleteAll", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const w1 = makeWorkout("w-1", 1, "Monday", "Push");
    const w2 = makeWorkout("w-2", 2, "Wednesday", "Pull");
    try {
      render(<App />);
      await signInAndSync(subs, "u-live", { plan: makePlan("Initial"), profile: makeProfile() }, [w1]);

      act(() => getData().setView(VIEWS.LOGS));
      const remotePlan = makePlan("Device B", [{ weekNumber: 1, schedule: [] }]);
      subs.emitUser({ plan: remotePlan, profile: makeProfile("endurance") });
      subs.emitWorkouts([w1, w2]);
      expect(getData().plan).toEqual(remotePlan);
      expect(getData().workouts).toEqual([w1, w2]);
      expect(getData().view).toBe(VIEWS.LOGS);

      const midErr = new Error("Listener disconnected");
      subs.emitWorkoutsError(midErr);
      expect(getData().status).toBe("error");
      expect(getData().error).toBe(midErr);

      act(() => getData().retrySync());
      expect(getData().status).toBe("loading");
      subs.emitInitial({ plan: makePlan("Recovered"), profile: makeProfile() }, [w1, w2]);
      expect(getData().status).toBe("ready");
      expect(getData().view).toBe(VIEWS.LOGS);

      firestoreServiceMock.deleteUserData.mockResolvedValueOnce({ deletedWorkoutsCount: 2 });
      let deleteResult: { deletedWorkoutsCount: number } | undefined;
      await act(async () => {
        deleteResult = await getData().deleteAll();
      });
      expect(deleteResult).toEqual({ deletedWorkoutsCount: 2 });
      expect(getData().plan).toBeNull();
      expect(getData().workouts).toEqual([]);
    } finally {
      errSpy.mockRestore();
    }
  });

  it("cleans up listeners and storage on logout and signs out anonymous users without Firestore sync", async () => {
    localStorage.setItem("fitgen:active:v1", "{}");
    localStorage.setItem("fitgen-active", "{}");
    localStorage.setItem("theme", "dark");

    render(<App />);
    await signInAndSync(subs, "u-out", { plan: makePlan(), profile: makeProfile() }, []);
    const userSub = subs.latestUserSub();
    const workoutsSub = subs.latestWorkoutsSub();
    act(() => getData().setActiveWorkout(makeActiveWorkout()));

    await act(async () => authCallbacks.listener?.(null));
    expect(userSub.unsub).toHaveBeenCalledTimes(1);
    expect(workoutsSub.unsub).toHaveBeenCalledTimes(1);
    expect(getAuth().user).toBeNull();
    expect(getData().view).toBe(VIEWS.WELCOME);
    expect(localStorage.getItem("fitgen:active:v1")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("dark");

    vi.clearAllMocks();
    localStorage.setItem("fitgen:active:v1", "{}");
    await act(async () => authCallbacks.listener?.(makeUser("anon-1", true)));
    expect(authMocks.logout).toHaveBeenCalledTimes(1);
    expect(getAuth().user).toBeNull();
    expect(getData().view).toBe(VIEWS.WELCOME);
    expect(localStorage.getItem("fitgen:active:v1")).toBeNull();
    expect(firestoreServiceMock.subscribeUserData).not.toHaveBeenCalled();
  });

  it("isolates AuthContext, DataContext, and ToastProvider renders across independent updates", async () => {
    render(<App />);
    await signInAndSync(subs, "u-iso");

    const dataBeforeAuth = probeStats.dataRenders;
    const dataRefBeforeAuth = probeStats.lastDataValue;
    act(() => getAuth().setShowAuth(true));
    expect(probeStats.lastAuthValue?.showAuth).toBe(true);
    expect(probeStats.dataRenders).toBe(dataBeforeAuth);
    expect(probeStats.lastDataValue).toBe(dataRefBeforeAuth);

    const authBeforeData = probeStats.authRenders;
    const authRefBeforeData = probeStats.lastAuthValue;
    act(() => getData().setView(VIEWS.LOGS));
    expect(probeStats.authRenders).toBe(authBeforeData);
    expect(probeStats.lastAuthValue).toBe(authRefBeforeData);

    const dataBeforeToast = probeStats.dataRenders;
    let toastId: string | null = null;
    act(() => {
      toastId =
        probeStats.toastActions?.showToast({
          message: "Account created!",
          variant: "success",
          duration: null,
        }) ?? null;
    });
    expect(screen.getByRole("status").textContent).toContain("Account created!");
    expect(probeStats.authRenders).toBe(authBeforeData);
    expect(probeStats.dataRenders).toBe(dataBeforeToast);

    act(() => probeStats.toastActions?.dismissToast(toastId as string));
    expect(screen.queryByRole("status")).toBeNull();
    expect(probeStats.authRenders).toBe(authBeforeData);
    expect(probeStats.dataRenders).toBe(dataBeforeToast);
  });

  it("renders all five registry views with expected Layout/wrapper chrome and falls back on invalid views", async () => {
    render(<App />);
    expect(screen.getByText("Welcome Harness")).toBeTruthy();
    expect(screen.queryByLabelText("Layout Chrome")).toBeNull();

    await signInAndSync(subs, "u-views");
    expect(screen.getByText("Plan View").closest(".view-container")).toBeNull();

    act(() => getData().setView(VIEWS.LOGS));
    expect(screen.getByText("Logs View").closest(".view-container")).not.toBeNull();

    act(() => getData().setView(VIEWS.PROFILE));
    expect(screen.getByText("Profile View").closest(".view-container")).not.toBeNull();

    subs.emitUser({ plan: null, profile: null });
    expect(screen.getByText("Profile Setup View").closest(".view-container")).not.toBeNull();

    act(() => getData().setView(VIEWS.ACTIVE));
    expect(screen.queryByText("Active View")).toBeNull();
    act(() => getData().setActiveWorkout(makeActiveWorkout()));
    expect(screen.getByText("Active View").closest(".view-container")).toBeNull();

    for (const invalidView of ["nonexistent", "toString"]) {
      act(() => getData().setView(invalidView as unknown as AppView));
      expect(screen.getByText("Welcome Harness")).toBeTruthy();
      expect(screen.queryByLabelText("Layout Chrome")).toBeNull();
    }
  });

  it("opens the Auth modal and closes it via Escape and AuthModal onClose", () => {
    render(<App />);
    expect(screen.queryByRole("dialog", { name: "LOGIN OR SIGNUP" })).toBeNull();

    act(() => getAuth().setShowAuth(true));
    expect(screen.getByRole("dialog", { name: "LOGIN OR SIGNUP" })).toBeTruthy();
    expect(screen.getByText("Auth Modal")).toBeTruthy();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "LOGIN OR SIGNUP" })).toBeNull();
    expect(getAuth().showAuth).toBe(false);

    act(() => getAuth().setShowAuth(true));
    fireEvent.click(screen.getByRole("button", { name: "Close Auth" }));
    expect(screen.queryByRole("dialog", { name: "LOGIN OR SIGNUP" })).toBeNull();
  });
});
