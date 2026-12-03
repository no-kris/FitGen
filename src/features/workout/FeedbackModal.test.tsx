// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  within,
  cleanup,
} from "@testing-library/react";
import FeedbackModal from "./FeedbackModal";

describe("FeedbackModal", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("returns null when isOpen is false", () => {
    render(
      <FeedbackModal
        isOpen={false}
        onClose={vi.fn()}
        weekNumber={2}
        onCheckin={vi.fn()}
      />
    );

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("renders Check-in dialog with week status report, links Feedback label to input, and submits entered feedback", () => {
    const onCheckin = vi.fn();

    render(
      <FeedbackModal
        isOpen
        onClose={vi.fn()}
        weekNumber={3}
        onCheckin={onCheckin}
      />
    );

    const dialog = screen.getByRole("dialog", { name: "Check-in" });
    expect(
      within(dialog).getByText(/WEEK 3 STATUS REPORT/i)
    ).not.toBeNull();

    const input = within(dialog).getByLabelText<HTMLInputElement>("Feedback");
    fireEvent.change(input, {
      target: { value: "Left shoulder felt tight" },
    });
    expect(input.value).toBe("Left shoulder felt tight");

    const submitBtn = within(dialog).getByRole<HTMLButtonElement>("button", {
      name: "CHECK-IN",
    });
    expect(submitBtn.disabled).toBe(false);
    expect(submitBtn.getAttribute("aria-busy")).toBe("false");

    fireEvent.click(submitBtn);
    expect(onCheckin).toHaveBeenCalledTimes(1);
    expect(onCheckin).toHaveBeenCalledWith("Left shoulder felt tight");
  });

  it("disables submit with accessible loading state and blocks closing while isLoading is true", () => {
    const onClose = vi.fn();
    const onCheckin = vi.fn();

    render(
      <FeedbackModal
        isOpen
        isLoading
        onClose={onClose}
        weekNumber={2}
        onCheckin={onCheckin}
      />
    );

    const submitBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: "Submitting check-in",
    });
    expect(submitBtn.disabled).toBe(true);
    expect(submitBtn.getAttribute("aria-busy")).toBe("true");

    fireEvent.click(submitBtn);
    expect(onCheckin).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Close modal" }));
    const overlay = screen.getByRole("dialog").parentElement;
    expect(overlay).not.toBeNull();
    if (overlay) {
      fireEvent.click(overlay);
    }

    expect(onClose).not.toHaveBeenCalled();
  });

  it("invokes onClose when clicking Close modal while not loading", () => {
    const onClose = vi.fn();

    render(
      <FeedbackModal
        isOpen
        isLoading={false}
        onClose={onClose}
        weekNumber={2}
        onCheckin={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Close modal" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
