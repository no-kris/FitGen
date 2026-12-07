import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isPlainObject, normalizeWeekday } from "./validation";

describe("src/shared/validation — migration", () => {
  it("migrates src/shared/validation.js to src/shared/validation.ts", () => {
    expect(existsSync(new URL("./validation.ts", import.meta.url))).toBe(true);
    expect(existsSync(new URL("./validation.js", import.meta.url))).toBe(false);
  });
});

describe("src/shared/validation — isPlainObject", () => {
  it.each([
    ["empty object literal", {}],
    ["populated object literal", { a: 1 }],
    ["null-prototype object", Object.create(null)],
  ])("returns true for %s", (label, input) => {
    expect(isPlainObject(input), label).toBe(true);
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["array", []],
    ["string", ""],
    ["number", 0],
    ["boolean", true],
    ["function", () => {}],
  ])("returns false for %s", (label, input) => {
    expect(isPlainObject(input), label).toBe(false);
  });
});

describe("src/shared/validation — normalizeWeekday", () => {
  it.each([
    [" mon. ", "Monday"],
    ["MONDAY", "Monday"],
    ["tue.", "Tuesday"],
    ["  Tues  ", "Tuesday"],
    ["Tuesday", "Tuesday"],
    ["WED", "Wednesday"],
    ["weds.", "Wednesday"],
    ["wednesday", "Wednesday"],
    ["thu", "Thursday"],
    ["Thur.", "Thursday"],
    ["THURS", "Thursday"],
    ["Thursday", "Thursday"],
    [" fri ", "Friday"],
    ["FRIDAY.", "Friday"],
    ["sat.", "Saturday"],
    ["Saturday", "Saturday"],
    ["Sun", "Sunday"],
    ["  sunday  ", "Sunday"],
  ])("normalizes %j to %s", (input, expected) => {
    expect(normalizeWeekday(input)).toBe(expected);
  });

  it.each([
    ["mon.."],
    ["Funday"],
    [""],
    ["   "],
    ["constructor"],
    ["__proto__"],
    ["toString"],
    [null],
    [undefined],
    [42],
    [{}],
  ])("returns null for invalid input %j", (input) => {
    expect(normalizeWeekday(input)).toBeNull();
  });
});
