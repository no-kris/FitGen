// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import { KeepAwake } from "@capacitor-community/keep-awake";

vi.mock("@capacitor-community/keep-awake", () => ({
  KeepAwake: {
    keepAwake: vi.fn(),
    allowSleep: vi.fn(),
  },
}));

import RestTimer from "./RestTimer";

describe("RestTimer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("counts down from 0:45 for numeric restTime={45}, exposes dialog semantics, and completes after 45s", () => {
    const onComplete = vi.fn();
    render(<RestTimer restTime={45} onRestComplete={onComplete} />);

    const dialog = screen.getByRole("dialog", { name: "Rest timer" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(screen.getByText("0:45")).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(44_000);
    });
    expect(screen.getByText("0:01")).toBeTruthy();
    expect(onComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it.each([
    { label: "NaN", restTime: NaN },
    { label: "0", restTime: 0 },
    { label: "N/A", restTime: "N/A" },
    { label: "negative -15", restTime: -15 },
    { label: "undefined", restTime: undefined },
  ])(
    "normalizes invalid restTime ($label) to 1:30 and completes after 90s",
    ({ restTime }) => {
      const onComplete = vi.fn();
      render(<RestTimer restTime={restTime} onRestComplete={onComplete} />);

      expect(screen.queryByText("NaN:NaN")).toBeNull();
      expect(screen.getByText("1:30")).toBeTruthy();

      act(() => {
        vi.advanceTimersByTime(89_000);
      });
      expect(onComplete).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(1_000);
      });
      expect(onComplete).toHaveBeenCalledTimes(1);
    }
  );

  it("parses raw string restTime like 2-3m into 3:00 and completes after 180s", () => {
    const onComplete = vi.fn();
    render(<RestTimer restTime="2-3m" onRestComplete={onComplete} />);

    expect(screen.getByText("3:00")).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(180_000);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("extends countdown by 30 seconds on +30 Seconds and completes immediately on Skip Rest", () => {
    const onComplete = vi.fn();
    render(<RestTimer restTime={10} onRestComplete={onComplete} />);

    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(screen.getByText("0:05")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /\+30 seconds/i }));
    expect(screen.getByText("0:35")).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /skip rest/i }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("keeps interval and KeepAwake stable across onRestComplete identity changes and calls latest callback", () => {
    const firstCallback = vi.fn();
    const latestCallback = vi.fn();

    const { rerender } = render(
      <RestTimer restTime={10} onRestComplete={firstCallback} />
    );
    expect(KeepAwake.keepAwake).toHaveBeenCalledTimes(1);
    expect(KeepAwake.allowSleep).not.toHaveBeenCalled();

    rerender(<RestTimer restTime={10} onRestComplete={latestCallback} />);
    expect(KeepAwake.keepAwake).toHaveBeenCalledTimes(1);
    expect(KeepAwake.allowSleep).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(firstCallback).not.toHaveBeenCalled();
    expect(latestCallback).toHaveBeenCalledTimes(1);
  });

  it("tolerates KeepAwake throwing synchronously or rejecting in web environments", () => {
    vi.mocked(KeepAwake.keepAwake).mockImplementationOnce(() => {
      throw new Error("KeepAwake unavailable");
    });
    vi.mocked(KeepAwake.allowSleep).mockRejectedValueOnce(
      new Error("AllowSleep unavailable")
    );

    const onComplete = vi.fn();
    const { unmount } = render(
      <RestTimer restTime={5} onRestComplete={onComplete} />
    );

    expect(screen.getByText("0:05")).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(() => unmount()).not.toThrow();
  });

  it("renders SVG progress ring, updates stroke-dashoffset during countdown, and clamps after +30 Seconds", () => {
    const readNumericAttr = (el: Element | null, attr: string): number => {
      const raw = el?.getAttribute(attr);
      expect(raw).toBeTruthy();
      const value = Number(raw);
      expect(Number.isFinite(value)).toBe(true);
      return value;
    };

    const { container } = render(
      <RestTimer restTime={20} onRestComplete={vi.fn()} />
    );

    const progressCircle = container.querySelector(
      "circle.rest-timer-ring-progress"
    );
    expect(progressCircle).not.toBeNull();
    expect(screen.getByText("of 0:20")).toBeTruthy();

    const circumference = readNumericAttr(progressCircle, "stroke-dasharray");
    expect(circumference).toBeGreaterThan(0);

    const initialOffset = readNumericAttr(progressCircle, "stroke-dashoffset");
    expect(initialOffset).toBeCloseTo(0, 5);

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    const halfwayOffset = readNumericAttr(progressCircle, "stroke-dashoffset");
    expect(halfwayOffset).toBeCloseTo(circumference * 0.5, 5);

    fireEvent.click(screen.getByRole("button", { name: /\+30 seconds/i }));
    const extendedOffset = readNumericAttr(progressCircle, "stroke-dashoffset");
    expect(extendedOffset).toBeGreaterThanOrEqual(0);
    expect(extendedOffset).toBeCloseTo(0, 5);
  });
});
