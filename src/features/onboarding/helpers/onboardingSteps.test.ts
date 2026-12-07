import type { Dispatch, SetStateAction } from "react";
import { describe, it, expect, vi } from "vitest";
import type { ProfileFormData, Weekday } from "../../../types";
import DisplayStep from "../components/DisplayStep";
import SliderStep from "../components/SliderStep";
import InputStep from "../components/InputStep";
import toggleDay from "./toggleDay";
import {
  INITIAL_PROFILE_FORM_DATA,
  ONBOARDING_STEPS,
  TOTAL_STEPS,
  getStepConfig,
  validateStep,
  advanceStep,
  type OnboardingStepErrors,
} from "./onboardingSteps";

function makeFormData(overrides: Partial<ProfileFormData> = {}): ProfileFormData {
  return {
    ...INITIAL_PROFILE_FORM_DATA,
    selectedDays: [...INITIAL_PROFILE_FORM_DATA.selectedDays],
    ...overrides,
  };
}

function createStateHarness(initial = makeFormData()) {
  let current = initial;
  const setFormData = vi.fn<Dispatch<SetStateAction<ProfileFormData>>>(
    (updater) => {
      current = typeof updater === "function" ? updater(current) : updater;
    }
  );
  return { getState: () => current, setFormData };
}

describe("toggleDay", () => {
  it("adds and removes weekdays without mutating input formData or selectedDays", () => {
    const initial = makeFormData({ selectedDays: ["Monday", "Wednesday"] });
    const snapshot = structuredClone(initial);
    const { getState, setFormData } = createStateHarness(initial);

    toggleDay("Friday", setFormData, getState());
    expect(getState().selectedDays).toEqual(["Monday", "Wednesday", "Friday"]);

    toggleDay("Monday", setFormData, getState());
    expect(getState().selectedDays).toEqual(["Wednesday", "Friday"]);

    expect(initial).toEqual(snapshot);
  });
});

describe("ONBOARDING_STEPS config & getStepConfig", () => {
  it("exports frozen 8-step config, TOTAL_STEPS === 8, and exact metadata", () => {
    expect(Object.isFrozen(ONBOARDING_STEPS)).toBe(true);
    expect(ONBOARDING_STEPS).toHaveLength(8);
    expect(TOTAL_STEPS).toBe(8);
    expect(INITIAL_PROFILE_FORM_DATA.exclusions).toBe("");
    expect(INITIAL_PROFILE_FORM_DATA.priorities).toBe("");

    const expectedMeta = [
      { id: "goal", title: "TARGET OBJECTIVE", component: DisplayStep },
      { id: "level", title: "EXPERIENCE", component: DisplayStep },
      { id: "selectedDays", title: "SCHEDULE", component: DisplayStep },
      { id: "equipment", title: "EQUIPMENT", component: DisplayStep },
      { id: "duration", title: "DURATION", component: SliderStep },
      { id: "weeks", title: "WEEKS", component: SliderStep },
      { id: "exclusions", title: "CONSTRAINTS/INJURIES (optional)", component: InputStep },
      { id: "priorities", title: "PRIORITIES/FOCUS (optional)", component: InputStep },
    ] as const;

    expect(new Set(ONBOARDING_STEPS.map((s) => s.id)).size).toBe(8);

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

  it("maps 1..8 and clamps out-of-range or non-integer inputs", () => {
    for (let step = 1; step <= 8; step += 1) {
      expect(getStepConfig(step)).toBe(ONBOARDING_STEPS[step - 1]);
    }
    for (const invalid of [0, -3, Number.NaN, null, undefined, "2", 2.5]) {
      expect(getStepConfig(invalid as unknown as number)).toBe(
        ONBOARDING_STEPS[0]
      );
    }
    for (const high of [9, 99]) {
      expect(getStepConfig(high)).toBe(ONBOARDING_STEPS[7]);
    }
  });

  it("builds valid step props and non-mutating handlers for all 8 steps", () => {
    const initial = makeFormData();
    const snapshot = structuredClone(initial);
    const { getState, setFormData } = createStateHarness(initial);

    const s1 = getStepConfig(1);
    if (s1.id !== "goal") throw new Error("Expected goal step");
    const p1 = s1.getProps(getState(), setFormData);
    expect(p1.item).toBe("goal");
    expect(p1.list).toEqual(["build muscle", "lose weight", "gain strength"]);
    p1.handleClick("gain strength");
    expect(getState().goal).toBe("gain strength");

    const s2 = getStepConfig(2);
    if (s2.id !== "level") throw new Error("Expected level step");
    const p2 = s2.getProps(getState(), setFormData);
    expect(p2.item).toBe("level");
    expect(p2.list).toEqual(["beginner", "intermediate", "advanced"]);
    p2.handleClick("advanced");
    expect(getState().level).toBe("advanced");

    const s3 = getStepConfig(3);
    if (s3.id !== "selectedDays") throw new Error("Expected selectedDays step");
    const p3 = s3.getProps(getState(), setFormData);
    expect(p3.list).toHaveLength(7);
    p3.handleClick("Tuesday");
    expect(getState().selectedDays).toEqual([
      "Monday",
      "Wednesday",
      "Friday",
      "Tuesday",
    ]);
    s3.getProps(getState(), setFormData).handleClick("Wednesday");
    expect(getState().selectedDays).toEqual(["Monday", "Friday", "Tuesday"]);

    const s4 = getStepConfig(4);
    if (s4.id !== "equipment") throw new Error("Expected equipment step");
    const p4 = s4.getProps(getState(), setFormData);
    expect(p4.list).toEqual([
      "full gym",
      "home gym (basic equipment)",
      "bodyweight",
    ]);
    p4.handleClick("bodyweight");
    expect(getState().equipment).toBe("bodyweight");

    const s5 = getStepConfig(5);
    if (s5.id !== "duration") throw new Error("Expected duration step");
    const p5 = s5.getProps(getState(), setFormData);
    expect(p5.label).toBe("Workout Duration");
    expect(p5.options).toEqual({ min: 15, max: 120, step: 1, unit: "min" });
    p5.handleChange({ target: { value: "45" } });
    expect(getState().duration).toBe(45);

    const s6 = getStepConfig(6);
    if (s6.id !== "weeks") throw new Error("Expected weeks step");
    const p6 = s6.getProps(getState(), setFormData);
    expect(p6.label).toBe("Program Weeks");
    expect(p6.options).toEqual({ min: 2, max: 16, step: 1, unit: "weeks" });
    p6.handleChange({ target: { value: "12" } });
    expect(getState().weeks).toBe(12);

    const s7 = getStepConfig(7);
    if (s7.id !== "exclusions") throw new Error("Expected exclusions step");
    const p7 = s7.getProps(getState(), setFormData);
    expect(p7.label).toBe("Constraints");
    expect(p7.placeholder).toBe("e.g. knee pain, back injury");
    p7.handleChange({ target: { value: "knee pain" } });
    expect(getState().exclusions).toBe("knee pain");

    const s8 = getStepConfig(8);
    if (s8.id !== "priorities") throw new Error("Expected priorities step");
    const p8 = s8.getProps(getState(), setFormData);
    expect(p8.label).toBe("Priorities");
    expect(p8.placeholder).toBe("e.g. legs, back, chest");
    p8.handleChange({ target: { value: "legs, back" } });
    expect(getState().priorities).toBe("legs, back");

    expect(initial).toEqual(snapshot);
  });
});

describe("validateStep & advanceStep", () => {
  const invalidCases: Array<{
    step: number;
    overrides: Partial<ProfileFormData>;
    expectedError: OnboardingStepErrors;
    label: string;
  }> = [
    { step: 1, overrides: { goal: "" }, expectedError: { goal: "Goal is required" }, label: "empty goal" },
    { step: 1, overrides: { goal: null as unknown as string }, expectedError: { goal: "Goal is required" }, label: "null goal" },
    { step: 2, overrides: { level: "" }, expectedError: { level: "Level is required" }, label: "empty level" },
    { step: 3, overrides: { selectedDays: [] }, expectedError: { selectedDays: "At least one day is required" }, label: "empty selectedDays" },
    { step: 3, overrides: { selectedDays: null as unknown as Weekday[] }, expectedError: { selectedDays: "At least one day is required" }, label: "null selectedDays" },
    { step: 3, overrides: { selectedDays: "Monday" as unknown as Weekday[] }, expectedError: { selectedDays: "At least one day is required" }, label: "non-array selectedDays" },
    { step: 4, overrides: { equipment: "" }, expectedError: { equipment: "Equipment is required" }, label: "empty equipment" },
    { step: 5, overrides: { duration: 0 }, expectedError: { duration: "Duration is required" }, label: "zero duration" },
    { step: 5, overrides: { duration: Number.NaN }, expectedError: { duration: "Duration is required" }, label: "NaN duration" },
    { step: 5, overrides: { duration: Number.POSITIVE_INFINITY }, expectedError: { duration: "Duration is required" }, label: "Infinity duration" },
    { step: 6, overrides: { weeks: 0 }, expectedError: { weeks: "Weeks is required" }, label: "zero weeks" },
    { step: 6, overrides: { weeks: -2 }, expectedError: { weeks: "Weeks is required" }, label: "negative weeks" },
    { step: 6, overrides: { weeks: undefined as unknown as number }, expectedError: { weeks: "Weeks is required" }, label: "undefined weeks" },
  ];

  it.each(invalidCases)(
    "step $step rejects $label without advancing",
    ({ step, overrides, expectedError }) => {
      const formData = makeFormData(overrides);
      const setStep = vi.fn<Dispatch<SetStateAction<number>>>();
      const setErrors = vi.fn<Dispatch<SetStateAction<OnboardingStepErrors>>>();

      expect(validateStep(step, formData)).toEqual(expectedError);
      expect(advanceStep(step, formData, setStep, setErrors)).toBe(false);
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
    "advanceStep clears errors before advancing step %i and clamps to TOTAL_STEPS",
    (step) => {
      const setStep = vi.fn<Dispatch<SetStateAction<number>>>();
      const setErrors = vi.fn<Dispatch<SetStateAction<OnboardingStepErrors>>>();

      expect(advanceStep(step, makeFormData(), setStep, setErrors)).toBe(true);
      expect(setErrors).toHaveBeenCalledWith({});
      expect(setErrors.mock.invocationCallOrder[0]).toBeLessThan(
        setStep.mock.invocationCallOrder[0]
      );

      const updater = setStep.mock.calls[0][0];
      expect(typeof updater).toBe("function");
      if (typeof updater === "function") {
        expect(updater(step)).toBe(Math.min(TOTAL_STEPS, step + 1));
        expect(updater(TOTAL_STEPS)).toBe(TOTAL_STEPS);
      }
    }
  );
});
