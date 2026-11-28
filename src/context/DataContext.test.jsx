// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, cleanup } from "@testing-library/react";
import { DataContext, useDataContext } from "./DataContext";

describe("DataContext", () => {
  afterEach(() => {
    cleanup();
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

    const wrapper = ({ children }) => (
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

  it("returns the provided data context value inside DataContext.Provider", () => {
    const dataValue = {
      profile: { goal: "strength" },
      plan: { programName: "PPL", weeks: [] },
      workouts: [],
      status: "ready",
      error: null,
      isSynced: true,
      syncError: null,
      retrySync: vi.fn(),
      savePlan: vi.fn(),
      updatePlan: vi.fn(),
      addWorkout: vi.fn(),
      resetProgram: vi.fn(),
      deleteAll: vi.fn(),
      userData: { profile: { goal: "strength" }, plan: { programName: "PPL", weeks: [] }, history: [] },
      view: "plan",
      setView: vi.fn(),
      activeWorkout: null,
      setActiveWorkout: vi.fn(),
      clearStorage: vi.fn(),
      handleSavePlan: vi.fn(),
      handleResetSystem: vi.fn(),
    };

    const wrapper = ({ children }) => (
      <DataContext.Provider value={dataValue}>{children}</DataContext.Provider>
    );

    const { result } = renderHook(() => useDataContext(), { wrapper });

    expect(result.current).toBe(dataValue);
  });
});
