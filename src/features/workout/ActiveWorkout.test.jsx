// @vitest-environment jsdom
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
import { AuthContext } from "../../context/AuthContext";
import { DataContext } from "../../context/DataContext";

vi.mock("@capacitor/haptics", () => ({
  Haptics: { vibrate: vi.fn() },
}));

vi.mock("@capacitor-community/keep-awake", () => ({
  KeepAwake: {
    keepAwake: vi.fn(),
    allowSleep: vi.fn(),
  },
}));

import ActiveWorkout from "./ActiveWorkout";

const ACTIVE_KEY = "fitgen:active:v1";

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeWorkoutDay() {
  return {
    weekNumber: 1,
    dayNumber: 1,
    dayName: "Monday",
    focus: "Push",
    exercises: [
      {
        name: "Bench Press",
        sets: 2,
        reps: "8-10",
        rest: "90s",
      },
    ],
  };
}

function renderActiveWorkout(overrides = {}) {
  let workoutsState = overrides.workouts ?? [];
  const profileState = overrides.profile ?? { goal: "strength" };
  const planState = overrides.plan ?? {
    programName: "PPL",
    totalWeeks: 4,
    weeks: [],
  };
  const addWorkoutImpl = overrides.addWorkout ?? vi.fn();
  const addWorkout = vi.fn(async (payload) => {
    const savedEntry = await addWorkoutImpl(payload);
    workoutsState = [...workoutsState, savedEntry];
    return savedEntry;
  });
  const setView = vi.fn();
  const setActiveWorkout = vi.fn();

  const authContextValue = {
    user: "user" in overrides ? overrides.user : { uid: "user-1" },
  };
  const dataContextValue = {
    status: "status" in overrides ? overrides.status : "ready",
    error: "error" in overrides ? overrides.error : null,
    activeWorkout: overrides.activeWorkout ?? makeWorkoutDay(),
    profile: profileState,
    plan: planState,
    workouts: workoutsState,
    addWorkout,
    setView,
    setActiveWorkout,
  };

  const utils = render(
    <AuthContext.Provider value={authContextValue}>
      <DataContext.Provider value={dataContextValue}>
        <ActiveWorkout />
      </DataContext.Provider>
    </AuthContext.Provider>
  );

  return {
    ...utils,
    addWorkout,
    setView,
    setActiveWorkout,
    getWorkouts: () => workoutsState,
  };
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

  it("disables Finish with aria-busy and spinner while saving, then clears storage and navigates on resolve", async () => {
    const saveDeferred = createDeferred();
    const addWorkoutImpl = vi.fn().mockReturnValueOnce(saveDeferred.promise);

    const { addWorkout, setView, setActiveWorkout, getWorkouts } =
      renderActiveWorkout({ addWorkout: addWorkoutImpl });

    const exitBtn = screen.getByRole("button", { name: /exit workout/i });
    expect(exitBtn.disabled).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: /^finish$/i }));

    const dialog = screen.getByRole("dialog");
    const confirmFinishBtn = within(dialog).getByRole("button", {
      name: /^finish$/i,
    });

    fireEvent.click(confirmFinishBtn);

    await waitFor(() => {
      const savingBtn = within(dialog).getByRole("button", {
        name: /saving/i,
      });
      expect(savingBtn.disabled).toBe(true);
      expect(savingBtn.getAttribute("aria-busy")).toBe("true");
      expect(savingBtn.querySelector("svg")).not.toBeNull();
    });

    expect(addWorkout).toHaveBeenCalledTimes(1);
    expect(exitBtn.disabled).toBe(true);
    expect(setView).not.toHaveBeenCalled();
    expect(setActiveWorkout).not.toHaveBeenCalled();

    const savedEntry = {
      id: "workout-1",
      weekNumber: 1,
      dayNumber: 1,
      dayName: "Monday",
      focus: "Push",
      logs: [],
      duration: 0,
      completedAt: "2026-11-23T10:00:00.000Z",
    };

    await act(async () => {
      saveDeferred.resolve(savedEntry);
      await saveDeferred.promise;
    });

    await waitFor(() => {
      expect(setView).toHaveBeenCalledWith("logs");
    });

    expect(setActiveWorkout).toHaveBeenCalledWith(null);
    expect(getWorkouts()).toEqual([savedEntry]);
    expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();
  });

  it("ignores rapid double-tap on Finish so addWorkout is called only once", async () => {
    const saveDeferred = createDeferred();
    const addWorkoutImpl = vi.fn().mockReturnValueOnce(saveDeferred.promise);

    const { addWorkout } = renderActiveWorkout({ addWorkout: addWorkoutImpl });

    fireEvent.click(screen.getByRole("button", { name: /^finish$/i }));
    const dialog = screen.getByRole("dialog");
    const confirmFinishBtn = within(dialog).getByRole("button", {
      name: /^finish$/i,
    });

    // Two synchronous clicks before React re-renders
    fireEvent.click(confirmFinishBtn);
    fireEvent.click(confirmFinishBtn);

    expect(addWorkout).toHaveBeenCalledTimes(1);

    await act(async () => {
      saveDeferred.resolve({
        id: "workout-once",
        weekNumber: 1,
        dayNumber: 1,
        dayName: "Monday",
        focus: "Push",
        logs: [],
        duration: 0,
        completedAt: "2026-11-23T10:00:00.000Z",
      });
      await saveDeferred.promise;
    });
  });

  it("keeps workout intact and displays role=alert with Retry on failure, succeeding when retried", async () => {
    const addWorkoutImpl = vi
      .fn()
      .mockRejectedValueOnce(new Error("Offline write failed"))
      .mockResolvedValueOnce({
        id: "workout-retried",
        weekNumber: 1,
        dayNumber: 1,
        dayName: "Monday",
        focus: "Push",
        logs: [],
        duration: 0,
        completedAt: "2026-11-23T10:05:00.000Z",
      });

    const { addWorkout, setView, setActiveWorkout, getWorkouts } =
      renderActiveWorkout({ addWorkout: addWorkoutImpl });

    expect(localStorage.getItem(ACTIVE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^finish$/i }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /^finish$/i }));

    await waitFor(() => {
      const alert = screen.getByRole("alert");
      expect(alert.textContent).toContain("Offline write failed");
    });

    expect(localStorage.getItem(ACTIVE_KEY)).not.toBeNull();
    expect(setView).not.toHaveBeenCalled();
    expect(setActiveWorkout).not.toHaveBeenCalled();

    const retryBtn = within(dialog).getByRole("button", { name: /retry/i });
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(setView).toHaveBeenCalledWith("logs");
    });

    expect(addWorkout).toHaveBeenCalledTimes(2);
    expect(setActiveWorkout).toHaveBeenCalledWith(null);
    expect(getWorkouts()).toHaveLength(1);
    expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();
  });

  it("does not re-save paused workout on timer tick after a successful finish", async () => {
    vi.useFakeTimers();
    const addWorkoutImpl = vi.fn().mockResolvedValueOnce({
      id: "workout-clean",
      weekNumber: 1,
      dayNumber: 1,
      dayName: "Monday",
      focus: "Push",
      logs: [],
      duration: 0,
      completedAt: "2026-11-23T10:10:00.000Z",
    });

    renderActiveWorkout({ addWorkout: addWorkoutImpl });

    fireEvent.click(screen.getByRole("button", { name: /^finish$/i }));
    const dialog = screen.getByRole("dialog");
    await act(async () => {
      fireEvent.click(
        within(dialog).getByRole("button", { name: /^finish$/i })
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();

    await act(async () => {
      vi.advanceTimersByTime(3000);
    });

    expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();
  });

  describe("initial set row count parsing", () => {
    it.each([
      ["AMRAP", 3],
      ["3-4", 4],
      [0, 3],
      [-2, 3],
      [undefined, 3],
      [2, 2],
    ])(
      "parses sets=%j and renders %i set rows when starting a fresh workout",
      (setsValue, expectedRows) => {
        const day = {
          ...makeWorkoutDay(),
          exercises: [
            {
              name: "Push-ups",
              sets: setsValue,
              reps: "AMRAP",
              rest: "60s",
            },
          ],
        };

        renderActiveWorkout({ activeWorkout: day });

        expect(screen.queryAllByPlaceholderText("WEIGHT")).toHaveLength(
          expectedRows
        );
        expect(screen.queryAllByPlaceholderText("REPS")).toHaveLength(
          expectedRows
        );
      }
    );
  });
});
