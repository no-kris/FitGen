import { existsSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

interface InputLimitsModule {
  MAX_TEXT_INPUT_LENGTH: number;
}

const INPUT_LIMITS_PATH = "./inputLimits";
let inputLimitsMod: InputLimitsModule | null = null;

beforeAll(async () => {
  if (existsSync(new URL("./inputLimits.ts", import.meta.url))) {
    try {
      inputLimitsMod = (await import(INPUT_LIMITS_PATH)) as InputLimitsModule;
    } catch {
      inputLimitsMod = null;
    }
  }
});

function getInputLimitsMod(): InputLimitsModule {
  expect(inputLimitsMod, "src/shared/inputLimits.ts must exist").not.toBeNull();
  return inputLimitsMod as InputLimitsModule;
}

describe("src/shared/inputLimits", () => {
  it("exports MAX_TEXT_INPUT_LENGTH as the safe integer 500", () => {
    const { MAX_TEXT_INPUT_LENGTH } = getInputLimitsMod();
    expect(MAX_TEXT_INPUT_LENGTH).toBe(500);
    expect(Number.isSafeInteger(MAX_TEXT_INPUT_LENGTH)).toBe(true);
  });
});
