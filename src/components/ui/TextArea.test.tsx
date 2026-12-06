// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MAX_TEXT_INPUT_LENGTH } from "../../shared/inputLimits";
import TextArea from "./TextArea";

describe("TextArea", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders default rows=4 and maxLength=MAX_TEXT_INPUT_LENGTH and forwards native textarea props", () => {
    const onChange = vi.fn();

    const { rerender } = render(
      <TextArea
        aria-label="Session notes"
        name="notes"
        value="Felt strong"
        placeholder="How did it feel?"
        required
        onChange={onChange}
      />
    );

    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", {
      name: "Session notes",
    });
    expect(textarea.rows).toBe(4);
    expect(textarea.maxLength).toBe(MAX_TEXT_INPUT_LENGTH);
    expect(textarea.value).toBe("Felt strong");
    expect(textarea.placeholder).toBe("How did it feel?");
    expect(textarea.disabled).toBe(false);
    expect(textarea.required).toBe(true);
    expect(textarea.name).toBe("notes");

    fireEvent.change(textarea, { target: { value: "Updated notes" } });
    expect(onChange).toHaveBeenCalledTimes(1);

    rerender(
      <TextArea
        aria-label="Session notes"
        name="notes"
        value="Felt strong"
        placeholder="How did it feel?"
        disabled
        required
        onChange={onChange}
      />
    );
    expect(
      screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Session notes" }).disabled
    ).toBe(true);
  });

  it("associates label with generated id, preserves explicit id, and omits label when not provided", () => {
    const { container, rerender } = render(
      <TextArea label="Injuries or limitations" value="" onChange={vi.fn()} />
    );

    const autoTextarea = screen.getByLabelText<HTMLTextAreaElement>("Injuries or limitations");
    const autoLabel = container.querySelector("label");
    expect(autoTextarea.id.length).toBeGreaterThan(0);
    expect(autoLabel?.getAttribute("for")).toBe(autoTextarea.id);

    rerender(
      <TextArea id="custom-notes-id" label="Focus areas" value="" onChange={vi.fn()} />
    );
    const customTextarea = screen.getByLabelText<HTMLTextAreaElement>("Focus areas");
    expect(customTextarea.id).toBe("custom-notes-id");
    expect(container.querySelector("label")?.getAttribute("for")).toBe("custom-notes-id");

    rerender(<TextArea aria-label="Unlabeled notes" value="" onChange={vi.fn()} />);
    expect(container.querySelector("label")).toBeNull();
    expect(screen.getByRole("textbox", { name: "Unlabeled notes" })).toBeTruthy();
  });

  it.each<boolean | undefined>([undefined, false])(
    "omits character counter when showCounter is %s",
    (showCounter) => {
      render(
        <TextArea
          label="Feedback"
          value="Short note"
          showCounter={showCounter}
          onChange={vi.fn()}
        />
      );

      expect(screen.queryByText(new RegExp(`/\\s*${MAX_TEXT_INPUT_LENGTH}`))).toBeNull();
      expect(screen.getByLabelText("Feedback").getAttribute("aria-describedby")).toBeNull();
    }
  );

  it("renders counter text, wires aria-describedby, and preserves caller aria-describedby IDs", () => {
    const { rerender } = render(
      <TextArea label="Feedback" value="" showCounter onChange={vi.fn()} />
    );

    const defaultCounter = screen.getByText("0 / 500");
    expect(defaultCounter.id.length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Feedback").getAttribute("aria-describedby")).toBe(
      defaultCounter.id
    );

    rerender(
      <TextArea
        id="issue-desc"
        label="Feedback"
        value="Hello"
        maxLength={200}
        showCounter
        aria-describedby="hint-a hint-b"
        onChange={vi.fn()}
      />
    );

    const customCounter = screen.getByText("5 / 200");
    expect(customCounter.id.length).toBeGreaterThan(0);
    const describedByIds = (
      screen.getByLabelText("Feedback").getAttribute("aria-describedby") ?? ""
    ).split(/\s+/);
    expect(describedByIds).toContain("hint-a");
    expect(describedByIds).toContain("hint-b");
    expect(describedByIds).toContain(customCounter.id);
  });

  it.each<{
    maxLength?: number;
    length: number;
    expectedText: string;
    nearLimit: string | null;
  }>([
    { length: 449, expectedText: "449 / 500", nearLimit: null },
    { length: 450, expectedText: "450 / 500", nearLimit: "true" },
    { length: 500, expectedText: "500 / 500", nearLimit: "true" },
    { maxLength: 200, length: 179, expectedText: "179 / 200", nearLimit: null },
    { maxLength: 200, length: 180, expectedText: "180 / 200", nearLimit: "true" },
  ])(
    "sets data-near-limit=$nearLimit for $expectedText",
    ({ maxLength, length, expectedText, nearLimit }) => {
      render(
        <TextArea
          label="Notes"
          value={"x".repeat(length)}
          maxLength={maxLength}
          showCounter
          onChange={vi.fn()}
        />
      );

      expect(screen.getByText(expectedText).getAttribute("data-near-limit")).toBe(
        nearLimit
      );
    }
  );

  it("renders zero inline style attributes on any element", () => {
    const { container } = render(
      <TextArea
        label="Notes"
        value={"x".repeat(460)}
        showCounter
        onChange={vi.fn()}
      />
    );

    expect(container.querySelectorAll("[style]")).toHaveLength(0);
  });
});
