import type { ComponentType, Dispatch, SetStateAction } from "react";
import type { ProfileFormData, Weekday } from "../../../types";
import DisplayStep, {
  type DisplayStepField,
  type DisplayStepProps,
} from "../components/DisplayStep";
import SliderStep, { type SliderStepProps } from "../components/SliderStep";
import InputStep, { type InputStepProps } from "../components/InputStep";
import type { InputValueChangeEvent } from "../components/Slider";
import toggleDay from "./toggleDay";

export type { InputValueChangeEvent };

export type OnboardingStepId =
  | DisplayStepField
  | "duration"
  | "weeks"
  | "exclusions"
  | "priorities";

export type OnboardingStepErrors = Partial<
  Record<OnboardingStepId | "error", string>
>;

export interface DisplayOnboardingStepConfig {
  id: DisplayStepField;
  title: string;
  component: ComponentType<DisplayStepProps>;
  getProps: (
    formData: ProfileFormData,
    setFormData: Dispatch<SetStateAction<ProfileFormData>>
  ) => DisplayStepProps;
  validate: (
    formData: Partial<ProfileFormData> | null | undefined
  ) => OnboardingStepErrors;
}

export interface SliderOnboardingStepConfig {
  id: "duration" | "weeks";
  title: string;
  component: ComponentType<SliderStepProps>;
  getProps: (
    formData: ProfileFormData,
    setFormData: Dispatch<SetStateAction<ProfileFormData>>
  ) => SliderStepProps;
  validate: (
    formData: Partial<ProfileFormData> | null | undefined
  ) => OnboardingStepErrors;
}

export interface InputOnboardingStepConfig {
  id: "exclusions" | "priorities";
  title: string;
  component: ComponentType<InputStepProps>;
  getProps: (
    formData: ProfileFormData,
    setFormData: Dispatch<SetStateAction<ProfileFormData>>
  ) => InputStepProps;
  validate: (
    formData: Partial<ProfileFormData> | null | undefined
  ) => OnboardingStepErrors;
}

export type OnboardingStepConfig =
  | DisplayOnboardingStepConfig
  | SliderOnboardingStepConfig
  | InputOnboardingStepConfig;

export const INITIAL_PROFILE_FORM_DATA: Readonly<ProfileFormData> =
  Object.freeze({
    goal: "build muscle",
    level: "beginner",
    selectedDays: ["Monday", "Wednesday", "Friday"] as Weekday[],
    equipment: "full gym",
    duration: 60,
    weeks: 6,
    exclusions: "",
    priorities: "",
  });

const WEEKDAYS: readonly Weekday[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export const ONBOARDING_STEPS: readonly OnboardingStepConfig[] = Object.freeze<
  OnboardingStepConfig[]
>([
  Object.freeze<DisplayOnboardingStepConfig>({
    id: "goal",
    title: "TARGET OBJECTIVE",
    component: DisplayStep,
    getProps: (formData, setFormData) => ({
      list: ["build muscle", "lose weight", "gain strength"],
      item: "goal",
      formData,
      handleClick: (option) =>
        setFormData((prev) => ({
          ...prev,
          goal: option,
        })),
    }),
    validate: (formData) =>
      !formData?.goal ? { goal: "Goal is required" } : {},
  }),
  Object.freeze<DisplayOnboardingStepConfig>({
    id: "level",
    title: "EXPERIENCE",
    component: DisplayStep,
    getProps: (formData, setFormData) => ({
      list: ["beginner", "intermediate", "advanced"],
      item: "level",
      formData,
      handleClick: (option) =>
        setFormData((prev) => ({
          ...prev,
          level: option,
        })),
    }),
    validate: (formData) =>
      !formData?.level ? { level: "Level is required" } : {},
  }),
  Object.freeze<DisplayOnboardingStepConfig>({
    id: "selectedDays",
    title: "SCHEDULE",
    component: DisplayStep,
    getProps: (formData, setFormData) => ({
      list: WEEKDAYS,
      item: "selectedDays",
      formData,
      handleClick: (day) => toggleDay(day as Weekday, setFormData, formData),
    }),
    validate: (formData) =>
      !Array.isArray(formData?.selectedDays) ||
      formData.selectedDays.length === 0
        ? { selectedDays: "At least one day is required" }
        : {},
  }),
  Object.freeze<DisplayOnboardingStepConfig>({
    id: "equipment",
    title: "EQUIPMENT",
    component: DisplayStep,
    getProps: (formData, setFormData) => ({
      list: ["full gym", "home gym (basic equipment)", "bodyweight"],
      item: "equipment",
      formData,
      handleClick: (option) =>
        setFormData((prev) => ({
          ...prev,
          equipment: option,
        })),
    }),
    validate: (formData) =>
      !formData?.equipment ? { equipment: "Equipment is required" } : {},
  }),
  Object.freeze<SliderOnboardingStepConfig>({
    id: "duration",
    title: "DURATION",
    component: SliderStep,
    getProps: (formData, setFormData) => ({
      value: formData.duration,
      handleChange: (e) =>
        setFormData((prev) => ({
          ...prev,
          duration: parseInt(e.target.value, 10),
        })),
      label: "Workout Duration",
      options: { min: 15, max: 120, step: 1, unit: "min" },
    }),
    validate: (formData) =>
      typeof formData?.duration !== "number" ||
      !Number.isFinite(formData.duration) ||
      formData.duration <= 0
        ? { duration: "Duration is required" }
        : {},
  }),
  Object.freeze<SliderOnboardingStepConfig>({
    id: "weeks",
    title: "WEEKS",
    component: SliderStep,
    getProps: (formData, setFormData) => ({
      value: formData.weeks,
      handleChange: (e) =>
        setFormData((prev) => ({
          ...prev,
          weeks: parseInt(e.target.value, 10),
        })),
      label: "Program Weeks",
      options: { min: 2, max: 16, step: 1, unit: "weeks" },
    }),
    validate: (formData) =>
      typeof formData?.weeks !== "number" ||
      !Number.isFinite(formData.weeks) ||
      formData.weeks <= 0
        ? { weeks: "Weeks is required" }
        : {},
  }),
  Object.freeze<InputOnboardingStepConfig>({
    id: "exclusions",
    title: "CONSTRAINTS/INJURIES (optional)",
    component: InputStep,
    getProps: (formData, setFormData) => ({
      value: formData.exclusions,
      handleChange: (e) =>
        setFormData((prev) => ({
          ...prev,
          exclusions: e.target.value,
        })),
      label: "Constraints",
      placeholder: "e.g. knee pain, back injury",
    }),
    validate: () => ({}),
  }),
  Object.freeze<InputOnboardingStepConfig>({
    id: "priorities",
    title: "PRIORITIES/FOCUS (optional)",
    component: InputStep,
    getProps: (formData, setFormData) => ({
      value: formData.priorities,
      handleChange: (e) =>
        setFormData((prev) => ({
          ...prev,
          priorities: e.target.value,
        })),
      label: "Priorities",
      placeholder: "e.g. legs, back, chest",
    }),
    validate: () => ({}),
  }),
]);

export const TOTAL_STEPS: number = ONBOARDING_STEPS.length;

export function getStepConfig(step: number): OnboardingStepConfig {
  const numericStep = Number.isInteger(step) ? step : 1;
  const clampedIndex = Math.min(
    Math.max(numericStep - 1, 0),
    ONBOARDING_STEPS.length - 1
  );
  return ONBOARDING_STEPS[clampedIndex];
}

export function validateStep(
  step: number,
  formData: Partial<ProfileFormData> | null | undefined
): OnboardingStepErrors {
  const stepConfig = getStepConfig(step);
  const errors = stepConfig.validate(formData);
  return errors && typeof errors === "object" ? errors : {};
}

export function advanceStep(
  step: number,
  formData: Partial<ProfileFormData> | null | undefined,
  setStep: Dispatch<SetStateAction<number>>,
  setErrors: Dispatch<SetStateAction<OnboardingStepErrors>>
): boolean {
  const stepErrors = validateStep(step, formData);
  const hasErrors = Object.values(stepErrors).some(Boolean);

  if (hasErrors) {
    setErrors(stepErrors);
    return false;
  }

  setErrors({});
  setStep((prevStep) => Math.min(TOTAL_STEPS, prevStep + 1));
  return true;
}
