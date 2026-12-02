import { beforeAll, describe, expect, it } from "vitest";

const validationUrl = new URL("./validation.js", import.meta.url).href;
let validationMod = null;

beforeAll(async () => {
  try {
    validationMod = await import(/* @vite-ignore */ validationUrl);
  } catch {
    validationMod = null;
  }
});

function getValidation() {
  expect(validationMod, "src/shared/validation.js must exist").not.toBeNull();
  return validationMod;
}

describe("src/shared/validation — isPlainObject", () => {
  it.each([
    ["empty object literal", {}],
    ["populated object literal", { a: 1 }],
    ["null-prototype object", Object.create(null)],
  ])("returns true for %s", (label, input) => {
    const { isPlainObject } = getValidation();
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
    const { isPlainObject } = getValidation();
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
    const { normalizeWeekday } = getValidation();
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
    const { normalizeWeekday } = getValidation();
    expect(normalizeWeekday(input)).toBeNull();
  });
});
