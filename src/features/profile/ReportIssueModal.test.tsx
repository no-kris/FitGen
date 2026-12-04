// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import ReportIssueModal from "./ReportIssueModal";

describe("ReportIssueModal", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders nothing when closed and renders dialog, accessible input, and type=button actions when open", () => {
    const onClose = vi.fn();
    const { rerender } = render(<ReportIssueModal isOpen={false} onClose={onClose} />);
    expect(screen.queryByRole("dialog")).toBeNull();

    rerender(<ReportIssueModal isOpen onClose={onClose} />);

    expect(screen.getByRole("dialog", { name: "File Report" })).toBeTruthy();
    expect(screen.getByLabelText("Reason for report")).toBeTruthy();

    const cancelBtn = screen.getByRole<HTMLButtonElement>("button", { name: "Cancel" });
    const submitBtn = screen.getByRole<HTMLButtonElement>("button", { name: "Submit" });
    expect(cancelBtn.type).toBe("button");
    expect(submitBtn.type).toBe("button");
    expect(submitBtn.disabled).toBe(true);
  });

  it.each(["", "   "])("keeps Submit disabled for blank or whitespace input %j", (value) => {
    const onSubmitReport = vi.fn();
    render(<ReportIssueModal isOpen onClose={vi.fn()} onSubmitReport={onSubmitReport} />);

    fireEvent.change(screen.getByLabelText("Reason for report"), { target: { value } });
    const submitBtn = screen.getByRole<HTMLButtonElement>("button", { name: "Submit" });
    expect(submitBtn.disabled).toBe(true);

    fireEvent.click(submitBtn);
    expect(onSubmitReport).not.toHaveBeenCalled();
  });

  it("submits encoded mailto href via onSubmitReport, clears input, and calls onClose", () => {
    const onClose = vi.fn();
    const onSubmitReport = vi.fn();
    render(<ReportIssueModal isOpen onClose={onClose} onSubmitReport={onSubmitReport} />);

    const input = screen.getByLabelText<HTMLInputElement>("Reason for report");
    fireEvent.change(input, { target: { value: "Timer froze & skipped set #2" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    expect(onSubmitReport).toHaveBeenCalledTimes(1);
    expect(onSubmitReport.mock.calls[0][0]).toMatch(
      /^mailto:[^?]*\?subject=FitGen%20App%20Report&body=Timer%20froze%20%26%20skipped%20set%20%232$/
    );
    expect(input.value).toBe("");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("clears typed text and invokes onClose when Cancel is clicked", () => {
    const onClose = vi.fn();
    render(<ReportIssueModal isOpen onClose={onClose} />);

    const input = screen.getByLabelText<HTMLInputElement>("Reason for report");
    fireEvent.change(input, { target: { value: "Draft issue note" } });
    expect(input.value).toBe("Draft issue note");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(input.value).toBe("");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
