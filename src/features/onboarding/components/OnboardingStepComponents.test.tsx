// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import type { ProfileFormData } from "../../../types";
import DisplayStep from "./DisplayStep";
import InputStep from "./InputStep";
import SliderStep from "./SliderStep";
import Slider from "./Slider";

function makeFormData(overrides: Partial<ProfileFormData> = {}): ProfileFormData {
  return {
    goal: "build muscle",
    level: "beginner",
    selectedDays: ["Monday", "Wednesday", "Friday"],
    equipment: "full gym",
    duration: 60,
    weeks: 6,
    exclusions: "",
    priorities: "",
    ...overrides,
  };
}

describe("Onboarding step components", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("DisplayStep reflects single-select state with type=button, aria-pressed, and btn-selected", () => {
    const handleClick = vi.fn();
    render(
      <DisplayStep
        item="goal"
        list={["build muscle", "lose weight", "gain strength"]}
        formData={makeFormData({ goal: "lose weight" })}
        handleClick={handleClick}
      />
    );

    const selectedBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: "LOSE WEIGHT",
    });
    const otherBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: "GAIN STRENGTH",
    });

    expect(selectedBtn.getAttribute("type")).toBe("button");
    expect(selectedBtn.getAttribute("aria-pressed")).toBe("true");
    expect(selectedBtn.classList.contains("btn-selected")).toBe(true);

    expect(otherBtn.getAttribute("type")).toBe("button");
    expect(otherBtn.getAttribute("aria-pressed")).toBe("false");
    expect(otherBtn.classList.contains("btn-selected")).toBe(false);

    fireEvent.click(otherBtn);
    expect(handleClick).toHaveBeenCalledTimes(1);
    expect(handleClick).toHaveBeenCalledWith("gain strength");
  });

  it("DisplayStep reflects multi-select selectedDays state and forwards clicked day", () => {
    const handleClick = vi.fn();
    render(
      <DisplayStep
        item="selectedDays"
        list={["Monday", "Tuesday", "Wednesday"]}
        formData={makeFormData({ selectedDays: ["Monday", "Wednesday"] })}
        handleClick={handleClick}
      />
    );

    const mondayBtn = screen.getByRole("button", { name: "MONDAY" });
    const tuesdayBtn = screen.getByRole("button", { name: "TUESDAY" });
    const wednesdayBtn = screen.getByRole("button", { name: "WEDNESDAY" });

    expect(mondayBtn.getAttribute("aria-pressed")).toBe("true");
    expect(mondayBtn.classList.contains("btn-selected")).toBe(true);
    expect(tuesdayBtn.getAttribute("aria-pressed")).toBe("false");
    expect(tuesdayBtn.classList.contains("btn-selected")).toBe(false);
    expect(wednesdayBtn.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(tuesdayBtn);
    expect(handleClick).toHaveBeenCalledWith("Tuesday");
  });

  it('InputStep associates its label with the input and sets "None" via the No <label> button', () => {
    const handleChange = vi.fn();
    render(
      <InputStep
        label="Constraints"
        value="knee pain"
        placeholder="e.g. knee pain"
        handleChange={handleChange}
      />
    );

    const input = screen.getByLabelText<HTMLInputElement>("Constraints");
    expect(input.value).toBe("knee pain");
    expect(input.placeholder).toBe("e.g. knee pain");

    fireEvent.change(input, { target: { value: "lower back" } });
    expect(handleChange).toHaveBeenCalledTimes(1);

    const noneBtn = screen.getByRole("button", { name: "No Constraints" });
    expect(noneBtn.getAttribute("type")).toBe("button");
    fireEvent.click(noneBtn);
    expect(handleChange).toHaveBeenLastCalledWith({
      target: { value: "None" },
    });
  });

  it("SliderStep associates label htmlFor with the range slider, displays unit readout, and Slider supports ariaLabel", () => {
    const handleStepChange = vi.fn();
    render(
      <SliderStep
        label="Workout Duration"
        value={45}
        options={{ min: 15, max: 120, step: 1, unit: "min" }}
        handleChange={handleStepChange}
      />
    );

    expect(screen.getByText("45 min")).toBeTruthy();
    const stepSlider = screen.getByRole<HTMLInputElement>("slider", {
      name: "Workout Duration",
    });
    expect(stepSlider.min).toBe("15");
    expect(stepSlider.max).toBe("120");
    expect(stepSlider.step).toBe("1");
    expect(stepSlider.value).toBe("45");

    fireEvent.change(stepSlider, { target: { value: "60" } });
    expect(handleStepChange).toHaveBeenCalledTimes(1);

    cleanup();

    const handleDirectChange = vi.fn();
    render(
      <Slider
        id="custom-slider"
        ariaLabel="Intensity"
        min={1}
        max={10}
        step={1}
        value={7}
        handleChange={handleDirectChange}
      />
    );

    const directSlider = screen.getByRole<HTMLInputElement>("slider", {
      name: "Intensity",
    });
    expect(directSlider.id).toBe("custom-slider");
    expect(directSlider.value).toBe("7");
    fireEvent.change(directSlider, { target: { value: "8" } });
    expect(handleDirectChange).toHaveBeenCalledTimes(1);
  });
});
