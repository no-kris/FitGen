import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import * as sharedRetry from "./formatRetryWait";
import * as sharedSets from "./parseSetsCount";
import * as sharedRest from "./parseRestSeconds";
import * as sharedProfile from "./normalizeProfileText";
import * as utilsSets from "../utils/parseSetsCount";
import * as utilsRest from "../utils/parseRestSeconds";
import * as utilsProfile from "../utils/normalizeProfileText";
import * as promptsMod from "../../api/_prompts";
import * as rateLimitMod from "../../api/_rateLimit";
import * as generatePlanMod from "../../api/generatePlan";
import * as generateWeekMod from "../../api/generateWeek";
import * as validatePlanMod from "../../api/_validatePlan";
import * as requestValidationMod from "../../api/_requestValidation";

function readSourceWithoutComments(relativePath) {
  const filePath = fileURLToPath(new URL(relativePath, import.meta.url));
  expect(existsSync(filePath), `${relativePath} must exist`).toBe(true);
  const raw = readFileSync(filePath, "utf8");
  return raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

describe("src/shared/formatRetryWait", () => {
  it.each([
    [1, "1 second"],
    [2, "2 seconds"],
    [45, "45 seconds"],
    [59, "59 seconds"],
    [60, "1 minute"],
    [61, "2 minutes"],
    [90, "2 minutes"],
    [120, "2 minutes"],
    [1843, "31 minutes"],
  ])("formats %i seconds as %j", (seconds, expected) => {
    expect(sharedRetry.default).toBe(sharedRetry.formatRetryWait);
    expect(sharedRetry.formatRetryWait(seconds)).toBe(expected);
  });
});

describe("single-source re-exports, Edge safety, and TypeScript migration hygiene", () => {
  it("shares identical function references across src/shared, src/utils, and api/", () => {
    expect(sharedSets.DEFAULT_SETS_COUNT).toBe(3);
    expect(sharedSets.default).toBe(sharedSets.parseSetsCount);
    expect(sharedSets.parseSetsCount("3-4")).toBe(4);
    expect(sharedSets.parseSetsCount("AMRAP")).toBe(3);

    expect(sharedProfile.default).toBe(sharedProfile.normalizeProfileText);
    expect(sharedProfile.normalizeProfileText(["  Knee ", "none"])).toBe("Knee");
    expect(sharedProfile.normalizeProfileText("")).toBe("None");

    expect(utilsSets.default).toBe(sharedSets.parseSetsCount);
    expect(utilsSets.parseSetsCount).toBe(sharedSets.parseSetsCount);
    expect(utilsSets.DEFAULT_SETS_COUNT).toBe(sharedSets.DEFAULT_SETS_COUNT);

    expect(utilsRest.default).toBe(sharedRest.parseRestSeconds);
    expect(utilsRest.parseRestSeconds).toBe(sharedRest.parseRestSeconds);
    expect(utilsRest.parseStrictRestSeconds).toBe(sharedRest.parseStrictRestSeconds);
    expect(utilsRest.DEFAULT_REST_SECONDS).toBe(sharedRest.DEFAULT_REST_SECONDS);

    expect(utilsProfile.default).toBe(sharedProfile.normalizeProfileText);
    expect(utilsProfile.normalizeProfileText).toBe(
      sharedProfile.normalizeProfileText
    );
    expect(promptsMod.normalizeProfileText).toBe(
      sharedProfile.normalizeProfileText
    );
    expect(rateLimitMod.formatRetryWait).toBe(sharedRetry.formatRetryWait);
  });

  it("loads all rewired api/ modules through Vitest static imports", () => {
    const apiModules = [
      ["../../api/generatePlan", generatePlanMod],
      ["../../api/generateWeek", generateWeekMod],
      ["../../api/_validatePlan", validatePlanMod],
      ["../../api/_requestValidation", requestValidationMod],
      ["../../api/_prompts", promptsMod],
      ["../../api/_rateLimit", rateLimitMod],
    ];
    for (const [label, mod] of apiModules) {
      expect(mod, `${label} must load cleanly`).toBeTruthy();
      expect(Object.keys(mod).length, `${label} must have exports`).toBeGreaterThan(0);
    }
  });

  it("migrates src/shared/*.js and thin src/utils/*.js re-exports to .ts and removes old .js files", () => {
    const migratedBasePaths = [
      "./validation",
      "./parseSetsCount",
      "./parseRestSeconds",
      "./normalizeProfileText",
      "./formatRetryWait",
      "../utils/parseSetsCount",
      "../utils/parseRestSeconds",
      "../utils/normalizeProfileText",
    ];
    for (const basePath of migratedBasePaths) {
      expect(
        existsSync(new URL(`${basePath}.ts`, import.meta.url)),
        `${basePath}.ts must exist`
      ).toBe(true);
      expect(
        existsSync(new URL(`${basePath}.js`, import.meta.url)),
        `${basePath}.js must be removed`
      ).toBe(false);
    }
  });

  it("keeps all src/shared/*.ts modules zero-import and Edge-safe", () => {
    const sharedFiles = [
      "./validation.ts",
      "./parseSetsCount.ts",
      "./parseRestSeconds.ts",
      "./normalizeProfileText.ts",
      "./formatRetryWait.ts",
    ];
    const forbidden = [
      /^\s*import\b/m,
      /\bimport\s*\(/,
      /\bprocess\.env\b/,
      /\bimport\.meta\.env\b/,
      /\bwindow\b/,
      /\bdocument\b/,
      /\breact\b/i,
      /\bfirebase\b/i,
    ];

    for (const relPath of sharedFiles) {
      const code = readSourceWithoutComments(relPath);
      for (const pattern of forbidden) {
        expect(code, `${relPath} matched forbidden ${pattern}`).not.toMatch(
          pattern
        );
      }
    }
  });

  it("removes duplicated helper definitions and dead constants from consumers", () => {
    const planValidationPatterns = [
      /\bWEEKDAY_MAP\b/,
      /\bSETS_RANGE_PATTERN\b/,
      /\bREST_COMPOUND_PATTERN\b/,
      /\bfunction\s+isPlainObject\b/,
      /\bfunction\s+normalizeWeekday\b/,
      /\bfunction\s+sanitizeSetsCount\b/,
      /\bfunction\s+parseStrictRestSeconds\b/,
    ];
    const requestValidationPatterns = [
      /\bWEEKDAY_MAP\b/,
      /\bfunction\s+isPlainObject\b/,
      /\bfunction\s+normalizeWeekday\b/,
      /\bfunction\s+normalizeProfileText\b/,
    ];
    const promptPatterns = [
      /\bDEFAULT_EMPTY_VALUE\b/,
      /\bfunction\s+isEmptyOrNone\b/,
      /\bfunction\s+normalizeProfileText\b/,
    ];

    const consumerChecks = [
      ["../../api/_validatePlan.ts", planValidationPatterns],
      ["../../api/_validatePlanOptions.ts", planValidationPatterns],
      ["../../api/_validatePlanWeek.ts", planValidationPatterns],
      ["../../api/_requestValidation.ts", requestValidationPatterns],
      ["../../api/_requestFieldValidators.ts", requestValidationPatterns],
      ["../../api/_validateGenerateWeekBody.ts", requestValidationPatterns],
      ["../../api/_prompts.ts", promptPatterns],
      ["../../api/_promptFormatters.ts", promptPatterns],
      ["../../api/_rateLimit.ts", [/\bfunction\s+formatRetryWait\b/]],
      ["../../api/_rateLimitConfig.ts", [/\bfunction\s+formatRetryWait\b/]],
      ["../services/api/callModel.ts", [/\bfunction\s+formatRetryWait\b/]],
      ["../services/api/httpRetry.ts", [/\bfunction\s+formatRetryWait\b/]],
    ];

    for (const [relPath, patterns] of consumerChecks) {
      const code = readSourceWithoutComments(relPath);
      for (const pattern of patterns) {
        expect(
          code,
          `${relPath} still contains duplicate ${pattern}`
        ).not.toMatch(pattern);
      }
    }

    for (const removedPath of [
      "../../api/_validatePlan.js",
      "../../api/_requestValidation.js",
      "../../api/_prompts.js",
    ]) {
      expect(
        existsSync(new URL(removedPath, import.meta.url)),
        `${removedPath} must be removed`
      ).toBe(false);
    }
  });
});
