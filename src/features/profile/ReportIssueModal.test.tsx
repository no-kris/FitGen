// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, within, cleanup } from "@testing-library/react";
import { MAX_TEXT_INPUT_LENGTH } from "../../shared/inputLimits";
import ReportIssueModal from "./ReportIssueModal";

describe("ReportIssueModal", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders nothing when closed and renders dialog, accessible textarea with counter, and type=button actions when open", () => {
    const onClose = vi.fn();
    const { rerender } = render(<ReportIssueModal isOpen={false} onClose={onClose} />);
    expect(screen.queryByRole("dialog")).toBeNull();

    rerender(<ReportIssueModal isOpen onClose={onClose} />);

    const dialog = screen.getByRole("dialog", { name: "File Report" });
    const textarea = within(dialog).getByLabelText<HTMLTextAreaElement>("Reason for report");
    expect(textarea.tagName).toBe("TEXTAREA");
    expect(textarea.rows).toBe(4);
    expect(textarea.maxLength).toBe(MAX_TEXT_INPUT_LENGTH);

    const counter = within(dialog).getByText(`0 / ${MAX_TEXT_INPUT_LENGTH}`);
    expect(counter.id.length).toBeGreaterThan(0);
    expect(textarea.getAttribute("aria-describedby")).toBe(counter.id);

    const cancelBtn = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Cancel" });
    const submitBtn = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Submit" });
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

  it("submits encoded mailto href via onSubmitReport, clears input and counter, and calls onClose", () => {
    const onClose = vi.fn();
    const onSubmitReport = vi.fn();
    render(<ReportIssueModal isOpen onClose={onClose} onSubmitReport={onSubmitReport} />);

    const textarea = screen.getByLabelText<HTMLTextAreaElement>("Reason for report");
    const reason = "Timer froze & skipped set #2";
    fireEvent.change(textarea, { target: { value: reason } });
    expect(screen.getByText(`${reason.length} / ${MAX_TEXT_INPUT_LENGTH}`)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    expect(onSubmitReport).toHaveBeenCalledTimes(1);
    expect(onSubmitReport.mock.calls[0][0]).toMatch(
      /^mailto:[^?]*\?subject=FitGen%20App%20Report&body=Timer%20froze%20%26%20skipped%20set%20%232$/
    );
    expect(textarea.value).toBe("");
    expect(screen.getByText(`0 / ${MAX_TEXT_INPUT_LENGTH}`)).toBeTruthy();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("clears typed text and resets counter when Cancel is clicked", () => {
    const onClose = vi.fn();
    render(<ReportIssueModal isOpen onClose={onClose} />);

    const textarea = screen.getByLabelText<HTMLTextAreaElement>("Reason for report");
    fireEvent.change(textarea, { target: { value: "Draft issue note" } });
    expect(textarea.value).toBe("Draft issue note");
    expect(screen.getByText(`16 / ${MAX_TEXT_INPUT_LENGTH}`)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(textarea.value).toBe("");
    expect(screen.getByText(`0 / ${MAX_TEXT_INPUT_LENGTH}`)).toBeTruthy();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
