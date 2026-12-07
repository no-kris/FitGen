import { existsSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Weekday } from "../../src/shared/validation";
import type { Exercise, PlanDay, PlanWeek } from "../../src/types/plan";

type PlanValidationMode = "initial" | "week";
type ValidatePlanOptionsResult =
  | { ok: false; errors: string[] }
  | {
      ok: true;
      mode: PlanValidationMode;
      selectedDaysSet: Set<Weekday> | null;
      expectedWeekNumber: number | undefined;
      expectedTotalWeeks: number | undefined;
    };

interface SanitizedExercise extends Exercise {
  sets: number;
  restSeconds: number;
  notes: string;
  alternatives: string[];
}
interface SanitizedPlanDay extends PlanDay {
  dayNumber: number;
  exercises: SanitizedExercise[];
}
interface SanitizedPlanWeek extends PlanWeek {
  description: string;
  coachNotes: string;
  schedule: SanitizedPlanDay[];
}
interface WeekValidationContext {
  selectedDaysSet: Set<Weekday> | null;
  expectedWeekNumber: number | undefined;
}

interface ValidatePlanOptionsModule {
  parsePositiveInt: (value: unknown) => number | null;
  sanitizeOptionalString: (value: unknown) => string;
  validatePlanOptions: (options: unknown) => ValidatePlanOptionsResult;
}
interface ValidatePlanWeekModule {
  validateExercise: (raw: unknown, path: string, errors: string[]) => SanitizedExercise | null;
  validateWeek: (
    raw: unknown,
    weekIndex: number,
    context: WeekValidationContext,
    errors: string[]
  ) => SanitizedPlanWeek | null;
}

const OPTIONS_PATH = "../../api/_validatePlanOptions";
const WEEK_PATH = "../../api/_validatePlanWeek";
let optionsMod: ValidatePlanOptionsModule | null = null;
let weekMod: ValidatePlanWeekModule | null = null;

beforeAll(async () => {
  if (existsSync(new URL("../../api/_validatePlanOptions.ts", import.meta.url))) {
    try {
      optionsMod = (await import(OPTIONS_PATH)) as ValidatePlanOptionsModule;
    } catch {
      optionsMod = null;
    }
  }
  if (existsSync(new URL("../../api/_validatePlanWeek.ts", import.meta.url))) {
    try {
      weekMod = (await import(WEEK_PATH)) as ValidatePlanWeekModule;
    } catch {
      weekMod = null;
    }
  }
});

function getOptionsMod(): ValidatePlanOptionsModule {
  expect(optionsMod, "api/_validatePlanOptions.ts must exist").not.toBeNull();
  return optionsMod as ValidatePlanOptionsModule;
}

function getWeekMod(): ValidatePlanWeekModule {
  expect(weekMod, "api/_validatePlanWeek.ts must exist").not.toBeNull();
  return weekMod as ValidatePlanWeekModule;
}

describe("api/_validatePlanOptions", () => {
  it("parses positive ints and sanitizes optional strings", () => {
    const { parsePositiveInt, sanitizeOptionalString } = getOptionsMod();

    for (const [input, expected] of [[1, 1], [42, 42], ["1", 1], [" 12 ", 12]] as const) {
      expect(parsePositiveInt(input)).toBe(expected);
    }
    for (const bad of [0, -1, 1.5, "0", "-3", "2.5", "12px", "", null, undefined, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
      expect(parsePositiveInt(bad)).toBeNull();
    }

    expect(sanitizeOptionalString("  Keep 2 RIR  ")).toBe("Keep 2 RIR");
    for (const nonString of [null, undefined, 123, {}, []]) {
      expect(sanitizeOptionalString(nonString)).toBe("");
    }
  });

  it("validates default, week, and canonical selectedDays options", () => {
    const { validatePlanOptions } = getOptionsMod();
    expect(validatePlanOptions(undefined)).toEqual({
      ok: true,
      mode: "initial",
      selectedDaysSet: null,
      expectedWeekNumber: undefined,
      expectedTotalWeeks: undefined,
    });

    const weekRes = validatePlanOptions({
      mode: "week",
      selectedDays: ["mon", "  FRI. "],
      expectedWeekNumber: 2,
      expectedTotalWeeks: 6,
    });
    expect(weekRes.ok).toBe(true);
    if (weekRes.ok) {
      expect(weekRes.mode).toBe("week");
      expect(weekRes.selectedDaysSet).toEqual(new Set(["Monday", "Friday"]));
      expect(weekRes.expectedWeekNumber).toBe(2);
      expect(weekRes.expectedTotalWeeks).toBe(6);
    }
  });

  it("fails immediately on non-object options and collects all invalid option errors in one pass", () => {
    const { validatePlanOptions } = getOptionsMod();
    for (const badOpts of [null, [], "week", 42]) {
      expect(validatePlanOptions(badOpts)).toEqual({ ok: false, errors: ["options: must be a plain object"] });
    }
    expect(validatePlanOptions({ selectedDays: [] })).toEqual({
      ok: false,
      errors: ["selectedDays: must be a non-empty array of valid weekday names"],
    });
    expect(validatePlanOptions({ selectedDays: ["__proto__", "constructor"] })).toEqual({
      ok: false,
      errors: ["selectedDays[0]: must be a valid weekday name", "selectedDays[1]: must be a valid weekday name"],
    });
    expect(
      validatePlanOptions({ mode: "full", selectedDays: ["Monday", "Funday"], expectedWeekNumber: 0, expectedTotalWeeks: 1.5 })
    ).toEqual({
      ok: false,
      errors: [
        'mode: must be "initial" or "week"',
        "selectedDays[1]: must be a valid weekday name",
        "expectedWeekNumber: must be a positive integer (>= 1)",
        "expectedTotalWeeks: must be a positive integer (>= 1)",
      ],
    });
  });
});

describe("api/_validatePlanWeek", () => {
  it("validates and sanitizes exercises including reps, sets, rest precedence, and alternatives", () => {
    const { validateExercise } = getWeekMod();

    const nonObjErrors: string[] = [];
    expect(validateExercise(null, "ex", nonObjErrors)).toBeNull();
    expect(nonObjErrors).toEqual(["ex: must be a plain object"]);

    const okErrors: string[] = [];
    expect(
      validateExercise(
        {
          name: "  Barbell Squat  ",
          sets: "3-4",
          reps: 10,
          restSeconds: 75,
          rest: "120s",
          notes: "  Brace core ",
          alternatives: ["  barbell squat ", "Goblet Squat", "goblet squat", "", 42, "  Front Squat "],
        },
        "weeks[0].schedule[0].exercises[0]",
        okErrors
      )
    ).toEqual({
      name: "Barbell Squat",
      sets: 4,
      reps: "10",
      restSeconds: 75,
      rest: "75s",
      notes: "Brace core",
      alternatives: ["Goblet Squat", "Front Squat"],
    });
    expect(validateExercise({ name: "Row", sets: 3, reps: "8-12", restSeconds: "bad", rest: "2-3m" }, "ex", okErrors)).toMatchObject({ restSeconds: 180, rest: "180s" });
    expect(validateExercise({ name: "Curl", sets: 3, reps: "12" }, "ex", okErrors)).toMatchObject({ restSeconds: 90, rest: "90s", notes: "", alternatives: [] });
    expect(okErrors).toEqual([]);

    const badErrors: string[] = [];
    validateExercise({ name: "  ", sets: 3, reps: 0 }, "ex", badErrors);
    expect(badErrors).toEqual([
      "ex.name: must be a non-empty string",
      "ex.reps: must be a non-empty string or positive number",
    ]);
  });

  it("validates weeks, enforces selectedDays/uniqueness/weekNumber, and normalizes dayNumber", () => {
    const { validateWeek } = getWeekMod();
    const ex = { name: "Bench Press", sets: 3, reps: "8-10" };

    const nullErrors: string[] = [];
    expect(validateWeek(null, 0, { selectedDaysSet: null, expectedWeekNumber: undefined }, nullErrors)).toBeNull();
    expect(nullErrors).toEqual(["weeks[0]: must be a plain object"]);

    const emptySchedErrors: string[] = [];
    expect(validateWeek({ weekNumber: 1, schedule: [] }, 0, { selectedDaysSet: null, expectedWeekNumber: 2 }, emptySchedErrors)).toBeNull();
    expect(emptySchedErrors).toEqual([
      "weeks[0].weekNumber: expected 2, received 1",
      "weeks[0].schedule: must be a non-empty array",
    ]);

    const okErrors: string[] = [];
    const preserved = validateWeek(
      {
        weekNumber: 2,
        description: "  Block 2 ",
        coachNotes: "  Add 2.5kg ",
        schedule: [
          { dayNumber: 1, dayName: "mon", focus: "Push", exercises: [ex] },
          { dayNumber: 4, dayName: "thu", focus: "Pull", exercises: [ex] },
        ],
      },
      0,
      { selectedDaysSet: new Set<Weekday>(["Monday", "Thursday"]), expectedWeekNumber: 2 },
      okErrors
    );
    expect(okErrors).toEqual([]);
    expect(preserved?.schedule.map((d) => [d.dayNumber, d.dayName])).toEqual([[1, "Monday"], [4, "Thursday"]]);

    const reindexed = validateWeek(
      {
        weekNumber: 1,
        schedule: [
          { dayNumber: 1, dayName: "Monday", focus: "Push", exercises: [ex] },
          { dayNumber: 1, dayName: "Wednesday", focus: "Pull", exercises: [ex] },
        ],
      },
      0,
      { selectedDaysSet: null, expectedWeekNumber: undefined },
      okErrors
    );
    expect(reindexed?.schedule.map((d) => d.dayNumber)).toEqual([1, 2]);

    const invalidErrors: string[] = [];
    validateWeek(
      {
        weekNumber: 0,
        schedule: [
          { dayName: "Tuesday", focus: " ", exercises: [] },
          { dayName: "tues", focus: "Legs", exercises: [ex] },
        ],
      },
      0,
      { selectedDaysSet: new Set<Weekday>(["Monday"]), expectedWeekNumber: undefined },
      invalidErrors
    );
    expect(invalidErrors).toEqual([
      "weeks[0].weekNumber: must be a positive integer (>= 1)",
      'weeks[0].schedule[0].dayName: "Tuesday" is not in selectedDays',
      "weeks[0].schedule[0].focus: must be a non-empty string",
      "weeks[0].schedule[0].exercises: must be a non-empty array",
      'weeks[0].schedule[1].dayName: "Tuesday" is not in selectedDays',
      'weeks[0].schedule[1].dayName: duplicate day "Tuesday"',
    ]);
  });
});
