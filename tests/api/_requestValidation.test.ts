import { existsSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import * as requestValidationMod from "../../api/_requestValidation";
import type { Weekday } from "../../src/shared/validation";
import type { GenerateWeekLastWeekSummary, GenerateWeekProfilePayload } from "../../src/types/api";

type ValidationResult<T> = { ok: true; data: T } | { ok: false; errors: string[] };

interface NormalizedGenerateWeekProfile extends GenerateWeekProfilePayload {
  selectedDays: Weekday[];
  duration: number;
}
interface NormalizedGenerateWeekBody {
  profile: NormalizedGenerateWeekProfile;
  programName: string;
  lastWeek: GenerateWeekLastWeekSummary;
  recentWorkouts: Record<string, unknown>[];
  feedback: string;
}

interface RequestFieldValidatorsModule {
  validateRequiredString: (v: unknown, path: string, max: number, errors: string[]) => string;
  validateOptionalTrimmedString: (v: unknown, path: string, max: number, errors: string[]) => string;
  validateSelectedDays: (v: unknown, path: string, errors: string[]) => Weekday[];
  validateDuration: (v: unknown, errors: string[]) => number;
  validateWeeks: (v: unknown, errors: string[]) => number;
  validateStrictOptionalProfileText: (v: unknown, path: string, errors: string[]) => string;
  validateLenientOptionalProfileText: (v: unknown, path: string, errors: string[]) => string;
}
interface ValidateGenerateWeekBodyModule {
  validateGenerateWeekBody: (body: unknown) => ValidationResult<NormalizedGenerateWeekBody>;
}
interface InputLimitsModule {
  MAX_TEXT_INPUT_LENGTH: number;
}

const FIELD_VALIDATORS_PATH = "../../api/_requestFieldValidators";
const WEEK_BODY_PATH = "../../api/_validateGenerateWeekBody";
const INPUT_LIMITS_PATH = "../../src/shared/inputLimits";
let fieldsMod: RequestFieldValidatorsModule | null = null;
let weekBodyMod: ValidateGenerateWeekBodyModule | null = null;
let inputLimitsMod: InputLimitsModule | null = null;

beforeAll(async () => {
  if (existsSync(new URL("../../api/_requestFieldValidators.ts", import.meta.url))) {
    try {
      fieldsMod = (await import(FIELD_VALIDATORS_PATH)) as RequestFieldValidatorsModule;
    } catch {
      fieldsMod = null;
    }
  }
  if (existsSync(new URL("../../api/_validateGenerateWeekBody.ts", import.meta.url))) {
    try {
      weekBodyMod = (await import(WEEK_BODY_PATH)) as ValidateGenerateWeekBodyModule;
    } catch {
      weekBodyMod = null;
    }
  }
  if (existsSync(new URL("../../src/shared/inputLimits.ts", import.meta.url))) {
    try {
      inputLimitsMod = (await import(INPUT_LIMITS_PATH)) as InputLimitsModule;
    } catch {
      inputLimitsMod = null;
    }
  }
});

function getFieldsMod(): RequestFieldValidatorsModule {
  expect(fieldsMod, "api/_requestFieldValidators.ts must exist").not.toBeNull();
  return fieldsMod as RequestFieldValidatorsModule;
}

function getWeekBodyMod(): ValidateGenerateWeekBodyModule {
  expect(weekBodyMod, "api/_validateGenerateWeekBody.ts must exist").not.toBeNull();
  return weekBodyMod as ValidateGenerateWeekBodyModule;
}

function getInputLimitsMod(): InputLimitsModule {
  expect(inputLimitsMod, "src/shared/inputLimits.ts must exist").not.toBeNull();
  return inputLimitsMod as InputLimitsModule;
}

function makeValidWeekBody(overrides: Record<string, unknown> = {}) {
  return {
    profile: {
      goal: "  build muscle ",
      level: " intermediate ",
      equipment: " full gym ",
      selectedDays: ["fri", "Monday", "FRIDAY"],
      duration: "45",
      exclusions: ["  knee pain ", "none"],
      priorities: " upper chest ",
    },
    programName: "  Hypertrophy Block ",
    lastWeek: {
      weekNumber: 2,
      schedule: [
        { dayNumber: 1, dayName: "  Monday ", focus: " Push ", exercises: [{ name: "  Bench Press " }] },
        { dayNumber: 1.5, dayName: "Friday", focus: "Pull", exercises: [{ name: "Row" }] },
      ],
    },
    recentWorkouts: [{ focus: "Push", duration: 2400 }],
    feedback: "  Felt strong ",
    ...overrides,
  };
}

describe("api/_requestValidation migration & re-exports", () => {
  it("migrates api/_requestValidation.js to split .ts modules and shares validateGenerateWeekBody", () => {
    expect(existsSync(new URL("../../api/_requestValidation.ts", import.meta.url))).toBe(true);
    expect(existsSync(new URL("../../api/_requestFieldValidators.ts", import.meta.url))).toBe(true);
    expect(existsSync(new URL("../../api/_validateGenerateWeekBody.ts", import.meta.url))).toBe(true);
    expect(existsSync(new URL("../../api/_requestValidation.js", import.meta.url))).toBe(false);
    expect(requestValidationMod.validateGenerateWeekBody).toBe(getWeekBodyMod().validateGenerateWeekBody);
  });
});

describe("api/_requestFieldValidators", () => {
  it("validates required and optional trimmed strings", () => {
    const { validateRequiredString, validateOptionalTrimmedString } = getFieldsMod();
    const errors: string[] = [];

    expect(validateRequiredString("  Push  ", "focus", 10, errors)).toBe("Push");
    expect(validateRequiredString(123, "focus", 10, errors)).toBe("");
    expect(validateRequiredString("   ", "focus", 10, errors)).toBe("");
    expect(validateRequiredString("12345678901", "focus", 10, errors)).toBe("");

    expect(validateOptionalTrimmedString(undefined, "note", 5, errors)).toBe("");
    expect(validateOptionalTrimmedString(null, "note", 5, errors)).toBe("");
    expect(validateOptionalTrimmedString("  hi ", "note", 5, errors)).toBe("hi");
    expect(validateOptionalTrimmedString(42, "note", 5, errors)).toBe("");
    expect(validateOptionalTrimmedString("123456", "note", 5, errors)).toBe("");

    expect(errors).toEqual([
      "focus: must be a non-empty string",
      "focus: must be between 1 and 10 characters",
      "focus: must be between 1 and 10 characters",
      "note: must be a string of at most 5 characters",
      "note: must be a string of at most 5 characters",
    ]);
  });

  it("canonicalizes and deduplicates selectedDays while rejecting bounds and prototype keys", () => {
    const { validateSelectedDays } = getFieldsMod();
    const okErrors: string[] = [];
    expect(validateSelectedDays(["fri", "Mon", "FRIDAY"], "selectedDays", okErrors)).toEqual(["Friday", "Monday"]);
    expect(okErrors).toEqual([]);

    const badErrors: string[] = [];
    expect(validateSelectedDays([], "selectedDays", badErrors)).toEqual([]);
    expect(validateSelectedDays(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Mon"], "selectedDays", badErrors)).toEqual([]);
    expect(validateSelectedDays(["Funday", "__proto__", "constructor"], "selectedDays", badErrors)).toEqual([]);
    expect(badErrors).toEqual([
      "selectedDays: must be an array with 1 to 7 weekday entries",
      "selectedDays: must be an array with 1 to 7 weekday entries",
      "selectedDays[0]: must be a valid weekday name",
      "selectedDays[1]: must be a valid weekday name",
      "selectedDays[2]: must be a valid weekday name",
    ]);
  });

  it("validates duration (10..240) and weeks (1..52) bounds and types", () => {
    const { validateDuration, validateWeeks } = getFieldsMod();
    const okErrors: string[] = [];
    expect([validateDuration(10, okErrors), validateDuration(240, okErrors), validateDuration(45.6, okErrors), validateDuration(" 60.4 ", okErrors)]).toEqual([10, 240, 46, 60]);
    expect([validateWeeks(1, okErrors), validateWeeks(52, okErrors), validateWeeks(" 8 ", okErrors)]).toEqual([1, 52, 8]);
    expect(okErrors).toEqual([]);

    for (const badDur of [9, 241, Number.NaN, Number.POSITIVE_INFINITY, "60m", "", true, null]) {
      const errs: string[] = [];
      expect(validateDuration(badDur, errs)).toBe(0);
      expect(errs).toEqual(["duration: must be a number between 10 and 240"]);
    }
    for (const badWeeks of [0, 53, 4.5, "4.5", "", true, null]) {
      const errs: string[] = [];
      expect(validateWeeks(badWeeks, errs)).toBe(0);
      expect(errs).toEqual(["weeks: must be an integer between 1 and 52"]);
    }
  });

  it("validates strict and lenient optional profile text", () => {
    const { validateStrictOptionalProfileText, validateLenientOptionalProfileText } = getFieldsMod();
    const { MAX_TEXT_INPUT_LENGTH } = getInputLimitsMod();
    const maxLenText = "a".repeat(MAX_TEXT_INPUT_LENGTH);
    const okErrors: string[] = [];
    expect(validateStrictOptionalProfileText(undefined, "exclusions", okErrors)).toBe("None");
    expect(validateStrictOptionalProfileText(null, "exclusions", okErrors)).toBe("None");
    expect(validateStrictOptionalProfileText(maxLenText, "exclusions", okErrors)).toBe(maxLenText);
    expect(validateStrictOptionalProfileText(["  Knee ", "none"], "exclusions", okErrors)).toBe("Knee");
    expect(validateLenientOptionalProfileText(maxLenText, "priorities", okErrors)).toBe(maxLenText);
    expect(validateLenientOptionalProfileText(["  Back "], "priorities", okErrors)).toBe("Back");
    expect(validateLenientOptionalProfileText(123, "priorities", okErrors)).toBe("None");
    expect(okErrors).toEqual([]);

    const badErrors: string[] = [];
    expect(validateStrictOptionalProfileText("a".repeat(MAX_TEXT_INPUT_LENGTH + 1), "exclusions", badErrors)).toBe("None");
    expect(validateStrictOptionalProfileText(Array(21).fill("x"), "exclusions", badErrors)).toBe("None");
    expect(validateStrictOptionalProfileText(["ok", 42, "b".repeat(101)], "exclusions", badErrors)).toBe("None");
    expect(validateStrictOptionalProfileText(123, "exclusions", badErrors)).toBe("None");
    expect(validateLenientOptionalProfileText("c".repeat(MAX_TEXT_INPUT_LENGTH + 1), "priorities", badErrors)).toBe("None");
    expect(badErrors).toEqual([
      `exclusions: must be at most ${MAX_TEXT_INPUT_LENGTH} characters`,
      "exclusions: must contain at most 20 items",
      "exclusions[1]: must be a string of at most 100 characters",
      "exclusions[2]: must be a string of at most 100 characters",
      "exclusions: must be a string or an array of strings",
      `priorities: must be at most ${MAX_TEXT_INPUT_LENGTH} characters`,
    ]);
  });
});

describe("validateGeneratePlanBody", () => {
  it("normalizes a valid payload, rejects non-objects, and collects multiple errors in one pass", () => {
    expect(
      requestValidationMod.validateGeneratePlanBody({
        goal: "  build muscle ",
        level: " beginner ",
        equipment: " full gym ",
        selectedDays: ["mon", "Wednesday", "MON"],
        duration: "45.6",
        weeks: " 6 ",
        exclusions: ["  Knee Pain ", "none"],
        priorities: [" Legs "],
      })
    ).toEqual({
      ok: true,
      data: {
        goal: "build muscle",
        level: "beginner",
        equipment: "full gym",
        selectedDays: ["Monday", "Wednesday"],
        duration: 46,
        weeks: 6,
        exclusions: "Knee Pain",
        priorities: "Legs",
      },
    });

    for (const nonObj of [null, [], "bad"]) {
      expect(requestValidationMod.validateGeneratePlanBody(nonObj)).toEqual({ ok: false, errors: ["body: must be a plain object"] });
    }
    const invalid = requestValidationMod.validateGeneratePlanBody({
      goal: "", level: 1, equipment: "", selectedDays: [], duration: 5, weeks: 0, exclusions: 123,
    });
    expect(invalid.ok).toBe(false);
    if (invalid.ok === false) expect(invalid.errors.length).toBeGreaterThanOrEqual(7);
  });
});

describe("validateGenerateWeekBody", () => {
  it("normalizes valid payloads, preserves only safe-integer dayNumber, and defaults optional fields", () => {
    const { validateGenerateWeekBody } = getWeekBodyMod();
    expect(validateGenerateWeekBody(makeValidWeekBody())).toEqual({
      ok: true,
      data: {
        profile: {
          goal: "build muscle", level: "intermediate", equipment: "full gym",
          selectedDays: ["Friday", "Monday"], duration: 45, exclusions: "knee pain", priorities: "upper chest",
        },
        programName: "Hypertrophy Block",
        lastWeek: {
          weekNumber: 2,
          schedule: [
            { dayNumber: 1, dayName: "Monday", focus: "Push", exercises: [{ name: "Bench Press" }] },
            { dayName: "Friday", focus: "Pull", exercises: [{ name: "Row" }] },
          ],
        },
        recentWorkouts: [{ focus: "Push", duration: 2400 }],
        feedback: "Felt strong",
      },
    });

    const minimal = validateGenerateWeekBody({
      profile: { goal: "gain strength", level: "advanced", equipment: "bodyweight", selectedDays: ["Tuesday"], duration: "invalid" },
      lastWeek: { weekNumber: 1, schedule: [{ dayName: "Tuesday", focus: "Full Body", exercises: [{ name: "Pull-Up" }] }] },
    });
    expect(minimal.ok).toBe(true);
    if (minimal.ok) {
      expect(minimal.data.profile).toMatchObject({ duration: 60, exclusions: "None", priorities: "None" });
      expect(minimal.data).toMatchObject({ programName: "", recentWorkouts: [], feedback: "" });
      expect("dayNumber" in minimal.data.lastWeek.schedule[0]).toBe(false);
    }

    const maxFeedback = validateGenerateWeekBody(makeValidWeekBody({ feedback: "f".repeat(1000) }));
    expect(maxFeedback.ok).toBe(true);
    if (maxFeedback.ok) {
      expect(maxFeedback.data.feedback).toHaveLength(1000);
    }
  });

  it("rejects non-objects, enforces payload bounds, and collects multiple errors in one pass", () => {
    const { validateGenerateWeekBody } = getWeekBodyMod();
    for (const nonObj of [null, []]) {
      expect(validateGenerateWeekBody(nonObj)).toEqual({ ok: false, errors: ["body: must be a plain object"] });
    }

    expect(
      validateGenerateWeekBody(
        makeValidWeekBody({
          programName: "p".repeat(201),
          lastWeek: { weekNumber: 101, schedule: [{ dayName: "Monday", focus: "Push", exercises: Array.from({ length: 31 }, (_, i) => ({ name: `Ex ${i}` })) }] },
          recentWorkouts: Array.from({ length: 51 }, () => ({ focus: "Push" })),
          feedback: "f".repeat(1001),
        })
      )
    ).toEqual({
      ok: false,
      errors: [
        "programName: must be a string of at most 200 characters",
        "lastWeek.weekNumber: must be an integer between 1 and 100",
        "lastWeek.schedule[0].exercises: must be an array with 1 to 30 exercises",
        "recentWorkouts: must be an array with at most 50 workout entries",
        "feedback: must be a string of at most 1000 characters",
      ],
    });

    expect(
      validateGenerateWeekBody({ profile: "bad", programName: 42, lastWeek: { weekNumber: 0, schedule: [] }, recentWorkouts: [null], feedback: 99 })
    ).toEqual({
      ok: false,
      errors: [
        "profile: must be a plain object",
        "programName: must be a string of at most 200 characters",
        "lastWeek.weekNumber: must be an integer between 1 and 100",
        "lastWeek.schedule: must be an array with 1 to 7 day entries",
        "recentWorkouts[0]: must be a plain object",
        "feedback: must be a string of at most 1000 characters",
      ],
    });
  });
});
