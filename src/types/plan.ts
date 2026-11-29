export interface Exercise {
  name: string;
  sets: number | string;
  reps: string;
  rest: string;
  restSeconds?: number;
  notes?: string;
  alternatives?: string[];
}

export interface PlanDay {
  dayNumber?: number;
  dayName: string;
  focus: string;
  exercises: Exercise[];
}

export interface PlanWeek {
  weekNumber: number;
  description?: string;
  coachNotes?: string;
  schedule: PlanDay[];
}

export interface WorkoutPlan {
  programName: string;
  description?: string;
  totalWeeks: number;
  weeks: PlanWeek[];
}

export interface NextWeekPlanResult {
  programName?: string;
  description?: string;
  weeks: PlanWeek[];
}
