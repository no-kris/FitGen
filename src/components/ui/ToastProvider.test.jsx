// @vitest-environment jsdom
import { memo, useEffect } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  renderHook,
  screen,
  fireEvent,
  act,
  cleanup,
} from "@testing-library/react";

const PROVIDER_MODULE_PATH = "./ToastProvider.jsx";
const CONTEXT_MODULE_PATH = "../../context/ToastContext.js";

async function loadToastModules() {
  try {
    const [providerMod, contextMod] = await Promise.all([
      import(PROVIDER_MODULE_PATH),
      import(CONTEXT_MODULE_PATH),
    ]);
    return {
      ToastProvider: providerMod.default ?? null,
      ToastContext: contextMod.ToastContext ?? null,
      useToastContext: contextMod.useToastContext ?? null,
      MAX_VISIBLE_TOASTS: contextMod.MAX_VISIBLE_TOASTS ?? null,
    };
  } catch {
    return {
      ToastProvider: null,
      ToastContext: null,
      useToastContext: null,
      MAX_VISIBLE_TOASTS: null,
    };
  }
}

describe("ToastContext & ToastProvider", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it("throws an explicit guard error when useToastContext is called outside ToastProvider or with null value", async () => {
    const { ToastContext, useToastContext } = await loadToastModules();
    expect(ToastContext).not.toBeNull();
    expect(useToastContext).not.toBeNull();

    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      expect(() => renderHook(() => useToastContext())).toThrow(
        "useToastContext must be used within a ToastContext.Provider"
      );

      const nullWrapper = ({ children }) => (
        <ToastContext.Provider value={null}>{children}</ToastContext.Provider>
      );
      expect(() =>
        renderHook(() => useToastContext(), { wrapper: nullWrapper })
      ).toThrow("useToastContext must be used within a ToastContext.Provider");
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("renders zero status/alert regions when no toasts are active", async () => {
    const { ToastProvider } = await loadToastModules();
    expect(ToastProvider).not.toBeNull();

    render(
      <ToastProvider>
        <div>App Content</div>
      </ToastProvider>
    );

    expect(screen.getByText("App Content")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("supports object and string shorthand showToast, returns unique IDs, and ignores invalid inputs", async () => {
    const { ToastProvider, useToastContext } = await loadToastModules();
    expect(ToastProvider).not.toBeNull();
    expect(useToastContext).not.toBeNull();

    let api = null;
    function Harness() {
      const ctx = useToastContext();
      useEffect(() => {
        api = ctx;
      });
      return null;
    }

    render(
      <ToastProvider>
        <Harness />
      </ToastProvider>
    );

    let invalidIds;
    act(() => {
      invalidIds = [
        api.showToast(""),
        api.showToast("   "),
        api.showToast(null),
        api.showToast(undefined),
        api.showToast({ message: "   ", variant: "success" }),
      ];
    });
    expect(invalidIds).toEqual([null, null, null, null, null]);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();

    let id1;
    let id2;
    let id3;
    act(() => {
      id1 = api.showToast("Saved");
      id2 = api.showToast({ message: "Profile updated", variant: "success" });
      id3 = api.showToast({ message: "Sync failed", variant: "error" });
    });

    expect(typeof id1).toBe("string");
    expect(typeof id2).toBe("string");
    expect(typeof id3).toBe("string");
    expect(new Set([id1, id2, id3]).size).toBe(3);

    const statusToasts = screen.getAllByRole("status");
    expect(statusToasts).toHaveLength(2);
    expect(statusToasts[0].textContent).toContain("Saved");
    expect(statusToasts[1].textContent).toContain("Profile updated");

    const alertToast = screen.getByRole("alert");
    expect(alertToast.textContent).toContain("Sync failed");
  });

  it("removes a single toast via Dismiss button, targeted toast via dismissToast, and all via clearToasts", async () => {
    const { ToastProvider, useToastContext } = await loadToastModules();
    expect(ToastProvider).not.toBeNull();
    expect(useToastContext).not.toBeNull();

    let api = null;
    function Harness() {
      const ctx = useToastContext();
      useEffect(() => {
        api = ctx;
      });
      return null;
    }

    render(
      <ToastProvider>
        <Harness />
      </ToastProvider>
    );

    let id2;
    act(() => {
      api.showToast({ message: "First toast", duration: null });
      id2 = api.showToast({ message: "Second toast", duration: null });
      api.showToast({ message: "Third toast", duration: null });
    });

    const dismissButtons = screen.getAllByRole("button", {
      name: "Dismiss notification",
    });
    expect(dismissButtons).toHaveLength(3);

    fireEvent.click(dismissButtons[0]);
    expect(screen.queryByText("First toast")).toBeNull();
    expect(screen.getByText("Second toast")).toBeTruthy();
    expect(screen.getByText("Third toast")).toBeTruthy();

    act(() => {
      api.dismissToast(id2);
    });
    expect(screen.queryByText("Second toast")).toBeNull();
    expect(screen.getByText("Third toast")).toBeTruthy();

    act(() => {
      api.clearToasts();
    });
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("auto-dismisses toasts independently so adding a second toast does not reset the first toast timer", async () => {
    vi.useFakeTimers();
    const { ToastProvider, useToastContext } = await loadToastModules();
    expect(ToastProvider).not.toBeNull();
    expect(useToastContext).not.toBeNull();

    let api = null;
    function Harness() {
      const ctx = useToastContext();
      useEffect(() => {
        api = ctx;
      });
      return null;
    }

    render(
      <ToastProvider>
        <Harness />
      </ToastProvider>
    );

    act(() => {
      api.showToast({ message: "Toast A", duration: 4000 });
    });

    act(() => {
      vi.advanceTimersByTime(2500);
    });

    act(() => {
      api.showToast({ message: "Toast B", duration: 4000 });
    });

    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(screen.queryByText("Toast A")).toBeNull();
    expect(screen.getByText("Toast B")).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(2500);
    });
    expect(screen.queryByText("Toast B")).toBeNull();
  });

  it("evicts the oldest toast when exceeding MAX_VISIBLE_TOASTS (3)", async () => {
    const { ToastProvider, useToastContext, MAX_VISIBLE_TOASTS } =
      await loadToastModules();
    expect(ToastProvider).not.toBeNull();
    expect(useToastContext).not.toBeNull();
    expect(MAX_VISIBLE_TOASTS).toBe(3);

    let api = null;
    function Harness() {
      const ctx = useToastContext();
      useEffect(() => {
        api = ctx;
      });
      return null;
    }

    render(
      <ToastProvider>
        <Harness />
      </ToastProvider>
    );

    act(() => {
      api.showToast({ message: "One", duration: null });
      api.showToast({ message: "Two", duration: null });
      api.showToast({ message: "Three", duration: null });
      api.showToast({ message: "Four", duration: null });
    });

    expect(screen.getAllByRole("status")).toHaveLength(3);
    expect(screen.queryByText("One")).toBeNull();
    expect(screen.getByText("Two")).toBeTruthy();
    expect(screen.getByText("Three")).toBeTruthy();
    expect(screen.getByText("Four")).toBeTruthy();
  });

  it("keeps ToastContext value referentially identical and causes zero extra renders in a memoized consumer", async () => {
    const { ToastProvider, useToastContext } = await loadToastModules();
    expect(ToastProvider).not.toBeNull();
    expect(useToastContext).not.toBeNull();

    const stats = {
      renders: 0,
      lastValue: null,
    };

    const MemoConsumer = memo(function MemoConsumer() {
      const ctx = useToastContext();
      useEffect(() => {
        stats.renders += 1;
        stats.lastValue = ctx;
      });
      return <div>Consumer</div>;
    });

    render(
      <ToastProvider>
        <MemoConsumer />
      </ToastProvider>
    );

    expect(stats.renders).toBe(1);
    const initialRef = stats.lastValue;
    expect(Object.keys(initialRef).sort()).toEqual([
      "clearToasts",
      "dismissToast",
      "showToast",
    ]);

    let id;
    act(() => {
      id = initialRef.showToast({ message: "No rerender", duration: null });
    });
    expect(screen.getByRole("status").textContent).toContain("No rerender");
    expect(stats.renders).toBe(1);
    expect(stats.lastValue).toBe(initialRef);

    act(() => {
      initialRef.dismissToast(id);
    });
    expect(screen.queryByRole("status")).toBeNull();
    expect(stats.renders).toBe(1);
    expect(stats.lastValue).toBe(initialRef);

    act(() => {
      initialRef.showToast({ message: "Another", duration: null });
    });
    act(() => {
      initialRef.clearToasts();
    });
    expect(stats.renders).toBe(1);
    expect(stats.lastValue).toBe(initialRef);
  });
});
