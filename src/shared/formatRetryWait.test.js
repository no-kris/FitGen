import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";

async function tryImport(relativePath) {
  try {
    const url = new URL(relativePath, import.meta.url).href;
    return await import(/* @vite-ignore */ url);
  } catch {
    return null;
  }
}

function readSourceWithoutComments(relativePath) {
  const filePath = fileURLToPath(new URL(relativePath, import.meta.url));
  expect(existsSync(filePath), `${relativePath} must exist`).toBe(true);
  const raw = readFileSync(filePath, "utf8");
  return raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

let formatRetryWaitMod = null;

beforeAll(async () => {
  formatRetryWaitMod = await tryImport("./formatRetryWait.js");
});

function getFormatRetryWait() {
  expect(
    formatRetryWaitMod,
    "src/shared/formatRetryWait.js must exist"
  ).not.toBeNull();
  return formatRetryWaitMod;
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
    const { formatRetryWait, default: defaultExport } = getFormatRetryWait();
    expect(defaultExport).toBe(formatRetryWait);
    expect(formatRetryWait(seconds)).toBe(expected);
  });
});

describe("single-source re-exports, Edge safety, and native ESM hygiene", () => {
  it("shares identical function references across src/shared, src/utils, and api/ via native ESM", async () => {
    const sharedRetry = getFormatRetryWait();
    const sharedSets = await tryImport("./parseSetsCount.js");
    const sharedProfile = await tryImport("./normalizeProfileText.js");
    expect(sharedSets, "src/shared/parseSetsCount.js must exist").not.toBeNull();
    expect(
      sharedProfile,
      "src/shared/normalizeProfileText.js must exist"
    ).not.toBeNull();

    expect(sharedSets.DEFAULT_SETS_COUNT).toBe(3);
    expect(sharedSets.default).toBe(sharedSets.parseSetsCount);
    expect(sharedSets.parseSetsCount("3-4")).toBe(4);
    expect(sharedSets.parseSetsCount("AMRAP")).toBe(3);

    expect(sharedProfile.default).toBe(sharedProfile.normalizeProfileText);
    expect(sharedProfile.normalizeProfileText(["  Knee ", "none"])).toBe("Knee");
    expect(sharedProfile.normalizeProfileText("")).toBe("None");

    const utilsSets = await tryImport("../utils/parseSetsCount.js");
    const utilsProfile = await tryImport("../utils/normalizeProfileText.js");
    const promptsMod = await tryImport("../../api/_prompts.js");
    const rateLimitMod = await tryImport("../../api/_rateLimit.js");

    expect(utilsSets?.default).toBe(sharedSets.parseSetsCount);
    expect(utilsSets?.parseSetsCount).toBe(sharedSets.parseSetsCount);
    expect(utilsSets?.DEFAULT_SETS_COUNT).toBe(sharedSets.DEFAULT_SETS_COUNT);

    expect(utilsProfile?.default).toBe(sharedProfile.normalizeProfileText);
    expect(utilsProfile?.normalizeProfileText).toBe(
      sharedProfile.normalizeProfileText
    );
    expect(promptsMod?.normalizeProfileText).toBe(
      sharedProfile.normalizeProfileText
    );
    expect(rateLimitMod?.formatRetryWait).toBe(sharedRetry.formatRetryWait);
  });

  it("loads all rewired api/ modules through native Node ESM without error", async () => {
    const apiModules = [
      "../../api/generatePlan.js",
      "../../api/generateWeek.js",
      "../../api/_validatePlan.js",
      "../../api/_requestValidation.js",
      "../../api/_prompts.js",
      "../../api/_rateLimit.js",
    ];
    for (const relPath of apiModules) {
      const mod = await tryImport(relPath);
      expect(mod, `${relPath} must load via native ESM`).not.toBeNull();
    }
  });

  it("keeps all src/shared/*.js modules zero-import and Edge-safe", () => {
    const sharedFiles = [
      "./validation.js",
      "./parseSetsCount.js",
      "./parseRestSeconds.js",
      "./normalizeProfileText.js",
      "./formatRetryWait.js",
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
    const consumerChecks = [
      [
        "../../api/_validatePlan.js",
        [
          /\bWEEKDAY_MAP\b/,
          /\bSETS_RANGE_PATTERN\b/,
          /\bREST_COMPOUND_PATTERN\b/,
          /\bfunction\s+isPlainObject\b/,
          /\bfunction\s+normalizeWeekday\b/,
          /\bfunction\s+sanitizeSetsCount\b/,
          /\bfunction\s+parseStrictRestSeconds\b/,
        ],
      ],
      [
        "../../api/_requestValidation.js",
        [
          /\bWEEKDAY_MAP\b/,
          /\bfunction\s+isPlainObject\b/,
          /\bfunction\s+normalizeWeekday\b/,
        ],
      ],
      [
        "../../api/_prompts.js",
        [
          /\bDEFAULT_EMPTY_VALUE\b/,
          /\bfunction\s+isEmptyOrNone\b/,
          /\bfunction\s+normalizeProfileText\b/,
        ],
      ],
      ["../../api/_rateLimit.js", [/\bfunction\s+formatRetryWait\b/]],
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
  });
});
