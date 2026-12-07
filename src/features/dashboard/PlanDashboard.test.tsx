// @vitest-environment jsdom
import { useState } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within, act, cleanup } from "@testing-library/react";
import type { User } from "firebase/auth";
import { AuthContext, type AuthContextValue } from "../../context/AuthContext";
import { DataContext, type DataContextValue } from "../../context/DataContext";
import type { SyncStatus, UserProfile, WorkoutLogEntry, WorkoutPlan } from "../../types";
import generateNextWeekPlan from "../../utils/generateNextWeekPlan";
import PlanDashboard from "./PlanDashboard";

vi.mock("../../utils/generateNextWeekPlan", () => ({ default: vi.fn() }));

const ACTIVE_KEY = "fitgen:active:v1";
const TEST_USER = { uid: "user-1" } as User;
const DEFAULT_PROFILE: UserProfile = {
  goal: "muscle",
  level: "intermediate",
  equipment: "full gym",
  selectedDays: ["Monday", "Wednesday"],
};

function makePlan(weekCount = 1, totalWeeks = 4): WorkoutPlan {
  return {
    programName: "Hypertrophy Split",
    description: "Upper/Lower progression",
    totalWeeks,
    weeks: Array.from({ length: weekCount }, (_, idx) => {
      const w = idx + 1;
      return {
        weekNumber: w,
        coachNotes: `Week ${w} coach focus`,
        schedule: [
          { dayNumber: 1, dayName: "Monday", focus: `Week ${w} Push`, exercises: [{ name: w === 1 ? "Bench Press" : `Week ${w} Bench`, sets: 3, reps: "8-10", rest: "90s", alternatives: ["Dumbbell Press", "Push-ups"] }] },
          { dayNumber: 2, dayName: "Wednesday", focus: `Week ${w} Pull`, exercises: [{ name: w === 1 ? "Barbell Row" : `Week ${w} Row`, sets: 3, reps: "8-10", rest: "90s", alternatives: ["Cable Row"] }] },
        ],
      };
    }),
  };
}

function makeWorkout(dayName: string, dayNumber: number, { weekNumber = 1, legacy = false } = {}): WorkoutLogEntry {
  const focus = dayNumber === 1 ? "Push" : "Pull";
  if (legacy) return { workout: { weekNumber, dayName, focus }, logs: [], duration: 1500 } as unknown as WorkoutLogEntry;
  return { id: `w-${weekNumber}-${dayName.toLowerCase()}`, weekNumber, dayNumber, dayName, focus, logs: [], duration: 1800, completedAt: "2026-11-20T10:00:00.000Z" };
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) deepFreeze((value as Record<string, unknown>)[key]);
  }
  return value;
}

function createDeferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((res) => { resolve = res; });
  return { promise, resolve };
}

function expectWeekPressed(pressed: string, unpressed: string[]) {
  expect(screen.getByRole("button", { name: pressed }).getAttribute("aria-pressed")).toBe("true");
  for (const label of unpressed) {
    expect(screen.getByRole("button", { name: label }).getAttribute("aria-pressed")).toBe("false");
  }
}

interface DashboardOverrides {
  user?: User | null;
  status?: SyncStatus;
  error?: Error | null;
  retrySync?: () => void;
  plan?: WorkoutPlan | null;
  workouts?: WorkoutLogEntry[];
  updatePlan?: (nextPlan: WorkoutPlan) => Promise<WorkoutPlan>;
}

function makeContexts(overrides: DashboardOverrides, setView = vi.fn(), setActiveWorkout = vi.fn()): { auth: AuthContextValue; data: DataContextValue } {
  const noop = vi.fn();
  return {
    auth: { user: "user" in overrides ? overrides.user ?? null : TEST_USER, setUser: noop, showAuth: false, setShowAuth: noop },
    data: {
      status: overrides.status ?? "ready",
      error: overrides.error ?? null,
      retrySync: overrides.retrySync ?? vi.fn(),
      profile: DEFAULT_PROFILE,
      plan: "plan" in overrides ? overrides.plan ?? null : makePlan(1, 4),
      workouts: overrides.workouts ?? [],
      updatePlan: overrides.updatePlan ?? vi.fn(async (nextPlan) => nextPlan),
      savePlan: noop, addWorkout: noop, resetProgram: noop, deleteAll: noop,
      view: "plan", setView, activeWorkout: null, setActiveWorkout,
      clearStorage: noop, handleSavePlan: noop, handleResetSystem: noop,
    },
  };
}

function renderDashboard(initial: DashboardOverrides = {}) {
  const setView = vi.fn();
  const setActiveWorkout = vi.fn();
  const retrySync = initial.retrySync ?? vi.fn();
  const base: DashboardOverrides = { user: TEST_USER, plan: makePlan(1, 4), ...initial, retrySync };
  const tree = (overrides: DashboardOverrides = {}) => {
    const { auth, data } = makeContexts({ ...base, ...overrides }, setView, setActiveWorkout);
    return <AuthContext.Provider value={auth}><DataContext.Provider value={data}><PlanDashboard /></DataContext.Provider></AuthContext.Provider>;
  };
  const view = render(tree());
  return { ...view, rerenderDashboard: (overrides: DashboardOverrides = {}) => view.rerender(tree(overrides)), setView, setActiveWorkout, retrySync };
}

function StatefulDashboardHarness({ initialPlan, updatePlan: updatePlanProp, onPlanChange }: {
  initialPlan: WorkoutPlan;
  updatePlan?: (nextPlan: WorkoutPlan) => Promise<unknown>;
  onPlanChange?: (nextPlan: WorkoutPlan) => void;
}) {
  const [plan, setPlan] = useState<WorkoutPlan>(initialPlan);
  const { auth, data } = makeContexts({
    plan,
    updatePlan: async (nextPlan) => {
      if (updatePlanProp) await updatePlanProp(nextPlan);
      setPlan(() => { onPlanChange?.(nextPlan); return nextPlan; });
      return nextPlan;
    },
  });
  return <AuthContext.Provider value={auth}><DataContext.Provider value={data}><PlanDashboard /></DataContext.Provider></AuthContext.Provider>;
}

function openWeek1BenchSwap() {
  fireEvent.click(screen.getByRole("button", { name: "Week 1" }));
  fireEvent.click(screen.getByRole("button", { name: "View Monday workout details" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Swap Bench Press" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Dumbbell Press" }));
  return dialog;
}

describe("PlanDashboard", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => cleanup());

  it.each<[string, WorkoutLogEntry[], number, boolean]>([
    ["empty workout history keeps next-week check-in disabled", [], 0, true],
    ["flat full history enables next-week check-in", [makeWorkout("Monday", 1), makeWorkout("Wednesday", 2)], 2, false],
    ["flat partial history keeps next-week check-in disabled", [makeWorkout("Monday", 1)], 1, true],
    ["legacy nested workout.* history enables next-week check-in", [makeWorkout("Monday", 1, { legacy: true }), makeWorkout("Wednesday", 2, { legacy: true })], 2, false],
  ])("%s", (_label, workouts, expectedDone, expectedDisabled) => {
    renderDashboard({ workouts });
    expect(screen.queryAllByText("Done")).toHaveLength(expectedDone);
    expect(screen.getByText(`${expectedDone} OF 2 DONE`)).not.toBeNull();
    const progress = screen.getByRole<HTMLProgressElement>("progressbar");
    expect(progress.tagName).toBe("PROGRESS");
    expect(progress.value).toBe(expectedDone);
    expect(progress.max).toBe(2);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: /check-in & generate week 2/i }).disabled).toBe(expectedDisabled);
  });

  it("updates hero completion counter and native progress bar across week switches and empty schedules", () => {
    const twoWeekPlan = makePlan(2, 4);
    const { rerenderDashboard } = renderDashboard({
      plan: twoWeekPlan,
      workouts: [
        makeWorkout("Monday", 1, { weekNumber: 1 }),
        makeWorkout("Wednesday", 2, { weekNumber: 1 }),
        makeWorkout("Monday", 1, { weekNumber: 2 }),
      ],
    });

    expect(screen.getByText("1 OF 2 DONE")).not.toBeNull();
    let progress = screen.getByRole<HTMLProgressElement>("progressbar");
    expect(progress.value).toBe(1);
    expect(progress.max).toBe(2);

    fireEvent.click(screen.getByRole("button", { name: "Week 1" }));
    expect(screen.getByText("2 OF 2 DONE")).not.toBeNull();
    progress = screen.getByRole<HTMLProgressElement>("progressbar");
    expect(progress.value).toBe(2);
    expect(progress.max).toBe(2);

    rerenderDashboard({
      plan: { ...makePlan(1, 4), weeks: [{ weekNumber: 1, schedule: [] }] },
      workouts: [],
    });
    expect(screen.getByText("0 OF 0 DONE")).not.toBeNull();
    progress = screen.getByRole<HTMLProgressElement>("progressbar");
    expect(progress.tagName).toBe("PROGRESS");
    expect(progress.value).toBe(0);
    expect(progress.max).toBe(1);
  });

  it("renders PROGRAM COMPLETE on the final week and hides check-in CTA on earlier weeks", () => {
    renderDashboard({ plan: makePlan(2, 2) });
    expect(screen.getByText("PROGRAM COMPLETE")).not.toBeNull();
    expect(screen.queryByRole("button", { name: /check-in & generate/i })).toBeNull();

    cleanup();
    renderDashboard({ plan: makePlan(2, 4) });
    fireEvent.click(screen.getByRole("button", { name: "Week 1" }));
    expect(screen.queryByRole("button", { name: /check-in & generate/i })).toBeNull();
  });

  it("opens FeedbackModal and surfaces check-in submission errors without getting stuck loading", async () => {
    vi.mocked(generateNextWeekPlan).mockRejectedValueOnce(new Error("Generation timed out"));
    renderDashboard({ workouts: [makeWorkout("Monday", 1), makeWorkout("Wednesday", 2)] });

    fireEvent.click(screen.getByRole("button", { name: /check-in & generate week 2/i }));
    const submitBtn = within(screen.getByRole("dialog", { name: "Check-in" })).getByRole<HTMLButtonElement>("button", { name: "CHECK-IN" });
    await act(async () => {
      fireEvent.click(submitBtn);
      await Promise.resolve();
    });

    expect(screen.getByText("Generation timed out")).not.toBeNull();
    expect(submitBtn.disabled).toBe(false);
    expect(submitBtn.getAttribute("aria-busy")).toBe("false");
  });

  it("handles paused-workout conflict modal with Cancel, Resume Paused, and Discard & Start", () => {
    const plan = makePlan(1, 4);
    localStorage.setItem(ACTIVE_KEY, JSON.stringify({
      weekNumber: 1, dayNumber: 1, dayName: "Monday", focus: "Week 1 Push",
      workout: { ...plan.weeks[0].schedule[0], weekNumber: 1 },
      logs: [{ name: "Bench Press", sets: [{ weight: "135", reps: "10", completed: true }] }],
      elapsed: 600,
    }));

    const { setActiveWorkout, setView } = renderDashboard({ plan });
    const startWednesday = screen.getByRole("button", { name: "Start Wednesday workout" });

    fireEvent.click(startWednesday);
    const dialog = screen.getByRole("dialog", { name: "Workout In Progress" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.textContent).toContain("Week 1 - Monday");
    expect(dialog.textContent).toContain("Wednesday");
    expect(setActiveWorkout).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: /cancel/i }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(localStorage.getItem(ACTIVE_KEY)).not.toBeNull();

    fireEvent.click(startWednesday);
    fireEvent.click(screen.getByRole("button", { name: /resume paused/i }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(setActiveWorkout).toHaveBeenCalledWith(expect.objectContaining({ weekNumber: 1, dayNumber: 1, dayName: "Monday", elapsed: 600 }));
    expect(setView).toHaveBeenCalledWith("active");

    setActiveWorkout.mockClear();
    setView.mockClear();
    fireEvent.click(startWednesday);
    fireEvent.click(screen.getByRole("button", { name: /discard & start/i }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(localStorage.getItem(ACTIVE_KEY)).toBeNull();
    expect(setActiveWorkout).toHaveBeenCalledWith(expect.objectContaining({ weekNumber: 1, dayNumber: 2, dayName: "Wednesday" }));
    expect(setView).toHaveBeenCalledWith("active");
  });

  describe("week tab selection and non-jumping updates", () => {
    it("selects latest week on mount and keeps manual earlier selection across rehydration", () => {
      const initialPlan = makePlan(3, 4);
      const { rerenderDashboard } = renderDashboard({ plan: initialPlan });
      expect(screen.getByText("WK 3 / 4")).not.toBeNull();
      expectWeekPressed("Week 3", ["Week 1", "Week 2"]);

      fireEvent.click(screen.getByRole("button", { name: "View Monday workout details" }));
      expect(screen.getByRole("dialog")).not.toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Week 1" }));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.getByText("WK 1 / 4")).not.toBeNull();
      expectWeekPressed("Week 1", ["Week 2", "Week 3"]);

      rerenderDashboard({ plan: { ...initialPlan, weeks: initialPlan.weeks.map((w) => ({ ...w })) } });
      expect(screen.getByText("WK 1 / 4")).not.toBeNull();
      expectWeekPressed("Week 1", ["Week 2", "Week 3"]);
    });

    it("advances to latest week when plan grows (2 -> 3 and null -> 2) and closes open modal", () => {
      const { rerenderDashboard } = renderDashboard({ plan: makePlan(2, 4) });
      fireEvent.click(screen.getByRole("button", { name: "Week 1" }));
      fireEvent.click(screen.getByRole("button", { name: "View Monday workout details" }));

      rerenderDashboard({ plan: makePlan(3, 4) });
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.getByText("WK 3 / 4")).not.toBeNull();
      expectWeekPressed("Week 3", ["Week 1", "Week 2"]);

      cleanup();
      const fromNull = renderDashboard({ plan: null });
      expect(screen.getByText("NO DATA FOUND")).not.toBeNull();
      fromNull.rerenderDashboard({ plan: makePlan(2, 4) });
      expect(screen.getByText("WK 2 / 4")).not.toBeNull();
      expectWeekPressed("Week 2", ["Week 1"]);
    });

    it("clamps week selection on out-of-bounds shrink and stays put on in-bounds shrink", () => {
      const { rerenderDashboard } = renderDashboard({ plan: makePlan(3, 4) });
      rerenderDashboard({ plan: makePlan(1, 4) });
      expect(screen.getByText("WK 1 / 4")).not.toBeNull();
      expectWeekPressed("Week 1", []);
      expect(screen.getByRole("button", { name: /check-in & generate week 2/i })).not.toBeNull();

      cleanup();
      const inBounds = renderDashboard({ plan: makePlan(3, 4) });
      fireEvent.click(screen.getByRole("button", { name: "Week 1" }));
      inBounds.rerenderDashboard({ plan: makePlan(2, 4) });
      expect(screen.getByText("WK 1 / 4")).not.toBeNull();
      expectWeekPressed("Week 1", ["Week 2"]);
    });

    it("closes modal on empty weeks / null / totalWeeks=0 and reloads fresh on newest week", () => {
      const initialPlan = makePlan(2, 4);
      const { rerenderDashboard } = renderDashboard({ plan: initialPlan });
      fireEvent.click(screen.getByRole("button", { name: "View Monday workout details" }));

      rerenderDashboard({ plan: { ...initialPlan, weeks: [] } });
      expect(screen.getByText("LOADING...")).not.toBeNull();
      expect(screen.queryByRole("dialog")).toBeNull();

      rerenderDashboard({ plan: { ...initialPlan, totalWeeks: 0 } });
      expect(screen.getByText("NO DATA FOUND")).not.toBeNull();

      rerenderDashboard({ plan: null });
      expect(screen.getByText("NO DATA FOUND")).not.toBeNull();

      rerenderDashboard({ plan: makePlan(2, 4) });
      expect(screen.getByText("WK 2 / 4")).not.toBeNull();
      expect(screen.queryByRole("dialog")).toBeNull();
      expectWeekPressed("Week 2", ["Week 1"]);
    });
  });

  describe("end-to-end immutable exercise swap in earlier week", () => {
    it("immutably swaps an exercise in Week 1 without jumping week tabs or mutating frozen plan", async () => {
      const frozenPlan = deepFreeze(makePlan(2, 4));
      const saveDeferred = createDeferred();
      const updatePlanMock = vi.fn().mockReturnValueOnce(saveDeferred.promise);
      let latestPlan = frozenPlan;

      render(<StatefulDashboardHarness initialPlan={frozenPlan} updatePlan={updatePlanMock} onPlanChange={(next) => { latestPlan = next; }} />);
      const dialog = openWeek1BenchSwap();

      expect(updatePlanMock).toHaveBeenCalledTimes(1);
      expect(within(dialog).getByRole("button", { name: /swapping/i })).not.toBeNull();
      expect(frozenPlan.weeks[0].schedule[0].exercises[0].name).toBe("Bench Press");

      await act(async () => {
        saveDeferred.resolve();
        await saveDeferred.promise;
      });

      expect(frozenPlan.weeks[0].schedule[0].exercises[0].name).toBe("Bench Press");
      expect(latestPlan).not.toBe(frozenPlan);
      expect(latestPlan.weeks[0].schedule[0].exercises[0].name).toBe("Dumbbell Press");
      expect(screen.getByText("WK 1 / 4")).not.toBeNull();
      expectWeekPressed("Week 1", ["Week 2"]);

      const openDialog = screen.getByRole("dialog");
      expect(within(openDialog).getByRole("heading", { name: "Dumbbell Press" })).not.toBeNull();
      const updatedSwapBtn = within(openDialog).getByRole("button", { name: "Swap Dumbbell Press" });
      expect(updatedSwapBtn.getAttribute("aria-expanded")).toBe("false");
      fireEvent.click(updatedSwapBtn);
      expect(within(openDialog).getByRole("button", { name: "Bench Press" })).not.toBeNull();
    });

    it("surfaces swap save failures into DayDetailModal alert with Retry recovery", async () => {
      const updatePlanMock = vi.fn().mockRejectedValueOnce(new Error("Cloud write failed")).mockResolvedValueOnce(undefined);
      render(<StatefulDashboardHarness initialPlan={deepFreeze(makePlan(2, 4))} updatePlan={updatePlanMock} />);
      const dialog = openWeek1BenchSwap();

      const alert = await within(dialog).findByRole("alert");
      expect(alert.textContent).toContain("Cloud write failed");
      expect(within(dialog).getByRole("heading", { name: "Bench Press" })).not.toBeNull();

      await act(async () => {
        fireEvent.click(within(alert).getByRole("button", { name: "Retry" }));
        await Promise.resolve();
      });

      expect(updatePlanMock).toHaveBeenCalledTimes(2);
      expect(within(dialog).queryByRole("alert")).toBeNull();
      expect(within(dialog).getByRole("heading", { name: "Dumbbell Press" })).not.toBeNull();
      expect(screen.getByText("WK 1 / 4")).not.toBeNull();
    });
  });

  describe("cloud sync status banners", () => {
    it("renders polite status banner while pending and alert with Retry Sync on error", () => {
      const retrySync = vi.fn();
      const { rerenderDashboard } = renderDashboard({ status: "loading", retrySync });

      expect(screen.getByRole("status").textContent).toContain("Syncing your cloud data...");
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.queryByRole("button", { name: "Retry Sync" })).toBeNull();

      rerenderDashboard({ status: "error", error: new Error("Failed to reach Firestore") });
      const alert = screen.getByRole("alert");
      expect(alert.textContent).toContain("Failed to reach Firestore");
      expect(screen.queryByRole("status")).toBeNull();
      fireEvent.click(within(alert).getByRole("button", { name: "Retry Sync" }));
      expect(retrySync).toHaveBeenCalledTimes(1);
    });
  });
});
