export type Weekday =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export type FitnessGoal = "build muscle" | "lose weight" | "gain strength";

export type ExperienceLevel = "beginner" | "intermediate" | "advanced";

export type EquipmentOption =
  | "full gym"
  | "home gym (basic equipment)"
  | "bodyweight";

export type ProfileTextInput = string | string[] | null | undefined;

export interface UserProfile {
  goal: string;
  level: string;
  selectedDays: string[];
  equipment: string;
  duration?: number;
  weeks?: number;
  exclusions?: ProfileTextInput;
  priorities?: ProfileTextInput;
}

export interface ProfileFormData {
  goal: string;
  level: string;
  selectedDays: Weekday[];
  equipment: string;
  duration: number;
  weeks: number;
  exclusions: string;
  priorities: string;
}

export interface InitialPlanInput {
  goal: string;
  level: string;
  selectedDays: string[];
  equipment: string;
  duration: number;
  weeks: number;
  exclusions?: ProfileTextInput;
  priorities?: ProfileTextInput;
}
