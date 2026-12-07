// @vitest-environment jsdom
import type { User } from "firebase/auth";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  within,
  waitFor,
  act,
  cleanup,
} from "@testing-library/react";
import { AuthContext, type AuthContextValue } from "../../context/AuthContext";
import { DataContext, type DataContextValue } from "../../context/DataContext";
import type { RawWorkoutInput } from "../../services/firebase/firestoreServices";
import type {
  ActiveWorkoutSession,
  Exercise,
  SyncStatus,
  UserProfile,
  WorkoutLogEntry,
  WorkoutLogPayload,
  WorkoutPlan,
} from "../../types";

vi.mock("@capacitor/haptics", () => ({
  Haptics: { vibrate: vi.fn() },
}));

vi.mock("@capacitor-community/keep-awake", () => ({
  KeepAwake: { keepAwake: vi.fn(), allowSleep: vi.fn() },
}));

import ActiveWorkout from "./ActiveWorkout";

const ACTIVE_KEY = "fitgen:active:v1";

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const makeWorkoutDay = (overrides: Partial<ActiveWorkoutSession> = {}): ActiveWorkoutSession => ({
  weekNumber: 1,
  dayNumber: 1,
  dayName: "Monday",
  focus: "Push",
  exercises: [{ name: "Bench Press", sets: 2, reps: "8-10", rest: "90s" }],
  ...overrides,
});

const makeSavedEntry = (id: string, overrides: Partial<WorkoutLogEntry> = {}): WorkoutLogEntry => ({
  id,
  weekNumber: 1,
  dayNumber: 1,
  dayName: "Monday",
  focus: "Push",
  logs: [],
  duration: 0,
  completedAt: "2026-11-23T10:00:00.000Z",
  ...overrides,
});

interface RenderOverrides {
  user?: User | null;
  status?: SyncStatus;
  error?: Error | null;
  activeWorkout?: ActiveWorkoutSession | null;
  profile?: UserProfile | null;
  plan?: WorkoutPlan | null;
  workouts?: WorkoutLogEntry[];
  addWorkout?: DataContextValue["addWorkout"];
}

function renderActiveWorkout(overrides: RenderOverrides = {}) {
  let workoutsState = overrides.workouts ?? [];
  const addWorkoutImpl: DataContextValue["addWorkout"] =
    overrides.addWorkout ?? vi.fn(async () => makeSavedEntry("workout-default"));
  const addWorkout = vi.fn(
    async (
      payload: WorkoutLogPayload | RawWorkoutInput
    ): Promise<WorkoutLogEntry> => {
      const saved = await addWorkoutImpl(payload);
      workoutsState = [...workoutsState, saved];
      return saved;
    }
  );
  const setView = vi.fn();
  const setActiveWorkout = vi.fn();

  const authValue: AuthContextValue = {
    user: "user" in overrides ? overrides.user ?? null : ({ uid: "user-1" } as User),
    setUser: vi.fn(),
    showAuth: false,
    setShowAuth: vi.fn(),
  };
  const dataValue: DataContextValue = {
    status: overrides.status ?? "ready",
    error: overrides.error ?? null,
    activeWorkout: "activeWorkout" in overrides ? overrides.activeWorkout ?? null : makeWorkoutDay(),
    profile: overrides.profile ?? { goal: "strength", level: "intermediate", selectedDays: ["Monday"], equipment: "full gym" },
    plan: overrides.plan ?? { programName: "PPL", totalWeeks: 4, weeks: [] },
    workouts: workoutsState,
    retrySync: vi.fn(),
    savePlan: vi.fn(),
    updatePlan: vi.fn(),
    addWorkout,
    resetProgram: vi.fn(),
    deleteAll: vi.fn(),
    view: "active",
    setView,
    setActiveWorkout,
    clearStorage: vi.fn(),
    handleSavePlan: vi.fn(),
    handleResetSystem: vi.fn(),
  };

  const utils = render(
    <AuthContext.Provider value={authValue}>
      <DataContext.Provider value={dataValue}>
        <ActiveWorkout />
      </DataContext.Provider>
    </AuthContext.Provider>
  );

  return { ...utils, addWorkout, setView, setActiveWorkout, getWorkouts: () => workoutsState };
}

describe("ActiveWorkout", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("renders null without throwing when activeWorkout is null", () => {
    const { container } = renderActiveWorkout({ activeWorkout: null });
    expect(container.firstChild).toBeNull();
  });

  it("disables Finish with aria-busy and spinner while saving, then clears storage and navigates on resolve", async () => {
    const saveDeferred = createDeferred<WorkoutLogEntry>();
    const { addWorkout, setView, setActiveWorkout, getWorkouts } = renderActiveWorkout({
      addWorkout: vi.fn().mockReturnValueOnce(saveDeferred.promise),
    });

    const exitBtn = screen.getByRole("button", { name: /exit workout/i }) as HTMLButtonElement;
    expect(exitBtn.disabled).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: /^finish$/i }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /^finish$/i }));

    await waitFor(() => {
      const savingBtn = within(dialog).getByRole("button", { name: /saving/i }) as HTMLButtonElement;
      expect(savingBtn.disabled).toBe(true);
      expect(savingBtn.getAttribute("aria-busy")).toBe("true");
      expect(savingBtn.querySelector("svg")).not.toBeNull();
    });

    expect(addWorkout).toHaveBeenCalledTimes(1);
    expect(exitBtn.disabled).toBe(true);
    expect(setView).not.toHaveBeenCalled();
    expect(setActiveWorkout).not.toHaveBeenCalled();

    const savedEntry = makeSavedEntry("workout-1");
    await act(async () => {
      saveDeferred.resolve(savedEntry);
      await saveDeferred.promise;
    });

    await waitFor(() => expect(setView).toHaveBeenCalledWith("logs"));
    expect(setActiveWorkout).toHaveBeenCalledWith(null);
    expect(getWorkouts()).toEqual([savedEntry]);
    expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();
  });

  it("ignores rapid double-tap on Finish so addWorkout is called only once", async () => {
    const saveDeferred = createDeferred<WorkoutLogEntry>();
    const { addWorkout } = renderActiveWorkout({
      addWorkout: vi.fn().mockReturnValueOnce(saveDeferred.promise),
    });

    fireEvent.click(screen.getByRole("button", { name: /^finish$/i }));
    const confirmBtn = within(screen.getByRole("dialog")).getByRole("button", { name: /^finish$/i });
    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);

    expect(addWorkout).toHaveBeenCalledTimes(1);

    await act(async () => {
      saveDeferred.resolve(makeSavedEntry("workout-once"));
      await saveDeferred.promise;
    });
  });

  it("keeps workout intact and displays role=alert with Retry on failure, succeeding when retried", async () => {
    const { addWorkout, setView, setActiveWorkout, getWorkouts } = renderActiveWorkout({
      addWorkout: vi
        .fn()
        .mockRejectedValueOnce(new Error("Offline write failed"))
        .mockResolvedValueOnce(makeSavedEntry("workout-retried")),
    });

    expect(localStorage.getItem(ACTIVE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^finish$/i }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /^finish$/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Offline write failed");
    });
    expect(localStorage.getItem(ACTIVE_KEY)).not.toBeNull();
    expect(setView).not.toHaveBeenCalled();
    expect(setActiveWorkout).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: /retry/i }));
    await waitFor(() => expect(setView).toHaveBeenCalledWith("logs"));

    expect(addWorkout).toHaveBeenCalledTimes(2);
    expect(setActiveWorkout).toHaveBeenCalledWith(null);
    expect(getWorkouts()).toHaveLength(1);
    expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();
  });

  it("does not re-save paused workout on timer tick after a successful finish", async () => {
    vi.useFakeTimers();
    renderActiveWorkout({ addWorkout: vi.fn().mockResolvedValueOnce(makeSavedEntry("workout-clean")) });

    fireEvent.click(screen.getByRole("button", { name: /^finish$/i }));
    const dialog = screen.getByRole("dialog");
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: /^finish$/i }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(3000);
    });
    expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();
  });

  it("saves edited logs and elapsed time to storage and navigates to plan on Exit -> Save", () => {
    vi.useFakeTimers();
    const { setView } = renderActiveWorkout();

    fireEvent.change(screen.getByLabelText("Set 1 weight for Bench Press"), { target: { value: "185" } });
    fireEvent.change(screen.getByLabelText("Set 1 reps for Bench Press"), { target: { value: "8" } });
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    fireEvent.click(screen.getByRole("button", { name: /exit workout/i }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^save$/i }));

    const saved = JSON.parse(localStorage.getItem(ACTIVE_KEY) ?? "null");
    expect(saved).toEqual(expect.objectContaining({ weekNumber: 1, dayNumber: 1, elapsed: 5 }));
    expect(saved.logs[0].sets[0]).toEqual({ weight: "185", reps: "8", completed: false });
    expect(setView).toHaveBeenCalledWith("plan");
  });

  it("clears storage, resets activeWorkout, navigates to plan, and stops auto-save on Exit -> Discard", () => {
    vi.useFakeTimers();
    const { setView, setActiveWorkout } = renderActiveWorkout();

    expect(localStorage.getItem(ACTIVE_KEY)).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /exit workout/i }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^discard$/i }));

    expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();
    expect(setActiveWorkout).toHaveBeenCalledWith(null);
    expect(setView).toHaveBeenCalledWith("plan");

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();
  });

  it("sanitizes non-digit set edits, launches RestTimer on completion, and dismisses on Skip Rest", () => {
    vi.useFakeTimers();
    renderActiveWorkout();

    const weightInput = screen.getByLabelText("Set 1 weight for Bench Press") as HTMLInputElement;
    fireEvent.change(weightInput, { target: { value: "185lb" } });
    expect(weightInput.value).toBe("185");

    fireEvent.click(screen.getByRole("button", { name: "Complete set 1 for Bench Press" }));

    const restDialog = screen.getByRole("dialog", { name: /rest timer/i });
    expect(within(restDialog).getByText("Resting")).toBeTruthy();
    expect(within(restDialog).getByText("1:30")).toBeTruthy();

    fireEvent.click(within(restDialog).getByRole("button", { name: /skip rest/i }));
    expect(screen.queryByRole("dialog", { name: /rest timer/i })).toBeNull();
  });

  it.each([
    ["AMRAP", 3],
    ["3-4", 4],
    [0, 3],
    [-2, 3],
    [undefined, 3],
    [2, 2],
  ])("parses sets=%j and renders %i set rows when starting a fresh workout", (setsValue, expectedRows) => {
    const day = makeWorkoutDay({
      exercises: [{ name: "Push-ups", sets: setsValue as Exercise["sets"], reps: "AMRAP", rest: "60s" }],
    });

    renderActiveWorkout({ activeWorkout: day });
    expect(screen.queryAllByPlaceholderText("WEIGHT")).toHaveLength(expectedRows);
    expect(screen.queryAllByPlaceholderText("REPS")).toHaveLength(expectedRows);
  });
});
