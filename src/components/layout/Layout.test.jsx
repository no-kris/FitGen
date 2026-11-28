// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { DataContext } from "../../context/DataContext";
import { VIEWS } from "../../views";
import Layout from "./Layout";

describe("Layout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders child content and bottom navigation when view is plan (DataContext only)", () => {
    const setView = vi.fn();

    render(
      <DataContext.Provider value={{ view: VIEWS.PLAN, setView }}>
        <Layout>
          <div>Dashboard Content</div>
        </Layout>
      </DataContext.Provider>
    );

    expect(screen.getByText("Dashboard Content")).toBeTruthy();
    const planButton = screen.getByRole("button", { name: "PLAN" });
    const logsButton = screen.getByRole("button", { name: "LOGS" });
    const profileButton = screen.getByRole("button", { name: "PROFILE" });

    expect(planButton).toBeTruthy();
    expect(logsButton).toBeTruthy();
    expect(profileButton).toBeTruthy();

    fireEvent.click(logsButton);
    expect(setView).toHaveBeenCalledWith(VIEWS.LOGS);
  });

  it("does not render any SYNC button or banner prompt", () => {
    render(
      <DataContext.Provider value={{ view: VIEWS.PLAN, setView: vi.fn() }}>
        <Layout>
          <div>Dashboard Content</div>
        </Layout>
      </DataContext.Provider>
    );

    expect(screen.queryByRole("button", { name: "SYNC" })).toBeNull();
    expect(screen.queryByText(/login or signup to sync data/i)).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(3);
  });

  it.each([
    { label: "active", view: VIEWS.ACTIVE },
    { label: "welcome", view: VIEWS.WELCOME },
    { label: "unknown fallback", view: "nonexistent" },
    { label: "prototype key fallback", view: "toString" },
  ])("hides bottom navigation when view is $label", ({ view }) => {
    const { container } = render(
      <DataContext.Provider value={{ view, setView: vi.fn() }}>
        <Layout>
          <div>Screen Content</div>
        </Layout>
      </DataContext.Provider>
    );

    expect(screen.getByText("Screen Content")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "PLAN" })).toBeNull();
    expect(screen.queryByRole("button", { name: "LOGS" })).toBeNull();
    expect(screen.queryByRole("button", { name: "PROFILE" })).toBeNull();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(container.querySelector(".content-area.has-nav")).toBeNull();
  });
});
