// @vitest-environment jsdom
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
import { AuthContext, type AuthContextValue } from "../../context/AuthContext";
import { DataContext, type DataContextValue } from "../../context/DataContext";
import { MAX_TEXT_INPUT_LENGTH } from "../../shared/inputLimits";
import type { WorkoutPlan } from "../../types";

const generateInitialPlanMock = vi.hoisted(() => vi.fn());

vi.mock("../../utils/generateInitialPlan", () => ({
  default: generateInitialPlanMock,
}));

import ProfileSetupForm from "./ProfileSetupForm";

const MOCK_PLAN: WorkoutPlan = {
  programName: "Hypertrophy Program",
  totalWeeks: 6,
  weeks: [],
};

function createDeferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

type SetupOverrides = Partial<DataContextValue> & { user?: User | null };

function renderSetupForm(overrides: SetupOverrides = {}) {
  const { user, ...dataOverrides } = overrides;
  const authValue: AuthContextValue = {
    user:
      user === undefined
        ? ({
            uid: "u-1",
            email: "athlete@example.com",
            isAnonymous: false,
          } as User)
        : user,
    setUser: vi.fn(),
    showAuth: false,
    setShowAuth: vi.fn(),
  };
  const dataValue: DataContextValue = {
    profile: null,
    plan: null,
    workouts: [],
    status: "ready",
    error: null,
    retrySync: vi.fn(),
    savePlan: vi.fn(),
    updatePlan: vi.fn(),
    addWorkout: vi.fn(),
    resetProgram: vi.fn().mockResolvedValue(undefined),
    deleteAll: vi.fn().mockResolvedValue({ deletedWorkoutsCount: 0 }),
    view: "welcome",
    setView: vi.fn(),
    activeWorkout: null,
    setActiveWorkout: vi.fn(),
    clearStorage: vi.fn(),
    handleSavePlan: vi.fn().mockResolvedValue(undefined),
    handleResetSystem: vi.fn().mockResolvedValue(undefined),
    ...dataOverrides,
  };

  const view = render(
    <AuthContext.Provider value={authValue}>
      <DataContext.Provider value={dataValue}>
        <ProfileSetupForm />
      </DataContext.Provider>
    </AuthContext.Provider>
  );
  return { ...view, authValue, dataValue };
}

function advanceSteps(count: number) {
  for (let i = 0; i < count; i += 1) {
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
  }
}

function expectTextAreaWithCounter(label: string, expectedLength: number) {
  const field = screen.getByLabelText<HTMLTextAreaElement>(label);
  expect(field.tagName).toBe("TEXTAREA");
  expect(field.rows).toBe(4);
  expect(field.maxLength).toBe(MAX_TEXT_INPUT_LENGTH);
  const counterId = field.getAttribute("aria-describedby");
  expect(counterId).toBeTruthy();
  expect(document.getElementById(counterId ?? "")?.textContent).toBe(
    `${expectedLength} / ${MAX_TEXT_INPUT_LENGTH}`
  );
  return field;
}

describe("ProfileSetupForm", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    generateInitialPlanMock.mockResolvedValue(MOCK_PLAN);
  });

  afterEach(cleanup);

  it("mounts at STEP 1/8 without role=alert and uses type=button navigation controls", () => {
    renderSetupForm();

    expect(screen.getByText("STEP 1/8")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    const backBtn = screen.getByRole<HTMLButtonElement>("button", { name: "Back" });
    const nextBtn = screen.getByRole<HTMLButtonElement>("button", { name: "Next" });
    expect(backBtn.getAttribute("type")).toBe("button");
    expect(backBtn.disabled).toBe(true);
    expect(nextBtn.getAttribute("type")).toBe("button");
  });

  it("renders native progress bar reflecting current step and max=8 across navigation", () => {
    renderSetupForm();

    const getProgress = () =>
      screen.getByRole<HTMLProgressElement>("progressbar");

    expect(getProgress().tagName).toBe("PROGRESS");
    expect(getProgress().value).toBe(1);
    expect(getProgress().max).toBe(8);

    advanceSteps(2);
    expect(getProgress().value).toBe(3);
    expect(getProgress().max).toBe(8);

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(getProgress().value).toBe(2);

    advanceSteps(6);
    expect(getProgress().value).toBe(8);
    expect(getProgress().max).toBe(8);
  });

  it("validates Step 3 selectedDays, renders role=alert, and clears on fix or Back", () => {
    renderSetupForm();
    advanceSteps(2);
    expect(screen.getByText("STEP 3/8")).toBeTruthy();

    for (const day of ["MONDAY", "WEDNESDAY", "FRIDAY"]) {
      fireEvent.click(screen.getByRole("button", { name: day }));
    }
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByRole("alert").textContent).toContain(
      "At least one day is required"
    );
    expect(screen.getByText("STEP 3/8")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("STEP 2/8")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("alert").textContent).toContain(
      "At least one day is required"
    );

    fireEvent.click(screen.getByRole("button", { name: "MONDAY" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("STEP 4/8")).toBeTruthy();
  });

  it('defaults Steps 7 & 8 to empty textareas with maxLength/counter, supports "No <label>" shortcuts, and submits strings', async () => {
    const { dataValue } = renderSetupForm();

    advanceSteps(6);
    const constraints = expectTextAreaWithCounter("Constraints", 0);
    expect(constraints.value).toBe("");
    fireEvent.change(constraints, { target: { value: "Bad knee" } });
    expectTextAreaWithCounter("Constraints", 8);
    fireEvent.change(constraints, { target: { value: "" } });
    expectTextAreaWithCounter("Constraints", 0);

    advanceSteps(1);
    const priorities = expectTextAreaWithCounter("Priorities", 0);
    expect(priorities.value).toBe("");
    fireEvent.change(priorities, { target: { value: "Upper back" } });
    expectTextAreaWithCounter("Priorities", 10);
    fireEvent.change(priorities, { target: { value: "" } });
    expectTextAreaWithCounter("Priorities", 0);

    fireEvent.click(screen.getByRole("button", { name: "INITIATE PLAN" }));
    await waitFor(() => expect(dataValue.handleSavePlan).toHaveBeenCalledTimes(1));

    const firstSubmitted = generateInitialPlanMock.mock.calls[0][0];
    expect(typeof firstSubmitted.exclusions).toBe("string");
    expect(typeof firstSubmitted.priorities).toBe("string");
    expect(firstSubmitted.exclusions).toBe("");
    expect(firstSubmitted.priorities).toBe("");

    cleanup();
    const { dataValue: secondData } = renderSetupForm();
    advanceSteps(6);
    fireEvent.click(screen.getByRole("button", { name: "No Constraints" }));
    expectTextAreaWithCounter("Constraints", 4);
    advanceSteps(1);
    fireEvent.click(screen.getByRole("button", { name: "No Priorities" }));
    expectTextAreaWithCounter("Priorities", 4);
    fireEvent.click(screen.getByRole("button", { name: "INITIATE PLAN" }));

    await waitFor(() => expect(secondData.handleSavePlan).toHaveBeenCalledTimes(1));
    expect(generateInitialPlanMock.mock.calls[1][0]).toMatchObject({
      exclusions: "None",
      priorities: "None",
    });
  });

  it("displays all 8 step titles, updates fields with accessible sliders, and submits updated profile", async () => {
    const customPlan: WorkoutPlan = {
      programName: "Custom Strength Plan",
      totalWeeks: 10,
      weeks: [],
    };
    generateInitialPlanMock.mockResolvedValueOnce(customPlan);
    const { dataValue } = renderSetupForm();

    const expectedTitles = [
      "TARGET OBJECTIVE",
      "EXPERIENCE",
      "SCHEDULE",
      "EQUIPMENT",
      "DURATION",
      "WEEKS",
      "CONSTRAINTS/INJURIES (optional)",
      "PRIORITIES/FOCUS (optional)",
    ];

    expect(screen.getByRole("heading", { level: 3, name: expectedTitles[0] })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "GAIN STRENGTH" }));
    advanceSteps(1);

    expect(screen.getByRole("heading", { level: 3, name: expectedTitles[1] })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "ADVANCED" }));
    advanceSteps(1);

    expect(screen.getByRole("heading", { level: 3, name: expectedTitles[2] })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "TUESDAY" }));
    fireEvent.click(screen.getByRole("button", { name: "FRIDAY" }));
    advanceSteps(1);

    expect(screen.getByRole("heading", { level: 3, name: expectedTitles[3] })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "BODYWEIGHT" }));
    advanceSteps(1);

    expect(screen.getByRole("heading", { level: 3, name: expectedTitles[4] })).toBeTruthy();
    fireEvent.change(screen.getByRole("slider", { name: "Workout Duration" }), {
      target: { value: "45" },
    });
    expect(screen.getByText("45 min")).toBeTruthy();
    advanceSteps(1);

    expect(screen.getByRole("heading", { level: 3, name: expectedTitles[5] })).toBeTruthy();
    fireEvent.change(screen.getByRole("slider", { name: "Program Weeks" }), {
      target: { value: "10" },
    });
    expect(screen.getByText("10 weeks")).toBeTruthy();
    advanceSteps(1);

    expect(screen.getByRole("heading", { level: 3, name: expectedTitles[6] })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Constraints"), {
      target: { value: "shoulder impingement" },
    });
    advanceSteps(1);

    expect(screen.getByRole("heading", { level: 3, name: expectedTitles[7] })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Priorities"), {
      target: { value: "upper back" },
    });
    fireEvent.click(screen.getByRole("button", { name: "INITIATE PLAN" }));

    await waitFor(() => expect(dataValue.handleSavePlan).toHaveBeenCalledTimes(1));

    const expectedProfile = {
      goal: "gain strength",
      level: "advanced",
      selectedDays: ["Monday", "Wednesday", "Tuesday"],
      equipment: "bodyweight",
      duration: 45,
      weeks: 10,
      exclusions: "shoulder impingement",
      priorities: "upper back",
    };
    expect(generateInitialPlanMock).toHaveBeenCalledWith(expectedProfile);
    expect(dataValue.handleSavePlan).toHaveBeenCalledWith(customPlan, expectedProfile);
  });

  it("disables Back/Submit with aria-busy and blocks double-submit during generation and save", async () => {
    const genDeferred = createDeferred<WorkoutPlan>();
    const saveDeferred = createDeferred<void>();
    generateInitialPlanMock.mockReturnValueOnce(genDeferred.promise);
    const handleSavePlan = vi.fn(() => saveDeferred.promise);

    renderSetupForm({ handleSavePlan });
    advanceSteps(7);

    const submitBtn = screen.getByRole("button", { name: "INITIATE PLAN" });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    const generatingBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: /generating\.\.\./i,
    });
    expect(generatingBtn.disabled).toBe(true);
    expect(generatingBtn.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Back" }).disabled).toBe(true);

    await act(async () => {
      genDeferred.resolve(MOCK_PLAN);
      await genDeferred.promise;
    });

    expect(handleSavePlan).toHaveBeenCalledTimes(1);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: /generating\.\.\./i }).disabled).toBe(true);

    await act(async () => {
      saveDeferred.resolve();
      await saveDeferred.promise;
    });

    expect(generateInitialPlanMock).toHaveBeenCalledTimes(1);
    expect(handleSavePlan).toHaveBeenCalledTimes(1);
  });

  it("extracts generation/save errors via getErrorMessage, supports Retry, and resets on Back", async () => {
    generateInitialPlanMock
      .mockRejectedValueOnce(new Error("   "))
      .mockResolvedValueOnce(MOCK_PLAN)
      .mockResolvedValueOnce(MOCK_PLAN);
    const handleSavePlan = vi
      .fn()
      .mockRejectedValueOnce(new Error("Firestore write failed"))
      .mockResolvedValueOnce(undefined);

    renderSetupForm({ handleSavePlan });
    advanceSteps(7);

    fireEvent.click(screen.getByRole("button", { name: "INITIATE PLAN" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Failed to generate plan. Please try again."
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Firestore write failed"
    );

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByText("STEP 7/8")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("button", { name: "INITIATE PLAN" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "INITIATE PLAN" }));

    await waitFor(() => expect(handleSavePlan).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("renders SyncStatusBanner for pending/error sync, keeps Steps 1-7 navigable, and disables Step 8 submit", () => {
    renderSetupForm({ status: "loading", error: null });

    expect(screen.getByRole("status").textContent).toContain("Syncing your cloud data...");
    expect(screen.queryByRole("alert")).toBeNull();
    advanceSteps(7);
    const pendingSubmit = screen.getByRole<HTMLButtonElement>("button", {
      name: "INITIATE PLAN",
    });
    expect(pendingSubmit.disabled).toBe(true);
    fireEvent.click(pendingSubmit);
    expect(generateInitialPlanMock).not.toHaveBeenCalled();

    cleanup();
    const retrySync = vi.fn();
    renderSetupForm({ status: "error", error: new Error("   "), retrySync });

    expect(screen.getByRole("alert").textContent).toContain(
      "Failed to sync your cloud data."
    );
    expect(screen.queryByRole("status")).toBeNull();

    const retrySyncBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: "Retry Sync",
    });
    expect(retrySyncBtn.getAttribute("type")).toBe("button");
    fireEvent.click(retrySyncBtn);
    expect(retrySync).toHaveBeenCalledTimes(1);

    advanceSteps(7);
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "INITIATE PLAN" }).disabled
    ).toBe(true);
  });
});
