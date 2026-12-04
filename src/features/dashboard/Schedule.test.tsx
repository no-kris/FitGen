// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import type { PlanDay, PlanWeek } from "../../types";
import Schedule from "./Schedule";

const SAMPLE_WEEK: PlanWeek = {
  weekNumber: 2,
  schedule: [
    {
      dayNumber: 1,
      dayName: "Monday",
      focus: "Upper Push",
      exercises: [
        { name: "Bench Press", sets: 4, reps: "6-8", rest: "120s" },
        { name: "Overhead Press", sets: 3, reps: "8-10", rest: "90s" },
      ],
    },
    {
      dayNumber: 2,
      dayName: "Wednesday",
      focus: "Lower Body",
      exercises: [
        { name: "Back Squat", sets: 4, reps: "5", rest: "180s" },
      ],
    },
  ],
};

describe("Schedule", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders day cards with focus, exercise indices, sets x reps, and accessible action buttons", () => {
    const setDetails = vi.fn();
    const onStartWorkout = vi.fn();

    render(
      <Schedule
        currentWeek={SAMPLE_WEEK}
        setDetails={setDetails}
        onCompleted={() => false}
        onStartWorkout={onStartWorkout}
      />
    );

    expect(screen.getByRole("heading", { name: "Monday" })).toBeTruthy();
    expect(screen.getByText("Upper Push")).toBeTruthy();
    expect(screen.getAllByText("E1")).toHaveLength(2);
    expect(screen.getByText("Bench Press")).toBeTruthy();
    expect(screen.getByText("4x6-8")).toBeTruthy();
    expect(screen.getByText("E2")).toBeTruthy();
    expect(screen.getByText("Overhead Press")).toBeTruthy();
    expect(screen.getByText("3x8-10")).toBeTruthy();

    expect(screen.getByRole("heading", { name: "Wednesday" })).toBeTruthy();
    expect(screen.getByText("Lower Body")).toBeTruthy();
    expect(screen.getByText("Back Squat")).toBeTruthy();
    expect(screen.getByText("4x5")).toBeTruthy();
    expect(screen.queryByText("[DONE]")).toBeNull();

    const mondayDetailsBtn = screen.getByRole("button", {
      name: "View Monday workout details",
    });
    const wednesdayStartBtn = screen.getByRole("button", {
      name: "Start Wednesday workout",
    });

    expect(mondayDetailsBtn.getAttribute("type")).toBe("button");
    expect(wednesdayStartBtn.getAttribute("type")).toBe("button");

    fireEvent.click(mondayDetailsBtn);
    expect(setDetails).toHaveBeenCalledWith(0);

    fireEvent.click(
      screen.getByRole("button", { name: "View Wednesday workout details" })
    );
    expect(setDetails).toHaveBeenCalledWith(1);

    fireEvent.click(wednesdayStartBtn);
    expect(onStartWorkout).toHaveBeenCalledWith({
      ...SAMPLE_WEEK.schedule[1],
      weekNumber: 2,
    });
  });

  it("shows [DONE] and hides Settings/Start buttons for completed days while keeping pending days actionable", () => {
    const setDetails = vi.fn();
    const onStartWorkout = vi.fn();
    const isCompleted = (day: PlanDay) => day.dayName === "Monday";

    render(
      <Schedule
        currentWeek={SAMPLE_WEEK}
        setDetails={setDetails}
        onCompleted={isCompleted}
        onStartWorkout={onStartWorkout}
      />
    );

    expect(screen.getAllByText("[DONE]")).toHaveLength(1);
    expect(
      screen.queryByRole("button", { name: "View Monday workout details" })
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Start Monday workout" })
    ).toBeNull();

    const wednesdayStartBtn = screen.getByRole("button", {
      name: "Start Wednesday workout",
    });
    fireEvent.click(wednesdayStartBtn);
    expect(onStartWorkout).toHaveBeenCalledWith({
      ...SAMPLE_WEEK.schedule[1],
      weekNumber: 2,
    });
  });
});
