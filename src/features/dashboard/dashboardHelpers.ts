import type { PlanDay } from "../../types";

export interface WorkoutCompletionRecord {
  weekNumber?: number;
  dayName?: string;
  dayNumber?: number | null;
  workout?: {
    weekNumber?: number;
    dayName?: string;
    dayNumber?: number | null;
  } | null;
}

export interface DashboardSelection {
  weekIndex: number;
  dayIndex: number | null;
  forWeeksLength: number;
}

export interface ResolvedDashboardSelection {
  activeWeekIndex: number;
  activeDayIndex: number | null;
}

export function isDayCompleted(
  workouts: readonly WorkoutCompletionRecord[] | null | undefined,
  weekNumber: number,
  day: Pick<PlanDay, "dayName" | "dayNumber">
): boolean {
  if (!Array.isArray(workouts) || workouts.length === 0) {
    return false;
  }

  return workouts.some((entry) => {
    const entryWeek = entry?.weekNumber ?? entry?.workout?.weekNumber;
    if (entryWeek !== weekNumber) {
      return false;
    }

    const entryDayName = entry?.dayName ?? entry?.workout?.dayName;
    if (entryDayName != null && day.dayName != null) {
      return entryDayName === day.dayName;
    }

    const entryDayNumber = entry?.dayNumber ?? entry?.workout?.dayNumber;
    return entryDayNumber != null && entryDayNumber === day.dayNumber;
  });
}

export function resolveDashboardSelection(
  selection: DashboardSelection | null,
  weeksLength: number
): ResolvedDashboardSelection {
  if (weeksLength <= 0) {
    return { activeWeekIndex: 0, activeDayIndex: null };
  }

  if (selection === null) {
    return { activeWeekIndex: weeksLength - 1, activeDayIndex: null };
  }

  if (weeksLength > selection.forWeeksLength) {
    return { activeWeekIndex: weeksLength - 1, activeDayIndex: null };
  }

  if (selection.weekIndex < 0 || selection.weekIndex >= weeksLength) {
    return { activeWeekIndex: weeksLength - 1, activeDayIndex: null };
  }

  return {
    activeWeekIndex: selection.weekIndex,
    activeDayIndex: selection.dayIndex,
  };
}
