import { beforeAll, describe, expect, it } from "vitest";

const sharedUrl = new URL("./parseRestSeconds.js", import.meta.url).href;
const utilsUrl = new URL("../utils/parseRestSeconds.js", import.meta.url).href;
let sharedMod = null;
let utilsMod = null;

beforeAll(async () => {
  try {
    sharedMod = await import(/* @vite-ignore */ sharedUrl);
  } catch {
    sharedMod = null;
  }
  try {
    utilsMod = await import(/* @vite-ignore */ utilsUrl);
  } catch {
    utilsMod = null;
  }
});

function getShared() {
  expect(
    sharedMod,
    "src/shared/parseRestSeconds.js must exist"
  ).not.toBeNull();
  return sharedMod;
}

const VALID_CASES = [
  [60, 60],
  [45.6, 46],
  ["60s", 60],
  ["2m", 120],
  ["1.5m", 90],
  ["2-3m", 180],
  ["90s-2m", 120],
  ["2m-90s", 120],
  ["1m 30s", 90],
  ["1:30", 90],
];

const INVALID_CASES = [
  [0],
  [-30],
  [0.4],
  [NaN],
  [Infinity],
  [""],
  ["0s"],
  ["0.4s"],
  ["0-0s"],
  ["0m 0s"],
  ["0:00"],
  ["1:60"],
  ["N/A"],
  ["2h"],
  [null],
  [undefined],
  [true],
  [{}],
];

describe("src/shared/parseRestSeconds", () => {
  it("exports DEFAULT_REST_SECONDS = 90 and identical default/named parseRestSeconds", () => {
    const mod = getShared();
    expect(mod.DEFAULT_REST_SECONDS).toBe(90);
    expect(mod.default).toBe(mod.parseRestSeconds);
  });

  it.each(VALID_CASES)(
    "parseStrictRestSeconds(%j) returns %i and parseRestSeconds matches",
    (input, expected) => {
      const { parseStrictRestSeconds, parseRestSeconds } = getShared();
      expect(parseStrictRestSeconds(input)).toBe(expected);
      expect(parseRestSeconds(input)).toBe(expected);
    }
  );

  it.each(INVALID_CASES)(
    "parseStrictRestSeconds(%j) returns null while parseRestSeconds falls back to 90",
    (input) => {
      const { DEFAULT_REST_SECONDS, parseStrictRestSeconds, parseRestSeconds } =
        getShared();
      expect(parseStrictRestSeconds(input)).toBeNull();
      expect(parseRestSeconds(input)).toBe(DEFAULT_REST_SECONDS);
    }
  );

  it("re-exports the exact same references from src/utils/parseRestSeconds.js", () => {
    const shared = getShared();
    expect(
      utilsMod,
      "src/utils/parseRestSeconds.js must load via native ESM"
    ).not.toBeNull();
    expect(utilsMod.default).toBe(shared.parseRestSeconds);
    expect(utilsMod.parseRestSeconds).toBe(shared.parseRestSeconds);
    expect(utilsMod.parseStrictRestSeconds).toBe(shared.parseStrictRestSeconds);
    expect(utilsMod.DEFAULT_REST_SECONDS).toBe(shared.DEFAULT_REST_SECONDS);
  });
});
