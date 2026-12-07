import { existsSync } from "node:fs";
import { describe, it, expect } from "vitest";
import formatTimer from "./formatTimer";

describe("formatTimer", () => {
  it("migrates module from .js to .ts", () => {
    expect(existsSync(new URL("./formatTimer.ts", import.meta.url))).toBe(true);
    expect(existsSync(new URL("./formatTimer.js", import.meta.url))).toBe(false);
  });

  it.each([
    [0, "0:00"],
    [5, "0:05"],
    [59, "0:59"],
    [60, "1:00"],
    [90, "1:30"],
    [605, "10:05"],
    [3661, "61:01"],
  ])("formats %i seconds as %s", (seconds, expected) => {
    const formatted: string = formatTimer(seconds);
    expect(formatted).toBe(expected);
  });
});
