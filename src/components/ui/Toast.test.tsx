// @vitest-environment jsdom
import { useState } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import type { ToastVariant } from "../../context/ToastContext";
import Toast from "./Toast";

describe("Toast", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it.each<[string, ToastVariant | undefined]>([
    ["default (omitted)", undefined],
    ["info", "info"],
    ["success", "success"],
  ])(
    "renders role=status with polite live region and message for %s variant",
    (_label, variant) => {
      render(<Toast message="Saved changes" variant={variant} />);

      const toast = screen.getByRole("status");
      expect(toast.getAttribute("aria-live")).toBe("polite");
      expect(toast.getAttribute("aria-atomic")).toBe("true");
      expect(toast.textContent).toContain("Saved changes");
    }
  );

  it("renders role=alert with assertive live region for error variant", () => {
    render(<Toast message="Something went wrong" variant="error" />);

    const toast = screen.getByRole("alert");
    expect(toast.getAttribute("aria-live")).toBe("assertive");
    expect(toast.getAttribute("aria-atomic")).toBe("true");
    expect(toast.textContent).toContain("Something went wrong");
  });

  it.each<unknown>(["warning", null])(
    "falls back to polite status role when variant is unrecognized (%j)",
    (variant) => {
      render(
        <Toast
          message="Fallback notice"
          variant={variant as unknown as ToastVariant}
        />
      );

      const toast = screen.getByRole("status");
      expect(toast.getAttribute("aria-live")).toBe("polite");
      expect(toast.getAttribute("aria-atomic")).toBe("true");
      expect(toast.textContent).toContain("Fallback notice");
    }
  );

  it.each<unknown>(["", "   ", null, undefined])(
    "renders nothing and schedules no timer when message is empty or non-string (%j)",
    (message) => {
      vi.useFakeTimers();
      const onDismiss = vi.fn();

      const { container } = render(
        <Toast
          message={message as unknown as string}
          onDismiss={onDismiss}
          duration={1000}
        />
      );

      expect(container.firstChild).toBeNull();
      expect(screen.queryByRole("status")).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();

      act(() => {
        vi.advanceTimersByTime(10000);
      });
      expect(onDismiss).not.toHaveBeenCalled();
    }
  );

  it("renders accessible dismiss button when onDismiss is provided and omits it otherwise", () => {
    const { rerender } = render(<Toast message="Read-only toast" />);
    expect(
      screen.queryByRole("button", { name: "Dismiss notification" })
    ).toBeNull();

    const onDismiss = vi.fn();
    rerender(<Toast message="Dismissible toast" onDismiss={onDismiss} />);

    const dismissBtn = screen.getByRole("button", {
      name: "Dismiss notification",
    });
    expect(dismissBtn.getAttribute("type")).toBe("button");

    fireEvent.click(dismissBtn);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("auto-dismisses once after default 4000ms and custom duration", () => {
    vi.useFakeTimers();

    const onDefaultDismiss = vi.fn();
    const { unmount } = render(
      <Toast message="Default timer" onDismiss={onDefaultDismiss} />
    );

    act(() => {
      vi.advanceTimersByTime(3999);
    });
    expect(onDefaultDismiss).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onDefaultDismiss).toHaveBeenCalledTimes(1);
    unmount();

    const onCustomDismiss = vi.fn();
    render(
      <Toast
        message="Custom timer"
        onDismiss={onCustomDismiss}
        duration={2500}
      />
    );

    act(() => {
      vi.advanceTimersByTime(2499);
    });
    expect(onCustomDismiss).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onCustomDismiss).toHaveBeenCalledTimes(1);
  });

  it("cancels pending auto-dismiss timer on unmount and on manual dismiss", () => {
    vi.useFakeTimers();

    const onUnmountDismiss = vi.fn();
    const { unmount } = render(
      <Toast
        message="Unmount before expiry"
        onDismiss={onUnmountDismiss}
        duration={3000}
      />
    );

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    unmount();

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onUnmountDismiss).not.toHaveBeenCalled();

    const onManualDismiss = vi.fn();
    function DismissibleHost() {
      const [open, setOpen] = useState(true);
      if (!open) return null;
      return (
        <Toast
          message="Manual dismiss"
          duration={3000}
          onDismiss={() => {
            onManualDismiss();
            setOpen(false);
          }}
        />
      );
    }

    render(<DismissibleHost />);
    fireEvent.click(
      screen.getByRole("button", { name: "Dismiss notification" })
    );
    expect(onManualDismiss).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onManualDismiss).toHaveBeenCalledTimes(1);
  });

  it.each<number | null>([0, null])(
    "does not auto-dismiss when duration is %j (persistent mode)",
    (duration) => {
      vi.useFakeTimers();
      const onDismiss = vi.fn();

      render(
        <Toast
          message="Persistent toast"
          onDismiss={onDismiss}
          duration={duration}
        />
      );

      act(() => {
        vi.advanceTimersByTime(20000);
      });
      expect(onDismiss).not.toHaveBeenCalled();
    }
  );

  it("does not reset the countdown when only onDismiss callback identity changes", () => {
    vi.useFakeTimers();
    const firstDismiss = vi.fn();
    const secondDismiss = vi.fn();

    const { rerender } = render(
      <Toast
        message="Stable countdown"
        onDismiss={firstDismiss}
        duration={4000}
      />
    );

    act(() => {
      vi.advanceTimersByTime(2500);
    });

    rerender(
      <Toast
        message="Stable countdown"
        onDismiss={secondDismiss}
        duration={4000}
      />
    );

    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(firstDismiss).not.toHaveBeenCalled();
    expect(secondDismiss).toHaveBeenCalledTimes(1);
  });
});
