import { existsSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import * as promptsMod from "../../api/_prompts";
import { normalizeProfileText as sharedNormalizeProfileText } from "../../src/shared/normalizeProfileText";
import type { GenerateWeekLastWeekSummary } from "../../src/types/api";

interface PromptFormattersModule {
  DEFAULT_DURATION_MINUTES: number;
  NO_RECENT_WORKOUTS_TEXT: string;
  normalizeProfileText: (value: unknown) => string;
  resolveDurationMinutes: (rawDuration: unknown) => number;
  formatRecentWorkouts: (recentWorkouts: unknown) => string;
  formatPreviousWeekSummary: (lastWeek: GenerateWeekLastWeekSummary) => string;
  getEquipmentInstruction: (equipment: string) => string;
  getGoalInstruction: (goal: string) => string;
}

const PROMPT_FORMATTERS_PATH = "../../api/_promptFormatters";
let formattersMod: PromptFormattersModule | null = null;

beforeAll(async () => {
  if (!existsSync(new URL("../../api/_promptFormatters.ts", import.meta.url))) {
    formattersMod = null;
    return;
  }
  try {
    formattersMod = (await import(PROMPT_FORMATTERS_PATH)) as PromptFormattersModule;
  } catch {
    formattersMod = null;
  }
});

function getFormatters(): PromptFormattersModule {
  expect(formattersMod, "api/_promptFormatters.ts must exist").not.toBeNull();
  return formattersMod as PromptFormattersModule;
}

describe("api/_promptFormatters", () => {
  it("exports constants and shares function references with src/shared and api/_prompts", () => {
    const mod = getFormatters();
    expect(mod.DEFAULT_DURATION_MINUTES).toBe(60);
    expect(mod.NO_RECENT_WORKOUTS_TEXT).toBe(
      "No logs recorded yet (assume standard progression)."
    );
    expect(mod.normalizeProfileText).toBe(sharedNormalizeProfileText);
    expect(mod.normalizeProfileText).toBe(promptsMod.normalizeProfileText);
    expect(mod.resolveDurationMinutes).toBe(promptsMod.resolveDurationMinutes);
    expect(mod.formatRecentWorkouts).toBe(promptsMod.formatRecentWorkouts);
  });

  it("resolves valid numeric/string durations with rounding and falls back to 60 for invalid inputs", () => {
    const { resolveDurationMinutes } = getFormatters();

    for (const [raw, expected] of [
      [30, 30],
      [45.6, 46],
      ["45", 45],
      [" 90.2 ", 90],
    ] as const) {
      expect(resolveDurationMinutes(raw)).toBe(expected);
    }

    for (const invalid of [
      undefined,
      null,
      0,
      0.4,
      -15,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      "",
      "   ",
      "invalid",
      true,
      false,
      {},
      [45],
    ]) {
      expect(resolveDurationMinutes(invalid)).toBe(60);
    }
  });

  it("formats recentWorkouts for empty, flat, legacy nested, bad duration, and last-10 truncation", () => {
    const { formatRecentWorkouts, NO_RECENT_WORKOUTS_TEXT } = getFormatters();

    for (const empty of [null, undefined, [], [null, "bad", 42, []]]) {
      expect(formatRecentWorkouts(empty)).toBe(NO_RECENT_WORKOUTS_TEXT);
    }

    expect(
      formatRecentWorkouts([
        { focus: "  Push  ", logs: [{ name: "Bench" }, { name: "Dips" }], duration: 2700 },
        { workout: { focus: " Pull " }, logs: [{ name: "Row" }], duration: 1850 },
        { focus: "   ", logs: null, duration: -10 },
        { duration: Number.NaN },
      ])
    ).toBe(
      [
        "Push: 2 exercises completed. Duration: 45 minutes.",
        "Pull: 1 exercises completed. Duration: 30 minutes.",
        "Workout: 0 exercises completed. Duration: 0 minutes.",
        "Workout: 0 exercises completed. Duration: 0 minutes.",
      ].join("\n")
    );

    const twelveLogs = Array.from({ length: 12 }, (_, idx) => ({
      focus: `Session ${idx + 1}`,
      logs: [{ name: "Ex" }],
      duration: 600,
    }));
    const lines = formatRecentWorkouts(twelveLogs).split("\n");
    expect(lines).toHaveLength(10);
    expect(lines[0]).toBe("Session 3: 1 exercises completed. Duration: 10 minutes.");
    expect(lines[9]).toBe("Session 12: 1 exercises completed. Duration: 10 minutes.");
  });

  it("formats previous week summary as JSON with day, focus, and exercise names", () => {
    const { formatPreviousWeekSummary } = getFormatters();
    const summary = formatPreviousWeekSummary({
      weekNumber: 2,
      schedule: [
        {
          dayNumber: 1,
          dayName: "Monday",
          focus: "Push",
          exercises: [{ name: "Bench Press" }, { name: "Overhead Press" }],
        },
        {
          dayName: "Thursday",
          focus: "Pull",
          exercises: [{ name: "Barbell Row" }],
        },
      ],
    });

    expect(summary).toBe(
      JSON.stringify([
        { day: "Monday", focus: "Push", exercises: ["Bench Press", "Overhead Press"] },
        { day: "Thursday", focus: "Pull", exercises: ["Barbell Row"] },
      ])
    );
  });

  it.each<[string, string]>([
    [
      "  Full Gym ",
      "Use a full gym with a wide range of equipment to perform a variety of exercises.",
    ],
    [
      "Home Gym (Basic Equipment)",
      "Use basic equipment at home, such as dumbbells, resistance bands, and a mat.",
    ],
    ["BODYWEIGHT", "Use only bodyweight exercises to perform a variety of exercises."],
    ["Kettlebells only", "Use only the user's available equipment: Kettlebells only."],
  ])("maps equipment %j to expected instruction", (equipment, expected) => {
    expect(getFormatters().getEquipmentInstruction(equipment)).toBe(expected);
  });

  it.each<[string, string]>([
    [
      "  Build Muscle ",
      "Focus on higher reps (8-12), moderate weights, and shorter rest periods (2-3m) to build muscle.",
    ],
    [
      "lose weight",
      "Focus on metabolic conditioning, high reps (12-15+), circuit training or supersets, and short rest periods (1-2m) to keep heart rate up.",
    ],
    [
      "GAIN STRENGTH",
      "Focus on lower reps (4-6), heavy weights, and longer rest periods (3-5m) to maximize strength.",
    ],
    [
      "Athletic Power",
      "Tailor reps, intensity, and rest periods specifically to achieve: Athletic Power.",
    ],
  ])("maps goal %j to expected instruction", (goal, expected) => {
    expect(getFormatters().getGoalInstruction(goal)).toBe(expected);
  });
});
