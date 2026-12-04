// @vitest-environment jsdom
import type { ReactNode } from "react";
import type { User } from "firebase/auth";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, cleanup } from "@testing-library/react";
import { AuthContext, type AuthContextValue } from "../context/AuthContext";
import { DataContext, type DataContextValue } from "../context/DataContext";
import type { RawWorkoutInput } from "../services/firebase/firestoreServices";
import {
  INITIAL_WORKOUT_SESSION_STATE,
  initWorkoutSessionState,
} from "../features/workout/workoutSessionReducer";
import type {
  ActiveWorkoutDraft,
  ActiveWorkoutSession,
  SyncStatus,
  UserProfile,
  WorkoutLogEntry,
  WorkoutLogPayload,
  WorkoutPlan,
} from "../types";

const generateNextWeekPlanMock = vi.hoisted(() => vi.fn());
vi.mock("../utils/generateNextWeekPlan", () => ({ default: generateNextWeekPlanMock }));

import { useWorkout } from "./useWorkout";

const ACTIVE_KEY = "fitgen:active:v1";
const LEGACY_ACTIVE_KEY = "fitgen-active";
const SYNC_PENDING_ERROR = "Still syncing your data from the cloud. Please try again in a moment.";
const SYNC_FAILED_ERROR = "Cloud sync failed. Please retry sync before saving changes.";

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const makePlan = (): WorkoutPlan => ({
  programName: "Alpha Strength",
  description: "4-week linear progression",
  totalWeeks: 4,
  weeks: [{
    weekNumber: 1,
    schedule: [
      {
        dayNumber: 1,
        dayName: "Monday",
        focus: "Push",
        exercises: [
          { name: "Bench Press", sets: 3, reps: "8-10", rest: "90s", alternatives: ["Dumbbell Press", "Push-ups"] },
          { name: "Overhead Press", sets: 3, reps: "8-10", rest: "90s" },
        ],
      },
      {
        dayNumber: 2,
        dayName: "Wednesday",
        focus: "Pull",
        exercises: [{ name: "Barbell Row", sets: 3, reps: "8-10", rest: "90s", alternatives: ["Cable Row"] }],
      },
    ],
  }],
});

const makeDay = (overrides: Partial<ActiveWorkoutSession> = {}): ActiveWorkoutSession => ({
  weekNumber: 1, dayNumber: 1, dayName: "Monday", focus: "Push",
  exercises: [{ name: "Bench Press", sets: 3, reps: "10", rest: "90s" }],
  ...overrides,
});

const makeDraft = (overrides: Partial<ActiveWorkoutDraft> = {}): ActiveWorkoutDraft => ({
  weekNumber: 1, dayNumber: 1, dayName: "Monday", focus: "Push",
  workout: makeDay(),
  logs: [{ name: "Bench Press", sets: [{ weight: "135", reps: "10", completed: true }] }],
  elapsed: 120,
  ...overrides,
});

const makeLogEntry = (overrides: Partial<WorkoutLogEntry> = {}): WorkoutLogEntry => ({
  id: "doc-1", weekNumber: 1, dayNumber: 1, dayName: "Monday", focus: "Push",
  logs: [], duration: 600, completedAt: "2026-11-23T10:00:00.000Z",
  ...overrides,
});

interface RenderOverrides {
  user?: User | null;
  status?: SyncStatus;
  error?: Error | null;
  plan?: WorkoutPlan | null;
  profile?: UserProfile | null;
  workouts?: WorkoutLogEntry[];
  updatePlan?: (nextPlan: WorkoutPlan) => Promise<WorkoutPlan | void>;
  addWorkout?: DataContextValue["addWorkout"];
}

function renderUseWorkout(overrides: RenderOverrides = {}) {
  let planState = "plan" in overrides ? overrides.plan ?? null : makePlan();
  let workoutsState = overrides.workouts ?? [];
  const profileState: UserProfile | null = "profile" in overrides
    ? overrides.profile ?? null
    : { goal: "strength", level: "intermediate", selectedDays: ["Monday", "Wednesday"], equipment: "full gym" };

  const updatePlan = vi.fn(async (nextPlan: WorkoutPlan) => {
    if (overrides.updatePlan) await overrides.updatePlan(nextPlan);
    planState = nextPlan;
    return nextPlan;
  });
  const addWorkout = vi.fn(
    async (
      payload: WorkoutLogPayload | RawWorkoutInput
    ): Promise<WorkoutLogEntry> => {
      const saved = overrides.addWorkout
        ? await overrides.addWorkout(payload)
        : makeLogEntry({ id: "doc-default" });
      workoutsState = [...workoutsState, saved];
      return saved;
    }
  );
  const setView = vi.fn();
  const setActiveWorkout = vi.fn();

  const authValue: AuthContextValue = {
    user: "user" in overrides ? overrides.user ?? null : ({ uid: "user-1" } as User),
    setUser: vi.fn(), showAuth: false, setShowAuth: vi.fn(),
  };
  const dataValue: DataContextValue = {
    status: overrides.status ?? "ready", error: overrides.error ?? null,
    plan: planState, profile: profileState, workouts: workoutsState,
    retrySync: vi.fn(), savePlan: vi.fn(), updatePlan, addWorkout,
    resetProgram: vi.fn(), deleteAll: vi.fn(), view: "plan", setView,
    activeWorkout: null, setActiveWorkout, clearStorage: vi.fn(),
    handleSavePlan: vi.fn(), handleResetSystem: vi.fn(),
  };

  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthContext.Provider value={authValue}>
      <DataContext.Provider value={dataValue}>{children}</DataContext.Provider>
    </AuthContext.Provider>
  );

  return {
    ...renderHook(() => useWorkout(), { wrapper }),
    updatePlan, addWorkout, setView, setActiveWorkout,
    getPlan: () => planState,
    getWorkouts: () => workoutsState,
  };
}

describe("useWorkout", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it.each([
    { status: "loading" as const, error: null, expectedError: SYNC_PENDING_ERROR },
    { status: "error" as const, error: new Error("Firestore unavailable"), expectedError: SYNC_FAILED_ERROR },
  ])("blocks writes when cloud status is $status without side effects", async ({ status, error, expectedError }) => {
    localStorage.setItem(ACTIVE_KEY, JSON.stringify(makeDraft()));
    const { result, addWorkout, updatePlan, setActiveWorkout, setView } = renderUseWorkout({ status, error });

    await expect(result.current.handleFinishWorkout({ workout: makeDay(), logs: [], duration: 120 })).rejects.toThrow(expectedError);
    await expect(result.current.handleGenerateNextWeek("Felt great")).rejects.toThrow(expectedError);
    await expect(result.current.handleReplaceExercise(0, 0, 0, "Dumbbell Press")).rejects.toThrow(expectedError);

    expect(addWorkout).not.toHaveBeenCalled();
    expect(updatePlan).not.toHaveBeenCalled();
    expect(generateNextWeekPlanMock).not.toHaveBeenCalled();
    expect(setActiveWorkout).not.toHaveBeenCalled();
    expect(setView).not.toHaveBeenCalled();
    expect(localStorage.getItem(ACTIVE_KEY)).not.toBeNull();
  });

  describe("handleGenerateNextWeek", () => {
    it("reads canonical context, falls back to plan metadata, awaits updatePlan, and navigates to plan", async () => {
      const saveDeferred = createDeferred<void>();
      const directPlan = makePlan();
      const directProfile: UserProfile = { goal: "powerlifting", level: "advanced", selectedDays: ["Monday"], equipment: "full gym" };
      const directWorkouts = [makeLogEntry({ id: "w-1" })];
      const nextWeek = { weekNumber: 2, description: "Week 2", schedule: [] };
      generateNextWeekPlanMock.mockResolvedValueOnce({ weeks: [nextWeek] });

      const { result, updatePlan, setView, getPlan } = renderUseWorkout({
        plan: directPlan, profile: directProfile, workouts: directWorkouts,
        updatePlan: vi.fn().mockReturnValueOnce(saveDeferred.promise),
      });

      const pending = result.current.handleGenerateNextWeek("Strong week");
      await act(async () => { await Promise.resolve(); });
      expect(setView).not.toHaveBeenCalled();

      saveDeferred.resolve(undefined);
      const savedPlan = await pending;

      expect(generateNextWeekPlanMock).toHaveBeenCalledWith(directProfile, directPlan, directWorkouts, "Strong week");
      expect(updatePlan).toHaveBeenCalledWith(expect.objectContaining({
        programName: "Alpha Strength",
        description: "4-week linear progression",
        weeks: expect.arrayContaining([nextWeek]),
      }));
      expect(savedPlan.programName).toBe("Alpha Strength");
      expect(getPlan()?.weeks).toHaveLength(2);
      expect(setView).toHaveBeenCalledWith("plan");
    });

    it("rethrows updatePlan errors without switching view", async () => {
      generateNextWeekPlanMock.mockResolvedValueOnce({ weeks: [{ weekNumber: 2, schedule: [] }] });
      const { result, setView } = renderUseWorkout({
        updatePlan: vi.fn().mockRejectedValueOnce(new Error("Write rejected")),
      });

      await expect(result.current.handleGenerateNextWeek("Sore shoulder")).rejects.toThrow("Write rejected");
      expect(setView).not.toHaveBeenCalled();
    });
  });

  describe("handleReplaceExercise", () => {
    it("immutably swaps exercise, initializes missing alternatives, awaits updatePlan, and rethrows on failure", async () => {
      const initialPlan = makePlan();
      const { result, updatePlan, getPlan } = renderUseWorkout({
        plan: initialPlan,
        updatePlan: vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("Save failed")),
      });

      const updated = await result.current.handleReplaceExercise(0, 0, 1, "Arnold Press");
      expect(updatePlan).toHaveBeenCalledWith(updated);
      expect(updated.weeks[0].schedule[0].exercises[1]).toEqual(
        expect.objectContaining({ name: "Arnold Press", alternatives: ["Overhead Press"] })
      );
      expect(initialPlan.weeks[0].schedule[0].exercises[1].name).toBe("Overhead Press");
      expect(getPlan()).toBe(updated);

      await expect(result.current.handleReplaceExercise(0, 0, 0, "Dumbbell Press")).rejects.toThrow("Save failed");
    });
  });

  describe("handleFinishWorkout", () => {
    it("saves lean 7-field payload, clears active keys, and navigates to logs only after resolve", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-11-23T10:15:00.000Z"));
      localStorage.setItem(ACTIVE_KEY, JSON.stringify(makeDraft()));
      localStorage.setItem(LEGACY_ACTIVE_KEY, JSON.stringify({ old: true }));

      const addDeferred = createDeferred<WorkoutLogEntry>();
      const { result, addWorkout, updatePlan, setActiveWorkout, setView, getWorkouts } = renderUseWorkout({
        addWorkout: vi.fn().mockReturnValueOnce(addDeferred.promise),
      });

      const logs = [{ name: "Bench Press", sets: [{ weight: "135", reps: "10", completed: true }] }];
      const pending = result.current.handleFinishWorkout({ workout: makeDay(), logs, duration: 1800 });

      expect(addWorkout).toHaveBeenCalledWith({
        weekNumber: 1, dayNumber: 1, dayName: "Monday", focus: "Push",
        logs, duration: 1800, completedAt: "2026-11-23T10:15:00.000Z",
      });
      expect(updatePlan).not.toHaveBeenCalled();
      expect(setActiveWorkout).not.toHaveBeenCalled();
      expect(setView).not.toHaveBeenCalled();
      expect(localStorage.getItem(ACTIVE_KEY)).not.toBeNull();

      const savedDoc = makeLogEntry({ id: "doc-abc", logs, duration: 1800, completedAt: "2026-11-23T10:15:00.000Z" });
      addDeferred.resolve(savedDoc);

      expect(await pending).toEqual(savedDoc);
      expect(getWorkouts()).toEqual([savedDoc]);
      expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();
      expect(localStorage.getItem(LEGACY_ACTIVE_KEY)).toBeNull();
      expect(setActiveWorkout).toHaveBeenCalledWith(null);
      expect(setView).toHaveBeenCalledWith("logs");
    });

    it("guards against synchronous double-finish so addWorkout runs once", async () => {
      const addDeferred = createDeferred<WorkoutLogEntry>();
      const { result, addWorkout } = renderUseWorkout({ addWorkout: vi.fn().mockReturnValueOnce(addDeferred.promise) });
      const input = { workout: makeDay(), logs: [], duration: 900 };

      const first = result.current.handleFinishWorkout(input);
      const second = result.current.handleFinishWorkout(input);

      expect(addWorkout).toHaveBeenCalledTimes(1);
      await expect(second).resolves.toBeNull();

      addDeferred.resolve(makeLogEntry({ id: "w-1", duration: 900 }));
      await first;
    });

    it("preserves storage, state, and view on save failure and succeeds on retry", async () => {
      localStorage.setItem(ACTIVE_KEY, JSON.stringify(makeDraft()));
      const { result, setActiveWorkout, setView, getWorkouts } = renderUseWorkout({
        addWorkout: vi.fn().mockRejectedValueOnce(new Error("Network error")).mockResolvedValueOnce(makeLogEntry({ id: "w-retry" })),
      });
      const input = { workout: makeDay(), logs: [], duration: 600 };

      await expect(result.current.handleFinishWorkout(input)).rejects.toThrow("Network error");
      expect(localStorage.getItem(ACTIVE_KEY)).not.toBeNull();
      expect(getWorkouts()).toHaveLength(0);
      expect(setActiveWorkout).not.toHaveBeenCalled();
      expect(setView).not.toHaveBeenCalled();

      expect((await result.current.handleFinishWorkout(input))?.id).toBe("w-retry");
      expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();
      expect(setActiveWorkout).toHaveBeenCalledWith(null);
      expect(setView).toHaveBeenCalledWith("logs");
    });
  });

  describe("paused workout matching, resume, and discard flows", () => {
    it("starts fresh when no draft exists and resumes same-day draft with swapped names and synthesized sets", () => {
      const { result, setActiveWorkout, setView } = renderUseWorkout();
      const monday = makeDay();

      expect(result.current.handleStartWorkout(monday)).toEqual({ status: "started" });
      expect(setActiveWorkout).toHaveBeenCalledWith(monday);
      expect(setView).toHaveBeenCalledWith("active");

      localStorage.setItem(ACTIVE_KEY, JSON.stringify(makeDraft({
        logs: [{ name: "Old Bench", sets: [{ weight: "135", reps: "10", completed: true }] }],
        elapsed: 480,
      })));
      const expanded = makeDay({
        exercises: [
          { name: "Incline Bench Press", sets: 3, reps: "10", rest: "90s" },
          { name: "Push-ups", sets: "AMRAP", reps: "max", rest: "60s" },
          { name: "Plank Hold", sets: -1, reps: "60s", rest: "60s" },
          { name: "Dips", sets: "3-4", reps: "10-12", rest: "90s" },
        ],
      });

      expect(result.current.handleStartWorkout(expanded)).toEqual({ status: "resumed" });
      const resumedArg = setActiveWorkout.mock.calls[1][0] as ActiveWorkoutSession;
      expect(resumedArg.elapsed).toBe(480);
      expect(resumedArg.logs?.[0]).toEqual({ name: "Incline Bench Press", sets: [{ weight: "135", reps: "10", completed: true }] });
      expect(resumedArg.logs?.map((l) => l.sets.length)).toEqual([1, 3, 3, 4]);
    });

    it("tolerates missing saved.logs on same-day resume and returns conflict for a different day", () => {
      localStorage.setItem(ACTIVE_KEY, JSON.stringify(makeDraft({ logs: null, elapsed: 320 })));
      const { result, setActiveWorkout, setView } = renderUseWorkout();

      expect(result.current.handleStartWorkout(makeDay())).toEqual({ status: "resumed" });
      const resumedArg = setActiveWorkout.mock.calls[0][0] as ActiveWorkoutSession;
      expect(resumedArg.elapsed).toBe(320);
      expect(resumedArg.logs).toBeUndefined();

      setActiveWorkout.mockClear();
      setView.mockClear();

      const wednesday = makeDay({ dayNumber: 2, dayName: "Wednesday", focus: "Pull" });
      expect(result.current.handleStartWorkout(wednesday)).toEqual({
        status: "conflict",
        pausedWorkout: expect.objectContaining({ weekNumber: 1, dayNumber: 1, dayName: "Monday", elapsed: 320 }),
        requestedDay: wednesday,
      });
      expect(setActiveWorkout).not.toHaveBeenCalled();
      expect(setView).not.toHaveBeenCalled();
    });

    it("handles handleResumePausedWorkout (plan match, fallback, unresolvable) and handleDiscardAndStartWorkout", () => {
      const paused = makeDraft({ elapsed: 420 });
      localStorage.setItem(ACTIVE_KEY, JSON.stringify(paused));
      localStorage.setItem(LEGACY_ACTIVE_KEY, JSON.stringify({ stale: true }));

      const { result, setActiveWorkout, setView } = renderUseWorkout();
      expect(result.current.handleResumePausedWorkout(paused)).toBe(true);
      expect(setActiveWorkout).toHaveBeenCalledWith(expect.objectContaining({ weekNumber: 1, dayNumber: 1, elapsed: 420 }));
      expect(setView).toHaveBeenCalledWith("active");

      const fallbackHook = renderUseWorkout({ plan: null });
      expect(fallbackHook.result.current.handleResumePausedWorkout(paused)).toBe(true);
      expect(fallbackHook.result.current.handleResumePausedWorkout(makeDraft({ workout: null }))).toBe(false);
      expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();

      localStorage.setItem(ACTIVE_KEY, JSON.stringify(paused));
      localStorage.setItem(LEGACY_ACTIVE_KEY, JSON.stringify({ stale: true }));
      const wednesday = makeDay({ dayNumber: 2, dayName: "Wednesday" });
      result.current.handleDiscardAndStartWorkout(wednesday);
      expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();
      expect(localStorage.getItem(LEGACY_ACTIVE_KEY)).toBeNull();
      expect(setActiveWorkout).toHaveBeenCalledWith(wednesday);
    });
  });

  describe("reducer-backed draft persistence coordinators", () => {
    it("handleSaveWorkoutDraft persists active session with elapsed override and ignores idle sessions", () => {
      localStorage.setItem(LEGACY_ACTIVE_KEY, JSON.stringify({ legacy: true }));
      const { result } = renderUseWorkout();

      expect(result.current.handleSaveWorkoutDraft(INITIAL_WORKOUT_SESSION_STATE)).toBeNull();
      expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();

      const saved = result.current.handleSaveWorkoutDraft(initWorkoutSessionState(makeDay()), 95);
      expect(saved).toEqual(expect.objectContaining({ weekNumber: 1, dayNumber: 1, dayName: "Monday", elapsed: 95 }));
      expect(JSON.parse(localStorage.getItem(ACTIVE_KEY) ?? "null")).toEqual(saved);
      expect(localStorage.getItem(LEGACY_ACTIVE_KEY)).toBeNull();
    });

    it("handlePauseWorkout persists draft and navigates to plan view", () => {
      const { result, setView } = renderUseWorkout();
      const paused = result.current.handlePauseWorkout(initWorkoutSessionState(makeDay()), 210);

      expect(paused?.elapsed).toBe(210);
      expect(JSON.parse(localStorage.getItem(ACTIVE_KEY) ?? "null")).toEqual(paused);
      expect(setView).toHaveBeenCalledWith("plan");
    });

    it("handleDiscardActiveWorkout clears active keys, clears activeWorkout, and returns to plan view", () => {
      localStorage.setItem(ACTIVE_KEY, JSON.stringify(makeDraft()));
      localStorage.setItem(LEGACY_ACTIVE_KEY, JSON.stringify({ stale: true }));
      const { result, setActiveWorkout, setView } = renderUseWorkout();

      result.current.handleDiscardActiveWorkout();

      expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();
      expect(localStorage.getItem(LEGACY_ACTIVE_KEY)).toBeNull();
      expect(setActiveWorkout).toHaveBeenCalledWith(null);
      expect(setView).toHaveBeenCalledWith("plan");
    });
  });
});
