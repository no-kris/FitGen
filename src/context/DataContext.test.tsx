// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ReactNode } from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, cleanup } from "@testing-library/react";
import {
  DataContext,
  useDataContext,
  type DataContextValue,
  type SavePlanResult,
} from "./DataContext";

describe("DataContext", () => {
  afterEach(() => {
    cleanup();
  });

  it("exists as a TypeScript module (.ts) with legacy .js removed", () => {
    const contextDir = dirname(fileURLToPath(import.meta.url));
    expect(existsSync(resolve(contextDir, "DataContext.ts"))).toBe(true);
    expect(existsSync(resolve(contextDir, "DataContext.js"))).toBe(false);
  });

  it("throws an explicit guard error when useDataContext is called outside DataContext.Provider", () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      expect(() => renderHook(() => useDataContext())).toThrow(
        "useDataContext must be used within a DataContext.Provider"
      );
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("throws an explicit guard error when DataContext.Provider value is null", () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const wrapper = ({ children }: { children: ReactNode }) => (
      <DataContext.Provider value={null}>{children}</DataContext.Provider>
    );

    try {
      expect(() => renderHook(() => useDataContext(), { wrapper })).toThrow(
        "useDataContext must be used within a DataContext.Provider"
      );
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("returns the provided canonical 18-key DataContextValue with no legacy aliases", () => {
    const dataValue: DataContextValue = {
      profile: {
        goal: "gain strength",
        level: "intermediate",
        selectedDays: ["Monday", "Wednesday", "Friday"],
        equipment: "full gym",
      },
      plan: { programName: "PPL", totalWeeks: 4, weeks: [] },
      workouts: [],
      status: "ready",
      error: null,
      retrySync: vi.fn(),
      savePlan: vi.fn(
        async (nextPlan, nextProfile): Promise<SavePlanResult> => ({
          plan: nextPlan,
          profile: nextProfile,
        })
      ),
      updatePlan: vi.fn(),
      addWorkout: vi.fn(),
      resetProgram: vi.fn(),
      deleteAll: vi.fn(),
      view: "plan",
      setView: vi.fn(),
      activeWorkout: null,
      setActiveWorkout: vi.fn(),
      clearStorage: vi.fn(),
      handleSavePlan: vi.fn(),
      handleResetSystem: vi.fn(),
    };

    const wrapper = ({ children }: { children: ReactNode }) => (
      <DataContext.Provider value={dataValue}>{children}</DataContext.Provider>
    );

    const { result } = renderHook(() => useDataContext(), { wrapper });

    expect(result.current).toBe(dataValue);
    expect(Object.keys(result.current).sort()).toEqual([
      "activeWorkout",
      "addWorkout",
      "clearStorage",
      "deleteAll",
      "error",
      "handleResetSystem",
      "handleSavePlan",
      "plan",
      "profile",
      "resetProgram",
      "retrySync",
      "savePlan",
      "setActiveWorkout",
      "setView",
      "status",
      "updatePlan",
      "view",
      "workouts",
    ]);
    expect("userData" in result.current).toBe(false);
    expect("isSynced" in result.current).toBe(false);
    expect("syncError" in result.current).toBe(false);
  });
});
