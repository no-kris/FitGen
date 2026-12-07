// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import ExerciseAlternativeList from "./ExerciseAlternativeList";

describe("ExerciseAlternativeList", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it.each([
    { label: "undefined", alternatives: undefined },
    { label: "null", alternatives: null },
    { label: "empty array", alternatives: [] },
  ])(
    "renders nothing when alternatives is $label",
    ({ alternatives }) => {
      const { container } = render(
        <ExerciseAlternativeList
          alternatives={alternatives}
          onSelect={vi.fn()}
        />
      );

      expect(container.firstChild).toBeNull();
      expect(screen.queryByText("Select Alternative")).toBeNull();
      expect(screen.queryByRole("button")).toBeNull();
    }
  );

  it("renders prompt and alternative buttons, and invokes onSelect with the clicked alternative name", () => {
    const onSelect = vi.fn();

    render(
      <ExerciseAlternativeList
        alternatives={["Dumbbell Press", "Incline Press"]}
        onSelect={onSelect}
      />
    );

    expect(screen.getByText("Select Alternative")).not.toBeNull();

    const dumbbellBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: "Dumbbell Press",
    });
    const inclineBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: "Incline Press",
    });

    expect(dumbbellBtn.disabled).toBe(false);
    expect(dumbbellBtn.getAttribute("aria-busy")).toBe("false");
    expect(inclineBtn.getAttribute("aria-busy")).toBe("false");

    fireEvent.click(inclineBtn);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith("Incline Press");
  });

  it("renders Swapping... with aria-busy=true only on the matching pendingAlternative", () => {
    render(
      <ExerciseAlternativeList
        alternatives={["Dumbbell Press", "Incline Press"]}
        pendingAlternative="Dumbbell Press"
        onSelect={vi.fn()}
      />
    );

    const swappingBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: /swapping/i,
    });
    const inclineBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: "Incline Press",
    });

    expect(swappingBtn.getAttribute("aria-busy")).toBe("true");
    expect(
      screen.queryByRole("button", { name: "Dumbbell Press" })
    ).toBeNull();
    expect(inclineBtn.getAttribute("aria-busy")).toBe("false");
  });

  it("disables all alternative buttons and prevents onSelect when isDisabled is true", () => {
    const onSelect = vi.fn();

    render(
      <ExerciseAlternativeList
        alternatives={["Dumbbell Press", "Incline Press"]}
        isDisabled
        onSelect={onSelect}
      />
    );

    const dumbbellBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: "Dumbbell Press",
    });
    const inclineBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: "Incline Press",
    });

    expect(dumbbellBtn.disabled).toBe(true);
    expect(inclineBtn.disabled).toBe(true);

    fireEvent.click(dumbbellBtn);
    fireEvent.click(inclineBtn);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
