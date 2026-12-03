import { describe, it, expect } from "vitest";
import {
  isDayCompleted,
  resolveDashboardSelection,
  type DashboardSelection,
  type ResolvedDashboardSelection,
  type WorkoutCompletionRecord,
} from "./dashboardHelpers";

describe("isDayCompleted", () => {
  const monday = { dayNumber: 1, dayName: "Monday" };

  it.each<[string, readonly WorkoutCompletionRecord[] | null | undefined, number, boolean]>([
    ["matches flat workout by weekNumber and dayName", [{ weekNumber: 1, dayNumber: 1, dayName: "Monday" }], 1, true],
    ["returns false when weekNumber differs", [{ weekNumber: 2, dayNumber: 1, dayName: "Monday" }], 1, false],
    ["returns false when dayName differs even if dayNumber matches", [{ weekNumber: 1, dayNumber: 1, dayName: "Wednesday" }], 1, false],
    ["matches legacy nested workout.* by weekNumber and dayName", [{ workout: { weekNumber: 1, dayName: "Monday" } }], 1, true],
    ["falls back to flat dayNumber when dayName is absent", [{ weekNumber: 1, dayNumber: 1 }], 1, true],
    ["falls back to legacy nested dayNumber when dayName is absent", [{ workout: { weekNumber: 1, dayNumber: 1 } }], 1, true],
    ["returns false when dayNumber fallback does not match", [{ weekNumber: 1, dayNumber: 2 }], 1, false],
    ["returns false for empty workouts array", [], 1, false],
    ["returns false for null workouts", null, 1, false],
    ["returns false for undefined workouts", undefined, 1, false],
  ])("%s", (_label, workouts, weekNumber, expected) => {
    expect(isDayCompleted(workouts, weekNumber, monday)).toBe(expected);
  });
});

describe("resolveDashboardSelection", () => {
  it.each<[string, DashboardSelection | null, number, ResolvedDashboardSelection]>([
    ["returns week 0 and closed modal when weeksLength is 0", { weekIndex: 1, dayIndex: 0, forWeeksLength: 2 }, 0, { activeWeekIndex: 0, activeDayIndex: null }],
    ["returns week 0 and closed modal when weeksLength is negative", null, -1, { activeWeekIndex: 0, activeDayIndex: null }],
    ["defaults to newest week when selection is null", null, 3, { activeWeekIndex: 2, activeDayIndex: null }],
    ["preserves selected week and open modal when weeksLength is unchanged", { weekIndex: 0, dayIndex: 1, forWeeksLength: 3 }, 3, { activeWeekIndex: 0, activeDayIndex: 1 }],
    ["advances to newest week and closes modal when plan grows", { weekIndex: 0, dayIndex: 1, forWeeksLength: 2 }, 3, { activeWeekIndex: 2, activeDayIndex: null }],
    ["clamps out-of-bounds shrink to newest valid week and closes modal", { weekIndex: 2, dayIndex: 1, forWeeksLength: 3 }, 1, { activeWeekIndex: 0, activeDayIndex: null }],
    ["clamps negative weekIndex to newest valid week and closes modal", { weekIndex: -1, dayIndex: 0, forWeeksLength: 2 }, 2, { activeWeekIndex: 1, activeDayIndex: null }],
    ["keeps selected week and open modal on in-bounds shrink", { weekIndex: 0, dayIndex: 1, forWeeksLength: 3 }, 2, { activeWeekIndex: 0, activeDayIndex: 1 }],
  ])("%s", (_label, selection, weeksLength, expected) => {
    expect(resolveDashboardSelection(selection, weeksLength)).toEqual(expected);
  });
});
