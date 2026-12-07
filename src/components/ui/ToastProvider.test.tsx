// @vitest-environment jsdom
import { memo, useEffect, type ReactNode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  renderHook,
  screen,
  fireEvent,
  act,
  cleanup,
} from "@testing-library/react";
import ToastProvider from "./ToastProvider";
import {
  ToastContext,
  useToastContext,
  MAX_VISIBLE_TOASTS,
  type ShowToastInput,
  type ToastContextValue,
} from "../../context/ToastContext";

function renderWithToastApi(): () => ToastContextValue {
  let api: ToastContextValue | null = null;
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

  return () => {
    expect(api).not.toBeNull();
    return api as ToastContextValue;
  };
}

describe("ToastContext & ToastProvider", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it("throws an explicit guard error when useToastContext is called outside ToastProvider or with null value", () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      expect(() => renderHook(() => useToastContext())).toThrow(
        "useToastContext must be used within a ToastContext.Provider"
      );

      const nullWrapper = ({ children }: { children: ReactNode }) => (
        <ToastContext.Provider value={null}>{children}</ToastContext.Provider>
      );
      expect(() =>
        renderHook(() => useToastContext(), { wrapper: nullWrapper })
      ).toThrow("useToastContext must be used within a ToastContext.Provider");
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("renders zero status/alert regions when no toasts are active", () => {
    render(
      <ToastProvider>
        <div>App Content</div>
      </ToastProvider>
    );

    expect(screen.getByText("App Content")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("supports object and string shorthand showToast, returns unique IDs, and ignores invalid inputs", () => {
    const getApi = renderWithToastApi();

    let invalidIds: Array<string | null> = [];
    act(() => {
      invalidIds = [
        getApi().showToast(""),
        getApi().showToast("   "),
        getApi().showToast(null as unknown as ShowToastInput),
        getApi().showToast(undefined as unknown as ShowToastInput),
        getApi().showToast({ message: "   ", variant: "success" }),
      ];
    });
    expect(invalidIds).toEqual([null, null, null, null, null]);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();

    let id1: string | null = null;
    let id2: string | null = null;
    let id3: string | null = null;
    act(() => {
      id1 = getApi().showToast("Saved");
      id2 = getApi().showToast({
        message: "Profile updated",
        variant: "success",
      });
      id3 = getApi().showToast({ message: "Sync failed", variant: "error" });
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

  it("removes a single toast via Dismiss button, targeted toast via dismissToast, and all via clearToasts", () => {
    const getApi = renderWithToastApi();

    let id2: string | null = null;
    act(() => {
      getApi().showToast({ message: "First toast", duration: null });
      id2 = getApi().showToast({ message: "Second toast", duration: null });
      getApi().showToast({ message: "Third toast", duration: null });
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
      getApi().dismissToast(id2 as string);
    });
    expect(screen.queryByText("Second toast")).toBeNull();
    expect(screen.getByText("Third toast")).toBeTruthy();

    act(() => {
      getApi().clearToasts();
    });
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("auto-dismisses toasts independently so adding a second toast does not reset the first toast timer", () => {
    vi.useFakeTimers();
    const getApi = renderWithToastApi();

    act(() => {
      getApi().showToast({ message: "Toast A", duration: 4000 });
    });

    act(() => {
      vi.advanceTimersByTime(2500);
    });

    act(() => {
      getApi().showToast({ message: "Toast B", duration: 4000 });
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

  it("evicts the oldest toast when exceeding MAX_VISIBLE_TOASTS (3)", () => {
    expect(MAX_VISIBLE_TOASTS).toBe(3);
    const getApi = renderWithToastApi();

    act(() => {
      getApi().showToast({ message: "One", duration: null });
      getApi().showToast({ message: "Two", duration: null });
      getApi().showToast({ message: "Three", duration: null });
      getApi().showToast({ message: "Four", duration: null });
    });

    expect(screen.getAllByRole("status")).toHaveLength(3);
    expect(screen.queryByText("One")).toBeNull();
    expect(screen.getByText("Two")).toBeTruthy();
    expect(screen.getByText("Three")).toBeTruthy();
    expect(screen.getByText("Four")).toBeTruthy();
  });

  it("keeps ToastContext value referentially identical and causes zero extra renders in a memoized consumer", () => {
    const stats: { renders: number; lastValue: ToastContextValue | null } = {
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
    const initialRef = stats.lastValue as ToastContextValue;
    expect(Object.keys(initialRef).sort()).toEqual([
      "clearToasts",
      "dismissToast",
      "showToast",
    ]);

    let id: string | null = null;
    act(() => {
      id = initialRef.showToast({ message: "No rerender", duration: null });
    });
    expect(screen.getByRole("status").textContent).toContain("No rerender");
    expect(stats.renders).toBe(1);
    expect(stats.lastValue).toBe(initialRef);

    act(() => {
      initialRef.dismissToast(id as string);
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
