// @vitest-environment jsdom
import { useReducer } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import { Haptics } from "@capacitor/haptics";
import { initWorkoutSessionState, workoutSessionReducer } from "./workoutSessionReducer";
import type { ActiveWorkoutSession, Exercise, ExerciseLog } from "../../types";

vi.mock("@capacitor/haptics", () => ({
  Haptics: { vibrate: vi.fn() },
}));

vi.mock("@capacitor-community/keep-awake", () => ({
  KeepAwake: { keepAwake: vi.fn(), allowSleep: vi.fn() },
}));

import WorkoutCard from "./WorkoutCard";

function ReducerWorkoutCardHarness({
  exercise,
  initialCompleted = false,
}: {
  exercise: Exercise;
  initialCompleted?: boolean;
}) {
  const workout: ActiveWorkoutSession = {
    weekNumber: 1,
    dayNumber: 1,
    dayName: "Monday",
    focus: "Legs",
    exercises: [exercise],
    logs: [{ name: exercise.name, sets: [{ weight: "135", reps: "10", completed: initialCompleted }] }],
  };
  const [session, dispatch] = useReducer(workoutSessionReducer, workout, initWorkoutSessionState);

  return (
    <WorkoutCard
      workout={session.workout!}
      logs={session.logs}
      activeRest={session.activeRest}
      onUpdateSet={(exerciseIndex, setIndex, field, value) => dispatch({ type: "UPDATE_SET", exerciseIndex, setIndex, field, value })}
      onToggleSet={(exerciseIndex, setIndex) => dispatch({ type: "TOGGLE_SET_COMPLETE", exerciseIndex, setIndex })}
      onAddSet={(exerciseIndex) => dispatch({ type: "ADD_SET", exerciseIndex })}
      onRemoveSet={(exerciseIndex, setIndex) => dispatch({ type: "REMOVE_SET", exerciseIndex, setIndex })}
      onStartRest={(exerciseIndex) => dispatch({ type: "START_REST", exerciseIndex })}
      onDismissRest={() => dispatch({ type: "DISMISS_REST" })}
    />
  );
}

describe("WorkoutCard", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  describe("reducer-backed rest timer integration", () => {
    it.each([
      { label: "2-3m range", rest: "2-3m", restSeconds: undefined, display: "3:00", seconds: 180 },
      { label: "60-90s range", rest: "60-90s", restSeconds: undefined, display: "1:30", seconds: 90 },
      { label: "N/A fallback", rest: "N/A", restSeconds: undefined, display: "1:30", seconds: 90 },
      { label: "compound 2 min 15 sec", rest: "2 min 15 sec", restSeconds: undefined, display: "2:15", seconds: 135 },
      { label: "numeric restSeconds: 45", rest: "90s", restSeconds: 45, display: "0:45", seconds: 45 },
    ])("starts rest at $display for $label, dismisses after $seconds s, and triggers haptics", ({ rest, restSeconds, display, seconds }) => {
      render(
        <ReducerWorkoutCardHarness
          exercise={{
            name: "Barbell Squat",
            sets: 1,
            reps: "8-10",
            rest,
            ...(restSeconds !== undefined ? { restSeconds } : {}),
          }}
        />
      );

      fireEvent.click(screen.getByRole("button", { name: "Complete set 1 for Barbell Squat" }));

      expect(screen.getByText("Resting")).toBeTruthy();
      expect(screen.queryByText("NaN:NaN")).toBeNull();
      expect(screen.getByText(display)).toBeTruthy();

      act(() => {
        vi.advanceTimersByTime(seconds * 1000);
      });

      expect(screen.queryByText("Resting")).toBeNull();
      expect(Haptics.vibrate).toHaveBeenCalledWith({ duration: 1000 });
    });

    it("does not start a rest timer when uncompleting a completed set", () => {
      render(
        <ReducerWorkoutCardHarness
          exercise={{ name: "Barbell Squat", sets: 1, reps: "8-10", rest: "90s" }}
          initialCompleted
        />
      );

      fireEvent.click(screen.getByRole("button", { name: "Mark set 1 incomplete for Barbell Squat" }));
      expect(screen.queryByText("Resting")).toBeNull();
    });
  });

  describe("presentational callbacks and accessibility", () => {
    const workout = { exercises: [{ name: "Bench Press", sets: 2, reps: "8-10", rest: "90s" }] };
    const makeCallbacks = () => ({
      onUpdateSet: vi.fn(),
      onToggleSet: vi.fn(),
      onAddSet: vi.fn(),
      onRemoveSet: vi.fn(),
      onStartRest: vi.fn(),
      onDismissRest: vi.fn(),
    });

    it("exposes accessible set controls and delegates update, toggle/startRest, remove, and addSet callbacks", () => {
      const callbacks = makeCallbacks();
      const logs: ExerciseLog[] = [{ name: "Bench Press", sets: [{ weight: "135", reps: "10", completed: false }] }];

      render(<WorkoutCard workout={workout} logs={logs} activeRest={null} {...callbacks} />);

      fireEvent.change(screen.getByLabelText("Set 1 weight for Bench Press"), { target: { value: "185" } });
      fireEvent.change(screen.getByLabelText("Set 1 reps for Bench Press"), { target: { value: "8" } });
      expect(callbacks.onUpdateSet).toHaveBeenNthCalledWith(1, 0, 0, "weight", "185");
      expect(callbacks.onUpdateSet).toHaveBeenNthCalledWith(2, 0, 0, "reps", "8");

      const toggleBtn = screen.getByRole("button", { name: "Complete set 1 for Bench Press" });
      expect(toggleBtn.getAttribute("aria-pressed")).toBe("false");
      fireEvent.click(toggleBtn);
      expect(callbacks.onToggleSet).toHaveBeenCalledWith(0, 0);
      expect(callbacks.onStartRest).toHaveBeenCalledWith(0);

      fireEvent.click(screen.getByRole("button", { name: "Remove set 1 for Bench Press" }));
      expect(callbacks.onRemoveSet).toHaveBeenCalledWith(0, 0);

      fireEvent.click(screen.getByRole("button", { name: /add set/i }));
      expect(callbacks.onAddSet).toHaveBeenCalledWith(0);
    });

    it("hides delete button, sets aria-pressed=true, and skips onStartRest for completed sets", () => {
      const callbacks = makeCallbacks();
      const logs: ExerciseLog[] = [{ name: "Bench Press", sets: [{ weight: "135", reps: "10", completed: true }] }];

      render(<WorkoutCard workout={workout} logs={logs} activeRest={null} {...callbacks} />);

      const toggleBtn = screen.getByRole("button", { name: "Mark set 1 incomplete for Bench Press" });
      expect(toggleBtn.getAttribute("aria-pressed")).toBe("true");
      expect(screen.queryByRole("button", { name: "Remove set 1 for Bench Press" })).toBeNull();

      fireEvent.click(toggleBtn);
      expect(callbacks.onToggleSet).toHaveBeenCalledWith(0, 0);
      expect(callbacks.onStartRest).not.toHaveBeenCalled();
    });
  });
});
