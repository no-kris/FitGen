import { describe, it, expect, vi } from "vitest";
import DisplayStep from "../../../components/ui/DisplayStep";
import SliderStep from "../../../components/ui/SliderStep";
import InputStep from "../../../components/ui/InputStep";
import {
  ONBOARDING_STEPS,
  TOTAL_STEPS,
  getStepConfig,
  validateStep,
  advanceStep,
} from "./onboardingSteps";

function makeFormData(overrides = {}) {
  return {
    goal: "build muscle",
    level: "beginner",
    selectedDays: ["Monday", "Wednesday", "Friday"],
    equipment: "full gym",
    duration: 60,
    weeks: 6,
    exclusions: "",
    priorities: "",
    ...overrides,
  };
}

function createStateHarness(initial = makeFormData()) {
  let current = initial;
  const setFormData = vi.fn((updater) => {
    current = typeof updater === "function" ? updater(current) : updater;
  });
  return {
    getState: () => current,
    setFormData,
  };
}

describe("ONBOARDING_STEPS config & getStepConfig", () => {
  it("exports a frozen 8-step array and TOTAL_STEPS === 8 with exact step metadata", () => {
    expect(Object.isFrozen(ONBOARDING_STEPS)).toBe(true);
    expect(ONBOARDING_STEPS).toHaveLength(8);
    expect(TOTAL_STEPS).toBe(8);

    const expectedMeta = [
      { id: "goal", title: "TARGET OBJECTIVE", component: DisplayStep },
      { id: "level", title: "EXPERIENCE", component: DisplayStep },
      { id: "selectedDays", title: "SCHEDULE", component: DisplayStep },
      { id: "equipment", title: "EQUIPMENT", component: DisplayStep },
      { id: "duration", title: "DURATION", component: SliderStep },
      { id: "weeks", title: "WEEKS", component: SliderStep },
      {
        id: "exclusions",
        title: "CONSTRAINTS/INJURIES (optional)",
        component: InputStep,
      },
      {
        id: "priorities",
        title: "PRIORITIES/FOCUS (optional)",
        component: InputStep,
      },
    ];

    const ids = ONBOARDING_STEPS.map((step) => step.id);
    expect(new Set(ids).size).toBe(8);

    ONBOARDING_STEPS.forEach((step, idx) => {
      expect(Object.isFrozen(step)).toBe(true);
      expect(Object.keys(step).sort()).toEqual([
        "component",
        "getProps",
        "id",
        "title",
        "validate",
      ]);
      expect(step.id).toBe(expectedMeta[idx].id);
      expect(step.title).toBe(expectedMeta[idx].title);
      expect(step.component).toBe(expectedMeta[idx].component);
      expect(step.getProps).toBeTypeOf("function");
      expect(step.validate).toBeTypeOf("function");
    });
  });

  it("maps 1..8 to matching entries and clamps out-of-range or non-integer inputs", () => {
    for (let step = 1; step <= 8; step += 1) {
      expect(getStepConfig(step)).toBe(ONBOARDING_STEPS[step - 1]);
    }

    for (const lowOrInvalid of [0, -3, NaN, null, undefined, "2", 2.5]) {
      expect(getStepConfig(lowOrInvalid)).toBe(ONBOARDING_STEPS[0]);
    }

    for (const high of [9, 99]) {
      expect(getStepConfig(high)).toBe(ONBOARDING_STEPS[7]);
    }
  });

  it("builds valid step props and non-mutating update handlers for all 8 steps", () => {
    const initial = makeFormData();
    const initialSnapshot = structuredClone(initial);
    const { getState, setFormData } = createStateHarness(initial);

    // Step 1: goal
    const p1 = getStepConfig(1).getProps(getState(), setFormData);
    expect(p1.item).toBe("goal");
    expect(p1.list).toEqual(["build muscle", "lose weight", "gain strength"]);
    p1.handleClick("gain strength");
    expect(getState().goal).toBe("gain strength");

    // Step 2: level
    const p2 = getStepConfig(2).getProps(getState(), setFormData);
    expect(p2.item).toBe("level");
    expect(p2.list).toEqual(["beginner", "intermediate", "advanced"]);
    p2.handleClick("advanced");
    expect(getState().level).toBe("advanced");

    // Step 3: selectedDays (add + remove via toggleDay)
    const p3Add = getStepConfig(3).getProps(getState(), setFormData);
    expect(p3Add.item).toBe("selectedDays");
    expect(p3Add.list).toHaveLength(7);
    p3Add.handleClick("Tuesday");
    expect(getState().selectedDays).toEqual([
      "Monday",
      "Wednesday",
      "Friday",
      "Tuesday",
    ]);

    const p3Remove = getStepConfig(3).getProps(getState(), setFormData);
    p3Remove.handleClick("Wednesday");
    expect(getState().selectedDays).toEqual(["Monday", "Friday", "Tuesday"]);

    // Step 4: equipment
    const p4 = getStepConfig(4).getProps(getState(), setFormData);
    expect(p4.item).toBe("equipment");
    expect(p4.list).toEqual([
      "full gym",
      "home gym (basic equipment)",
      "bodyweight",
    ]);
    p4.handleClick("bodyweight");
    expect(getState().equipment).toBe("bodyweight");

    // Step 5: duration (integer-parsed)
    const p5 = getStepConfig(5).getProps(getState(), setFormData);
    expect(p5.label).toBe("Workout Duration");
    expect(p5.options).toEqual({ min: 15, max: 120, step: 1, unit: "min" });
    p5.handleChange({ target: { value: "45" } });
    expect(getState().duration).toBe(45);

    // Step 6: weeks (integer-parsed)
    const p6 = getStepConfig(6).getProps(getState(), setFormData);
    expect(p6.label).toBe("Program Weeks");
    expect(p6.options).toEqual({ min: 2, max: 16, step: 1, unit: "weeks" });
    p6.handleChange({ target: { value: "12" } });
    expect(getState().weeks).toBe(12);

    // Step 7: exclusions
    const p7 = getStepConfig(7).getProps(getState(), setFormData);
    expect(p7.label).toBe("Constraints");
    expect(p7.placeholder).toBe("e.g. knee pain, back injury");
    p7.handleChange({ target: { value: "knee pain" } });
    expect(getState().exclusions).toBe("knee pain");

    // Step 8: priorities
    const p8 = getStepConfig(8).getProps(getState(), setFormData);
    expect(p8.label).toBe("Priorities");
    expect(p8.placeholder).toBe("e.g. legs, back, chest");
    p8.handleChange({ target: { value: "legs, back" } });
    expect(getState().priorities).toBe("legs, back");

    // Original formData object was never mutated
    expect(initial).toEqual(initialSnapshot);
  });
});

describe("validateStep & advanceStep", () => {
  const invalidCases = [
    {
      step: 1,
      overrides: { goal: "" },
      expectedError: { goal: "Goal is required" },
      label: "empty goal",
    },
    {
      step: 1,
      overrides: { goal: null },
      expectedError: { goal: "Goal is required" },
      label: "null goal",
    },
    {
      step: 2,
      overrides: { level: "" },
      expectedError: { level: "Level is required" },
      label: "empty level",
    },
    {
      step: 3,
      overrides: { selectedDays: [] },
      expectedError: { selectedDays: "At least one day is required" },
      label: "empty selectedDays array",
    },
    {
      step: 3,
      overrides: { selectedDays: null },
      expectedError: { selectedDays: "At least one day is required" },
      label: "null selectedDays",
    },
    {
      step: 3,
      overrides: { selectedDays: undefined },
      expectedError: { selectedDays: "At least one day is required" },
      label: "undefined selectedDays",
    },
    {
      step: 3,
      overrides: { selectedDays: "Monday" },
      expectedError: { selectedDays: "At least one day is required" },
      label: "non-array selectedDays",
    },
    {
      step: 4,
      overrides: { equipment: "" },
      expectedError: { equipment: "Equipment is required" },
      label: "empty equipment",
    },
    {
      step: 5,
      overrides: { duration: 0 },
      expectedError: { duration: "Duration is required" },
      label: "zero duration",
    },
    {
      step: 5,
      overrides: { duration: -15 },
      expectedError: { duration: "Duration is required" },
      label: "negative duration",
    },
    {
      step: 5,
      overrides: { duration: null },
      expectedError: { duration: "Duration is required" },
      label: "null duration",
    },
    {
      step: 5,
      overrides: { duration: Number.NaN },
      expectedError: { duration: "Duration is required" },
      label: "NaN duration",
    },
    {
      step: 5,
      overrides: { duration: Number.POSITIVE_INFINITY },
      expectedError: { duration: "Duration is required" },
      label: "Infinity duration",
    },
    {
      step: 6,
      overrides: { weeks: 0 },
      expectedError: { weeks: "Weeks is required" },
      label: "zero weeks",
    },
    {
      step: 6,
      overrides: { weeks: -2 },
      expectedError: { weeks: "Weeks is required" },
      label: "negative weeks",
    },
    {
      step: 6,
      overrides: { weeks: undefined },
      expectedError: { weeks: "Weeks is required" },
      label: "undefined weeks",
    },
    {
      step: 6,
      overrides: { weeks: Number.NaN },
      expectedError: { weeks: "Weeks is required" },
      label: "NaN weeks",
    },
  ];

  it.each(invalidCases)(
    "step $step rejects $label in validateStep and advanceStep without advancing",
    ({ step, overrides, expectedError }) => {
      const formData = makeFormData(overrides);
      const setStep = vi.fn();
      const setErrors = vi.fn();

      expect(validateStep(step, formData)).toEqual(expectedError);

      const didAdvance = advanceStep(step, formData, setStep, setErrors);

      expect(didAdvance).toBe(false);
      expect(setErrors).toHaveBeenCalledTimes(1);
      expect(setErrors).toHaveBeenCalledWith(expectedError);
      expect(setStep).not.toHaveBeenCalled();
    }
  );

  it.each([1, 2, 3, 4, 5, 6, 7, 8])(
    "validateStep returns {} for valid step %i without mutating formData",
    (step) => {
      const formData = makeFormData({ exclusions: "", priorities: "" });
      const snapshot = structuredClone(formData);

      expect(validateStep(step, formData)).toEqual({});
      expect(formData).toEqual(snapshot);
    }
  );

  it.each([1, 2, 3, 4, 5, 6, 7])(
    "advanceStep clears errors strictly before advancing step %i and clamps to TOTAL_STEPS",
    (step) => {
      const setStep = vi.fn();
      const setErrors = vi.fn();

      const didAdvance = advanceStep(step, makeFormData(), setStep, setErrors);

      expect(didAdvance).toBe(true);
      expect(setErrors).toHaveBeenCalledTimes(1);
      expect(setErrors).toHaveBeenCalledWith({});
      expect(setStep).toHaveBeenCalledTimes(1);
      expect(setErrors.mock.invocationCallOrder[0]).toBeLessThan(
        setStep.mock.invocationCallOrder[0]
      );

      const updater = setStep.mock.calls[0][0];
      expect(updater).toBeTypeOf("function");
      expect(updater(step)).toBe(Math.min(TOTAL_STEPS, step + 1));
      expect(updater(TOTAL_STEPS)).toBe(TOTAL_STEPS);
    }
  );

  it("allows Step 7 to advance with empty string exclusions and clears errors", () => {
    const setStep = vi.fn();
    const setErrors = vi.fn();

    const didAdvance = advanceStep(
      7,
      makeFormData({ exclusions: "" }),
      setStep,
      setErrors
    );

    expect(didAdvance).toBe(true);
    expect(setErrors).toHaveBeenCalledWith({});
    expect(setStep).toHaveBeenCalledTimes(1);
    const updater = setStep.mock.calls[0][0];
    expect(updater(7)).toBe(8);
  });
});
