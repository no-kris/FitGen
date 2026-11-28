import DisplayStep from "../../../components/ui/DisplayStep";
import SliderStep from "../../../components/ui/SliderStep";
import InputStep from "../../../components/ui/InputStep";
import toggleDay from "./toggleDay";

export const ONBOARDING_STEPS = Object.freeze([
  Object.freeze({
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
  Object.freeze({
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
  Object.freeze({
    id: "selectedDays",
    title: "SCHEDULE",
    component: DisplayStep,
    getProps: (formData, setFormData) => ({
      list: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      item: "selectedDays",
      formData,
      handleClick: (day) => toggleDay(day, setFormData, formData),
    }),
    validate: (formData) =>
      !Array.isArray(formData?.selectedDays) ||
      formData.selectedDays.length === 0
        ? { selectedDays: "At least one day is required" }
        : {},
  }),
  Object.freeze({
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
  Object.freeze({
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
  Object.freeze({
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
  Object.freeze({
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
  Object.freeze({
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

export const TOTAL_STEPS = ONBOARDING_STEPS.length;

export function getStepConfig(step) {
  const numericStep = Number.isInteger(step) ? step : 1;
  const clampedIndex = Math.min(
    Math.max(numericStep - 1, 0),
    ONBOARDING_STEPS.length - 1
  );
  return ONBOARDING_STEPS[clampedIndex];
}

export function validateStep(step, formData) {
  const stepConfig = getStepConfig(step);
  const errors = stepConfig.validate(formData);
  return errors && typeof errors === "object" ? errors : {};
}

export function advanceStep(step, formData, setStep, setErrors) {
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
