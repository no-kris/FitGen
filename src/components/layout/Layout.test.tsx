// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, fireEvent, cleanup } from "@testing-library/react";
import { DataContext, type DataContextValue } from "../../context/DataContext";
import type { AppView } from "../../types";
import { VIEWS } from "../../views";
import Layout from "./Layout";

function makeDataContext(
  view: AppView,
  setView = vi.fn()
): DataContextValue {
  const noop = vi.fn();
  return {
    profile: null,
    plan: null,
    workouts: [],
    status: "ready",
    error: null,
    retrySync: noop,
    savePlan: vi.fn(),
    updatePlan: vi.fn(),
    addWorkout: vi.fn(),
    resetProgram: vi.fn().mockResolvedValue(undefined),
    deleteAll: vi.fn().mockResolvedValue({ deletedWorkoutsCount: 0 }),
    view,
    setView,
    activeWorkout: null,
    setActiveWorkout: noop,
    clearStorage: noop,
    handleSavePlan: vi.fn().mockResolvedValue(undefined),
    handleResetSystem: vi.fn().mockResolvedValue(undefined),
  };
}

describe("Layout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it.each<{ view: AppView; activeLabel: string; targetLabel: string; targetView: AppView }>([
    { view: VIEWS.PLAN, activeLabel: "Plan", targetLabel: "Logs", targetView: VIEWS.LOGS },
    { view: VIEWS.LOGS, activeLabel: "Logs", targetLabel: "Profile", targetView: VIEWS.PROFILE },
    { view: VIEWS.PROFILE, activeLabel: "Profile", targetLabel: "Plan", targetView: VIEWS.PLAN },
  ])(
    "renders Primary navigation landmark with aria-current=page on $activeLabel and switches view",
    ({ view, activeLabel, targetLabel, targetView }) => {
      const setView = vi.fn();

      render(
        <DataContext.Provider value={makeDataContext(view, setView)}>
          <Layout>
            <div>Dashboard Content</div>
          </Layout>
        </DataContext.Provider>
      );

      expect(screen.getByText("Dashboard Content")).toBeTruthy();
      const nav = screen.getByRole("navigation", { name: "Primary navigation" });
      const buttons = within(nav).getAllByRole("button");
      expect(buttons).toHaveLength(3);

      for (const label of ["Plan", "Logs", "Profile"]) {
        const btn = within(nav).getByRole("button", { name: label });
        expect(btn.getAttribute("type")).toBe("button");
        expect(btn.getAttribute("aria-current")).toBe(
          label === activeLabel ? "page" : null
        );
      }

      fireEvent.click(within(nav).getByRole("button", { name: targetLabel }));
      expect(setView).toHaveBeenCalledWith(targetView);
    }
  );

  it("does not render any SYNC button or banner prompt", () => {
    render(
      <DataContext.Provider value={makeDataContext(VIEWS.PLAN)}>
        <Layout>
          <div>Dashboard Content</div>
        </Layout>
      </DataContext.Provider>
    );

    expect(screen.queryByRole("button", { name: "SYNC" })).toBeNull();
    expect(screen.queryByText(/login or signup to sync data/i)).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(3);
  });

  it.each<{ label: string; view: AppView }>([
    { label: "active", view: VIEWS.ACTIVE },
    { label: "welcome", view: VIEWS.WELCOME },
    { label: "unknown fallback", view: "nonexistent" as unknown as AppView },
    { label: "prototype key fallback", view: "toString" as unknown as AppView },
  ])("omits navigation landmark and has-nav class when view is $label", ({ view }) => {
    const { container } = render(
      <DataContext.Provider value={makeDataContext(view)}>
        <Layout>
          <div>Screen Content</div>
        </Layout>
      </DataContext.Provider>
    );

    expect(screen.getByText("Screen Content")).toBeTruthy();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(container.querySelector(".content-area.has-nav")).toBeNull();
  });
});
