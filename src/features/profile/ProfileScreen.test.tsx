// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, fireEvent, waitFor, act, cleanup } from "@testing-library/react";
import type { User } from "firebase/auth";
import { AuthContext, type AuthContextValue } from "../../context/AuthContext";
import { DataContext, type DataContextValue } from "../../context/DataContext";
import type { ProfileTextInput, UserProfile } from "../../types";

const authServiceMock = vi.hoisted(() => ({
  logout: vi.fn(),
  reauthenticate: vi.fn(),
  deleteAccount: vi.fn(),
}));
vi.mock("../../services/firebase/authServices", () => ({ authService: authServiceMock }));

import ProfileScreen from "./ProfileScreen";

const PRIVACY_URL =
  "https://docs.google.com/document/d/e/2PACX-1vQIArxvMDxCVizYEzY1IgbwGab-v29NuDK43yi6oeIvZZxDmwIBbj_68wbUIsTdFOWQSC9sUbzSrdHX/pub";

const DEFAULT_PROFILE: UserProfile = {
  goal: "Build Muscle", level: "Intermediate", selectedDays: ["Monday", "Wednesday", "Friday"],
  equipment: "Full Gym", exclusions: "None", priorities: "None",
};

function createDeferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

type ContextOverrides = Partial<DataContextValue> & { user?: User | null };

function makeContexts(overrides: ContextOverrides = {}) {
  const { user, ...dataOverrides } = overrides;
  const authValue: AuthContextValue = {
    user: user === undefined ? ({ uid: "u-1", email: "athlete@example.com", isAnonymous: false } as User) : user,
    setUser: vi.fn(), showAuth: false, setShowAuth: vi.fn(),
  };
  const dataValue: DataContextValue = {
    profile: DEFAULT_PROFILE, plan: { programName: "PPL", totalWeeks: 0, weeks: [] }, workouts: [],
    status: "ready", error: null, retrySync: vi.fn(), savePlan: vi.fn(), updatePlan: vi.fn(),
    addWorkout: vi.fn(), resetProgram: vi.fn().mockResolvedValue(undefined),
    deleteAll: vi.fn().mockResolvedValue({ deletedWorkoutsCount: 0 }),
    view: "profile", setView: vi.fn(), activeWorkout: null, setActiveWorkout: vi.fn(),
    clearStorage: vi.fn(), handleSavePlan: vi.fn().mockResolvedValue(undefined),
    handleResetSystem: vi.fn().mockResolvedValue(undefined),
    ...dataOverrides,
  };
  return { authValue, dataValue };
}

function renderProfileScreen(overrides: ContextOverrides = {}) {
  const wrap = (ctx: { authValue: AuthContextValue; dataValue: DataContextValue }) => (
    <AuthContext.Provider value={ctx.authValue}>
      <DataContext.Provider value={ctx.dataValue}><ProfileScreen /></DataContext.Provider>
    </AuthContext.Provider>
  );
  const initial = makeContexts(overrides);
  const view = render(wrap(initial));
  return {
    ...view, ...initial,
    rerenderWith: (next: ContextOverrides) => view.rerender(wrap(makeContexts({ ...overrides, ...next }))),
  };
}

describe("ProfileScreen", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();
    authServiceMock.logout.mockResolvedValue(undefined);
    authServiceMock.reauthenticate.mockResolvedValue(undefined);
    authServiceMock.deleteAccount.mockResolvedValue(undefined);
  });

  afterEach(cleanup);

  it("renders profile summary, Account and Danger Zone actions, and opens Privacy Policy securely", () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    try {
      renderProfileScreen();
      expect(screen.getByRole("heading", { level: 1, name: "Profile" })).toBeTruthy();
      expect(screen.getByRole("heading", { name: "Build Muscle" })).toBeTruthy();
      expect(screen.getByText("Intermediate")).toBeTruthy();
      expect(screen.getByText("3 days/week")).toBeTruthy();
      expect(screen.getByText("Equipment")).toBeTruthy();
      expect(screen.getByText("Full Gym")).toBeTruthy();

      const accountRegion = screen.getByRole("region", { name: "Account" });
      for (const name of ["Logout", "File Report", "Privacy Policy"]) {
        expect(within(accountRegion).getByRole("button", { name })).toBeTruthy();
      }
      const dangerRegion = screen.getByRole("region", { name: "Danger Zone" });
      for (const name of ["Reset Program", "Delete Account"]) {
        expect(within(dangerRegion).getByRole("button", { name })).toBeTruthy();
      }
      expect(screen.queryByRole("button", { name: /reset system/i })).toBeNull();

      fireEvent.click(within(accountRegion).getByRole("button", { name: "Privacy Policy" }));
      expect(openSpy).toHaveBeenCalledWith(PRIVACY_URL, "_blank", "noopener,noreferrer");
    } finally {
      openSpy.mockRestore();
    }
  });

  it.each<{ label: string; value: ProfileTextInput }>([
    { label: "empty string", value: "" },
    { label: "whitespace", value: "   " },
    { label: "canonical None", value: "None" },
    { label: "lowercase none", value: "none" },
    { label: "legacy empty array", value: [] },
    { label: "legacy empty/None array", value: ["", "None"] },
    { label: "null", value: null },
    { label: "undefined", value: undefined },
  ])("renders fallback exclusions/priorities copy for $label", ({ value }) => {
    renderProfileScreen({ profile: { ...DEFAULT_PROFILE, exclusions: value, priorities: value } });
    expect(screen.getByText("Exclusions")).toBeTruthy();
    expect(screen.getByText("Priorities")).toBeTruthy();
    expect(screen.getByText("No exclusions requested")).toBeTruthy();
    expect(screen.getByText("No priorities requested")).toBeTruthy();
    expect(screen.queryByText(/Exclusions:|Priorities:|undefined|null/i)).toBeNull();
  });

  it.each<{ label: string; exclusions: ProfileTextInput; priorities: ProfileTextInput; ex: string; pr: string }>([
    { label: "trimmed strings", exclusions: "knee pain", priorities: "  legs, back  ", ex: "knee pain", pr: "legs, back" },
    { label: "joined legacy arrays", exclusions: ["knee pain", "shoulder"], priorities: ["legs", "core"], ex: "knee pain, shoulder", pr: "legs, core" },
  ])("renders non-empty $label exclusions and priorities", ({ exclusions, priorities, ex, pr }) => {
    renderProfileScreen({ profile: { ...DEFAULT_PROFILE, exclusions, priorities } });
    expect(screen.getByText("Exclusions")).toBeTruthy();
    expect(screen.getByText(ex)).toBeTruthy();
    expect(screen.getByText("Priorities")).toBeTruthy();
    expect(screen.getByText(pr)).toBeTruthy();
    expect(screen.queryByText("No exclusions requested")).toBeNull();
    expect(screen.queryByText("No priorities requested")).toBeNull();
  });

  it("shows polite sync-pending banner and disables Reset Program confirmation while syncing", () => {
    renderProfileScreen({ status: "loading", error: null });
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toContain("Syncing your cloud data...");
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Reset Program" }));
    const dialog = screen.getByRole("dialog", { name: "Reset Program?" });
    expect(within(dialog).getByRole("status").textContent).toContain("Still syncing your cloud data...");
    expect(within(dialog).getByRole<HTMLButtonElement>("button", { name: "Reset Program" }).disabled).toBe(true);
  });

  it("shows role=alert with Retry Sync on sync error without masking as syncing", () => {
    const retrySync = vi.fn();
    renderProfileScreen({ status: "error", error: new Error("Cloud connection timed out"), retrySync });
    expect(screen.getByRole("alert").textContent).toContain("Cloud connection timed out");
    expect(screen.queryByText(/Syncing your cloud data/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Retry Sync" }));
    expect(retrySync).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Reset Program" }));
    const dialog = screen.getByRole("dialog", { name: "Reset Program?" });
    expect(within(dialog).getByRole("alert").textContent).toContain("Cloud connection timed out");
    expect(within(dialog).getByRole<HTMLButtonElement>("button", { name: "Reset Program" }).disabled).toBe(true);
    fireEvent.click(within(dialog).getByRole("button", { name: "Retry Sync" }));
    expect(retrySync).toHaveBeenCalledTimes(2);
  });

  it("renders null profile safely and recovers through transient null -> rollback -> Retry reset flow", async () => {
    expect(() => renderProfileScreen({ profile: null, plan: null })).not.toThrow();
    expect(screen.getByText(/0 DAYS\/WEEK/i)).toBeTruthy();
    expect(screen.getByText("No exclusions requested")).toBeTruthy();
    expect(screen.getByText("No priorities requested")).toBeTruthy();
    expect(screen.queryByText(/undefined|null/i)).toBeNull();
    cleanup();

    const deferred = createDeferred<void>();
    const handleResetSystem = vi.fn().mockReturnValueOnce(deferred.promise).mockResolvedValueOnce(undefined);
    const { rerenderWith } = renderProfileScreen({ handleResetSystem });

    fireEvent.click(screen.getByRole("button", { name: "Reset Program" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Reset Program?" })).getByRole("button", { name: "Reset Program" }));

    expect(() => rerenderWith({ profile: null, plan: null })).not.toThrow();
    const resettingBtn = within(screen.getByRole("dialog", { name: "Reset Program?" })).getByRole<HTMLButtonElement>("button", { name: /resetting/i });
    expect(resettingBtn.disabled).toBe(true);
    expect(resettingBtn.getAttribute("aria-busy")).toBe("true");

    await act(async () => {
      deferred.reject(new Error("Optimistic reset failed"));
      await Promise.resolve();
    });
    rerenderWith({ profile: DEFAULT_PROFILE, plan: { programName: "PPL", totalWeeks: 0, weeks: [] } });

    const dialog = screen.getByRole("dialog", { name: "Reset Program?" });
    expect((await within(dialog).findByRole("alert")).textContent).toContain("Optimistic reset failed");
    expect(screen.getByText("Build Muscle")).toBeTruthy();

    fireEvent.click(within(dialog).getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Reset Program?" })).toBeNull());
    expect(handleResetSystem).toHaveBeenCalledTimes(2);
  });

  it("executes Delete Account modal reauthenticate -> deleteAll -> deleteAccount -> clearStorage in order", async () => {
    const callOrder: string[] = [];
    const clearStorage = vi.fn(() => { callOrder.push("clearStorage"); });
    const deleteAll = vi.fn(async () => { callOrder.push("deleteAll"); return { deletedWorkoutsCount: 0 }; });
    authServiceMock.reauthenticate.mockImplementationOnce(async () => { callOrder.push("reauthenticate"); });
    authServiceMock.deleteAccount.mockImplementationOnce(async () => { callOrder.push("deleteAccount"); });

    renderProfileScreen({ clearStorage, deleteAll });
    fireEvent.click(screen.getByRole("button", { name: "Delete Account" }));

    const dialog = screen.getByRole("dialog", { name: "Delete Account?" });
    const confirmBtn = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Confirm Delete" });
    expect(confirmBtn.disabled).toBe(true);
    fireEvent.change(within(dialog).getByLabelText("Confirm Password"), { target: { value: "my-secret" } });
    expect(confirmBtn.disabled).toBe(false);
    fireEvent.click(confirmBtn);

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Delete Account?" })).toBeNull());
    expect(authServiceMock.reauthenticate).toHaveBeenCalledWith("my-secret");
    expect(callOrder).toEqual(["reauthenticate", "deleteAll", "deleteAccount", "clearStorage"]);
  });

  it("blocks logout double-clicks while pending and clears active workout storage on success", async () => {
    const deferred = createDeferred<void>();
    authServiceMock.logout.mockReturnValueOnce(deferred.promise);
    const clearStorage = vi.fn();
    const deleteAll = vi.fn();
    localStorage.setItem("fitgen:active:v1", "{}");
    localStorage.setItem("fitgen-active", "{}");
    localStorage.setItem("fitgen-active-w1-d1", "{}");
    localStorage.setItem("theme", "dark");

    renderProfileScreen({ clearStorage, deleteAll });
    fireEvent.click(screen.getByRole("button", { name: "Logout" }));

    const btn = screen.getByRole<HTMLButtonElement>("button", { name: /logging out/i });
    expect(btn.disabled).toBe(true);
    expect(btn.getAttribute("aria-busy")).toBe("true");
    fireEvent.click(btn);
    expect(authServiceMock.logout).toHaveBeenCalledTimes(1);

    await act(async () => { deferred.resolve(); await deferred.promise; });

    expect(localStorage.getItem("fitgen:active:v1")).toBeNull();
    expect(localStorage.getItem("fitgen-active")).toBeNull();
    expect(localStorage.getItem("fitgen-active-w1-d1")).toBeNull();
    expect(localStorage.getItem("theme")).toBe("dark");
    expect(clearStorage).toHaveBeenCalledTimes(1);
    expect(deleteAll).not.toHaveBeenCalled();
    expect(authServiceMock.deleteAccount).not.toHaveBeenCalled();
  });

  it("shows logout role=alert with Retry, preserves storage on failure, and recovers on Retry", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    authServiceMock.logout.mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce(undefined);
    const clearStorage = vi.fn();
    localStorage.setItem("fitgen:active:v1", "{}");
    localStorage.setItem("fitgen-active", "{}");

    try {
      renderProfileScreen({ clearStorage });
      fireEvent.click(screen.getByRole("button", { name: "Logout" }));

      expect((await screen.findByRole("alert")).textContent).toContain("Failed to log out. Please try again.");
      expect(localStorage.getItem("fitgen:active:v1")).not.toBeNull();
      expect(clearStorage).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "Retry" }));
      await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
      expect(authServiceMock.logout).toHaveBeenCalledTimes(2);
      expect(localStorage.getItem("fitgen:active:v1")).toBeNull();
      expect(localStorage.getItem("fitgen-active")).toBeNull();
      expect(clearStorage).toHaveBeenCalledTimes(1);
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("opens File Report modal with accessible input, validates Submit, and closes on Cancel", () => {
    renderProfileScreen();
    fireEvent.click(screen.getByRole("button", { name: "File Report" }));

    const dialog = screen.getByRole("dialog", { name: "File Report" });
    const submitBtn = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Submit" });
    expect(submitBtn.disabled).toBe(true);

    fireEvent.change(within(dialog).getByLabelText("Reason for report"), { target: { value: "Rest timer froze" } });
    expect(submitBtn.disabled).toBe(false);

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "File Report" })).toBeNull();
  });
});
