import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";

interface TsConfigShape {
  compilerOptions?: {
    strict?: boolean;
    allowJs?: boolean;
    checkJs?: boolean;
    noEmit?: boolean;
  };
  include?: string[];
}

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TSCONFIG_PATH = path.join(ROOT_DIR, "tsconfig.json");
const JS_FILE_RE = /\.jsx?$/;
const TEST_JS_FILE_RE = /\.test\.jsx?$/;

function readTsConfig(): TsConfigShape {
  const raw = readFileSync(TSCONFIG_PATH, "utf8");
  return JSON.parse(raw) as TsConfigShape;
}

function collectProductionJsFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectProductionJsFiles(fullPath, acc);
    } else if (
      entry.isFile() &&
      JS_FILE_RE.test(entry.name) &&
      !TEST_JS_FILE_RE.test(entry.name)
    ) {
      acc.push(path.relative(ROOT_DIR, fullPath));
    }
  }
  return acc;
}

describe("strict TypeScript configuration", () => {
  it("enables strict mode in tsconfig.json", () => {
    const config = readTsConfig();
    expect(config.compilerOptions?.strict).toBe(true);
  });

  it("disables or omits allowJs and checkJs in tsconfig.json", () => {
    const config = readTsConfig();
    expect(config.compilerOptions?.allowJs).toBeFalsy();
    expect(config.compilerOptions?.checkJs).toBeFalsy();
  });

  it("keeps noEmit enabled and covers src, api, and tests", () => {
    const config = readTsConfig();
    expect(config.compilerOptions?.noEmit).toBe(true);
    expect(config.include).toEqual(expect.arrayContaining(["src", "api", "tests"]));
  });

  it("contains zero non-test .js or .jsx production files in src/ and api/", () => {
    const remaining = [
      ...collectProductionJsFiles(path.join(ROOT_DIR, "src")),
      ...collectProductionJsFiles(path.join(ROOT_DIR, "api")),
    ];
    expect(remaining).toEqual([]);
  });
});
