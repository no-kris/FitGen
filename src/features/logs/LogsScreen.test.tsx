// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { DataContext, type DataContextValue } from "../../context/DataContext";
import type { SetLog, WorkoutLogEntry } from "../../types";
import LogsScreen from "./LogsScreen";

interface LegacyLogEntry {
  workout: { weekNumber?: number; dayName?: string; focus?: string; date?: string };
  duration?: number;
  logs?: Array<{ name?: string; exercise?: string; sets: number | string | SetLog[]; reps?: string | number; weight?: string | number }>;
}

type TestWorkout = WorkoutLogEntry | LegacyLogEntry;

function renderLogsScreen(workouts: TestWorkout[]) {
  const value = { workouts: workouts as unknown as WorkoutLogEntry[] } as DataContextValue;
  return render(
    <DataContext.Provider value={value}>
      <LogsScreen />
    </DataContext.Provider>
  );
}

describe("LogsScreen", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders DATA LOGS heading and empty state when no workouts have been logged", () => {
    renderLogsScreen([]);
    expect(screen.getByRole("heading", { name: "DATA LOGS" })).toBeTruthy();
    expect(screen.getByText(/no entries recorded/i)).toBeTruthy();
  });

  it("renders canonical flat workout entry and toggles View Details / Hide details with aria-expanded", () => {
    const completedAt = "2026-11-20T15:30:00.000Z";
    renderLogsScreen([
      {
        id: "flat-1",
        weekNumber: 1,
        dayNumber: 1,
        dayName: "Monday",
        focus: "Push",
        duration: 2700,
        completedAt,
        logs: [
          {
            name: "Bench Press",
            sets: [
              { weight: "135", reps: "10", completed: true },
              { weight: "155", reps: "8", completed: false },
            ],
          },
          { name: "Tricep Dip", sets: [{ weight: "0", reps: "12", completed: false }] },
        ],
      },
    ]);

    expect(screen.getByText("Monday")).toBeTruthy();
    expect(screen.getByText("Push")).toBeTruthy();
    expect(screen.getByText(/45 minutes \/ 2 exercises/i)).toBeTruthy();
    expect(screen.getByText(new Date(completedAt).toLocaleDateString())).toBeTruthy();

    const viewBtn = screen.getByRole<HTMLButtonElement>("button", { name: /view details/i });
    expect(viewBtn.type).toBe("button");
    expect(viewBtn.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(viewBtn);

    expect(screen.getByText("Bench Press")).toBeTruthy();
    expect(screen.getByText(/set 1: 135lbs x 10 reps/i)).toBeTruthy();
    expect(screen.queryByText(/155lbs/i)).toBeNull();
    expect(screen.getByText("Tricep Dip")).toBeTruthy();
    expect(screen.getByText(/no completed sets/i)).toBeTruthy();

    const hideBtn = screen.getByRole<HTMLButtonElement>("button", { name: "Hide details" });
    expect(hideBtn.type).toBe("button");
    expect(hideBtn.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(hideBtn);

    expect(screen.queryByText("Bench Press")).toBeNull();
    expect(screen.getByRole("button", { name: /view details/i }).getAttribute("aria-expanded")).toBe("false");
  });

  it("renders legacy nested workout.* entries with scalar sets without crashing", () => {
    const legacyDate = "2026-10-15T12:00:00.000Z";
    renderLogsScreen([
      {
        workout: { weekNumber: 1, dayName: "Wednesday", focus: "Pull", date: legacyDate },
        duration: 1800,
        logs: [{ exercise: "Barbell Row", sets: 3, reps: "8-10", weight: "115" }],
      },
    ]);

    expect(screen.getByText("Wednesday")).toBeTruthy();
    expect(screen.getByText("Pull")).toBeTruthy();
    expect(screen.getByText(/30 minutes \/ 1 exercises/i)).toBeTruthy();
    expect(screen.getByText(new Date(legacyDate).toLocaleDateString())).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /view details/i }));
    expect(screen.getByText("Barbell Row")).toBeTruthy();
    expect(screen.getByText(/3 sets \/ 8-10 reps \/ 115 lbs/i)).toBeTruthy();
  });

  it("renders mixed flat and legacy entries newest-first, expands independently, and does not mutate input array", () => {
    const entries: TestWorkout[] = [
      {
        workout: { weekNumber: 1, dayName: "Monday", focus: "Legacy Push", date: "2026-10-01T10:00:00.000Z" },
        duration: 1200,
        logs: [{ name: "Push-up", sets: [{ weight: "0", reps: "20", completed: true }] }],
      },
      {
        id: "flat-newest",
        weekNumber: 2,
        dayNumber: 3,
        dayName: "Friday",
        focus: "Flat Legs",
        duration: 2400,
        completedAt: "2026-11-22T10:00:00.000Z",
        logs: [{ name: "Back Squat", sets: [{ weight: "225", reps: "5", completed: true }] }],
      },
    ];
    const originalFirst = entries[0];

    renderLogsScreen(entries);

    expect(entries[0]).toBe(originalFirst);
    const detailButtons = screen.getAllByRole("button", { name: /view details/i });
    expect(detailButtons).toHaveLength(2);

    fireEvent.click(detailButtons[0]);
    expect(screen.getByText("Back Squat")).toBeTruthy();
    expect(screen.queryByText("Push-up")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /view details/i }));
    expect(screen.getByText("Push-up")).toBeTruthy();
    expect(screen.queryByText("Back Squat")).toBeNull();
  });

  it("works with DataContext.Provider alone without AuthContext", () => {
    renderLogsScreen([
      {
        id: "direct-1",
        weekNumber: 1,
        dayNumber: 1,
        dayName: "Tuesday",
        focus: "Upper",
        duration: 1800,
        completedAt: "2026-11-25T10:00:00.000Z",
        logs: [],
      },
    ]);

    expect(screen.getByText("Tuesday")).toBeTruthy();
    expect(screen.getByText("Upper")).toBeTruthy();
  });
});
