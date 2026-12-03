import { describe, expect, it } from "vitest";
import type { ActiveWorkoutSession, Exercise, ExerciseLog } from "../../types";
import {
  DEFAULT_FINISH_ERROR_MESSAGE, INITIAL_WORKOUT_SESSION_STATE, buildActiveWorkoutDraft,
  createInitialExerciseLogs, initWorkoutSessionState, sanitizeNumericInput,
  syncSavedLogsWithDay, workoutSessionReducer, type WorkoutAction, type WorkoutSessionState,
} from "./workoutSessionReducer";

const makeExercise = (overrides: Partial<Exercise> = {}): Exercise => ({
  name: "Bench Press", sets: 2, reps: "8-10", rest: "90s", ...overrides,
});

const makeWorkout = (overrides: Partial<ActiveWorkoutSession> = {}): ActiveWorkoutSession => ({
  weekNumber: 1, dayNumber: 1, dayName: "Day 1", focus: "Push",
  exercises: [
    makeExercise({ name: "Bench Press", sets: 2, rest: "2-3m" }),
    makeExercise({ name: "Barbell Row", sets: 3, rest: "60-90s" }),
  ],
  ...overrides,
});

const dispatch = (state: WorkoutSessionState, ...actions: WorkoutAction[]) =>
  actions.reduce(workoutSessionReducer, state);

const startActive = (workout = makeWorkout()) =>
  workoutSessionReducer(INITIAL_WORKOUT_SESSION_STATE, { type: "START_WORKOUT", workout });

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const entry of Object.values(value as Record<string, unknown>)) deepFreeze(entry);
  }
  return value;
}

describe("START_WORKOUT and createInitialExerciseLogs", () => {
  it.each([
    ["AMRAP", 3], ["3-4", 4], [0, 3], [-2, 3], [undefined, 3], [2, 2],
  ] as const)("parses exercise sets %p into %i distinct empty SetLogs", (sets, expected) => {
    const logs = createInitialExerciseLogs(
      makeWorkout({ exercises: [makeExercise({ sets: sets as Exercise["sets"] })] })
    );
    expect(logs).toHaveLength(1);
    expect(logs[0].sets).toHaveLength(expected);
    expect(logs[0].sets.every((s) => s.weight === "" && s.reps === "" && !s.completed)).toBe(true);
    if (expected >= 2) expect(logs[0].sets[0]).not.toBe(logs[0].sets[1]);
  });

  it("starts fresh ignoring pre-existing logs/elapsed, replaces active workout, and handles edge payloads", () => {
    const dirty = makeWorkout({
      logs: [{ name: "Old", sets: [{ weight: "100", reps: "5", completed: true }] }],
      elapsed: 420,
    });
    const started = startActive(dirty);
    expect(started).toEqual({
      status: "active", workout: dirty, logs: createInitialExerciseLogs(dirty),
      elapsed: 0, activeRest: null, saveError: null,
    });

    const next = makeWorkout({ dayName: "Day 2", exercises: [makeExercise({ name: "Squat", sets: 1 })] });
    const replaced = dispatch(started, { type: "START_REST", exerciseIndex: 0 }, { type: "START_WORKOUT", workout: next });
    expect(replaced).toEqual({
      status: "active", workout: next,
      logs: [{ name: "Squat", sets: [{ weight: "", reps: "", completed: false }] }],
      elapsed: 0, activeRest: null, saveError: null,
    });

    expect(startActive(makeWorkout({ exercises: undefined as unknown as Exercise[] })).logs).toEqual([]);
    expect(
      workoutSessionReducer(INITIAL_WORKOUT_SESSION_STATE, {
        type: "START_WORKOUT", workout: null as unknown as ActiveWorkoutSession,
      })
    ).toBe(INITIAL_WORKOUT_SESSION_STATE);
  });
});

describe("RESUME_WORKOUT and syncSavedLogsWithDay", () => {
  it("reconciles swapped names, fills missing exercises, trims extra logs, and clones saved sets", () => {
    const savedLogs: ExerciseLog[] = [
      { name: "Old Bench", sets: [{ weight: "135", reps: "8", completed: true }] },
      { name: "Keep Name", sets: [{ weight: "95", reps: "10", completed: false }] },
      { name: "Stale Extra", sets: [{ weight: "50", reps: "12", completed: true }] },
    ];
    const workout = makeWorkout({
      exercises: [makeExercise({ name: "Incline Press", sets: 3 }), makeExercise({ name: "", sets: 2 })],
    });
    const resumed = workoutSessionReducer(INITIAL_WORKOUT_SESSION_STATE, {
      type: "RESUME_WORKOUT", workout, savedLogs, elapsed: 185,
    });
    expect(resumed).toMatchObject({
      status: "active", elapsed: 185, activeRest: null, saveError: null,
      logs: [
        { name: "Incline Press", sets: [{ weight: "135", reps: "8", completed: true }] },
        { name: "Keep Name", sets: [{ weight: "95", reps: "10", completed: false }] },
      ],
    });

    savedLogs[0].sets[0].weight = "999";
    expect(resumed.logs[0].sets[0].weight).toBe("135");

    const expanded = syncSavedLogsWithDay(
      savedLogs.slice(0, 1),
      makeWorkout({ exercises: [makeExercise({ name: "Incline Press" }), makeExercise({ name: "Pull-Up", sets: "3-4" })] })
    );
    expect(expanded?.[1]).toEqual({
      name: "Pull-Up",
      sets: Array.from({ length: 4 }, () => ({ weight: "", reps: "", completed: false })),
    });
  });

  it("handles missing savedLogs, missing day.exercises, and invalid workout payload", () => {
    const workout = makeWorkout();
    expect(syncSavedLogsWithDay(null, workout)).toBeNull();
    expect(
      workoutSessionReducer(INITIAL_WORKOUT_SESSION_STATE, { type: "RESUME_WORKOUT", workout, savedLogs: null }).logs
    ).toEqual(createInitialExerciseLogs(workout));

    const savedLogs: ExerciseLog[] = [{ name: "Solo", sets: [{ weight: "40", reps: "12", completed: true }] }];
    const cloned = syncSavedLogsWithDay(savedLogs, null);
    expect(cloned).toEqual(savedLogs);
    expect(cloned?.[0].sets[0]).not.toBe(savedLogs[0].sets[0]);

    expect(
      workoutSessionReducer(INITIAL_WORKOUT_SESSION_STATE, {
        type: "RESUME_WORKOUT", workout: null as unknown as ActiveWorkoutSession,
      })
    ).toBe(INITIAL_WORKOUT_SESSION_STATE);
  });

  it.each([-5, Number.NaN, Number.POSITIVE_INFINITY, undefined])(
    "reads workout fallbacks and normalizes invalid elapsed %p to 0",
    (badElapsed) => {
      const workout = makeWorkout({
        logs: [{ name: "Bench Press", sets: [{ weight: "155", reps: "6", completed: true }] }],
        elapsed: badElapsed,
      });
      const resumed = workoutSessionReducer(INITIAL_WORKOUT_SESSION_STATE, { type: "RESUME_WORKOUT", workout });
      expect(resumed.elapsed).toBe(0);
      expect(resumed.logs[0].sets[0]).toEqual({ weight: "155", reps: "6", completed: true });
    }
  );
});

describe("set editing actions", () => {
  it.each([
    ["weight", "135", "135"], ["weight", "135lbs", "135"], ["weight", "12.5", "125"],
    ["reps", "-10", "10"], ["reps", "abc", ""],
  ] as const)("sanitizes UPDATE_SET %s value %p -> %p", (field, value, expected) => {
    const next = dispatch(
      startActive(),
      { type: "UPDATE_SET", exerciseIndex: 0, setIndex: 0, field, value: "99" },
      { type: "UPDATE_SET", exerciseIndex: 0, setIndex: 0, field, value }
    );
    expect(next.logs[0].sets[0][field]).toBe(expected);
    expect(sanitizeNumericInput(undefined as unknown as string)).toBe("");
  });

  it("no-ops on unchanged/invalid UPDATE_SET, toggles without touching rest, and adds/removes sets to 0", () => {
    const base = dispatch(
      startActive(makeWorkout({ exercises: [makeExercise({ sets: 1 }), makeExercise({ name: "Row", sets: 1 })] })),
      { type: "UPDATE_SET", exerciseIndex: 0, setIndex: 0, field: "weight", value: "185" },
      { type: "UPDATE_SET", exerciseIndex: 0, setIndex: 0, field: "reps", value: "5" },
      { type: "START_REST", exerciseIndex: 1, durationSeconds: 60 }
    );
    expect(dispatch(base, { type: "UPDATE_SET", exerciseIndex: 0, setIndex: 0, field: "weight", value: "185lbs" })).toBe(base);
    expect(dispatch(base, { type: "UPDATE_SET", exerciseIndex: 0, setIndex: 0, field: "completed" as unknown as "weight", value: "1" })).toBe(base);

    const done = dispatch(base, { type: "TOGGLE_SET_COMPLETE", exerciseIndex: 0, setIndex: 0 });
    expect(done.logs[0].sets[0]).toEqual({ weight: "185", reps: "5", completed: true });
    expect(done.activeRest).toEqual({ exerciseIndex: 1, durationSeconds: 60 });

    const undone = dispatch(done, { type: "TOGGLE_SET_COMPLETE", exerciseIndex: 0, setIndex: 0 });
    expect(undone.logs[0].sets[0]).toEqual({ weight: "185", reps: "5", completed: false });
    expect(undone.activeRest).toEqual({ exerciseIndex: 1, durationSeconds: 60 });

    const added = dispatch(undone, { type: "ADD_SET", exerciseIndex: 0 });
    expect(added.logs[0].sets[1]).toEqual({ weight: "", reps: "", completed: false });
    const emptied = dispatch(added, { type: "REMOVE_SET", exerciseIndex: 0, setIndex: 1 }, { type: "REMOVE_SET", exerciseIndex: 0, setIndex: 0 });
    expect(emptied.logs[0].sets).toEqual([]);
  });

  it.each([-1, 99, 0.5, Number.NaN])(
    "returns same state ref on invalid index %p across set and rest actions",
    (badIdx) => {
      const state = startActive();
      const actions: WorkoutAction[] = [
        { type: "UPDATE_SET", exerciseIndex: badIdx, setIndex: 0, field: "weight", value: "10" },
        { type: "UPDATE_SET", exerciseIndex: 0, setIndex: badIdx, field: "weight", value: "10" },
        { type: "TOGGLE_SET_COMPLETE", exerciseIndex: badIdx, setIndex: 0 },
        { type: "TOGGLE_SET_COMPLETE", exerciseIndex: 0, setIndex: badIdx },
        { type: "ADD_SET", exerciseIndex: badIdx },
        { type: "REMOVE_SET", exerciseIndex: badIdx, setIndex: 0 },
        { type: "REMOVE_SET", exerciseIndex: 0, setIndex: badIdx },
        { type: "START_REST", exerciseIndex: badIdx },
      ];
      for (const action of actions) expect(workoutSessionReducer(state, action)).toBe(state);
    }
  );
});

describe("rest timer actions", () => {
  it.each([
    [{ rest: "2-3m" }, undefined, 180], [{ rest: "60-90s" }, undefined, 90],
    [{ rest: "2 min 15 sec" }, undefined, 135], [{ rest: "N/A" }, undefined, 90],
    [{ rest: "2m", restSeconds: 45 }, undefined, 45], [{ rest: "2-3m" }, 120, 120],
    [{ rest: "2-3m", restSeconds: 45 }, -10, 45], [{ rest: "2-3m" }, Number.NaN, 180],
  ] as const)("resolves START_REST (%o, override=%p) -> %is", (exOverrides, durationSeconds, expected) => {
    const state = startActive(makeWorkout({ exercises: [makeExercise(exOverrides)] }));
    expect(dispatch(state, { type: "START_REST", exerciseIndex: 0, durationSeconds }).activeRest).toEqual({
      exerciseIndex: 0, durationSeconds: expected,
    });
  });

  it("replaces active rest and dismisses idempotently", () => {
    const active = startActive();
    expect(dispatch(active, { type: "DISMISS_REST" })).toBe(active);
    const rest1 = dispatch(active, { type: "START_REST", exerciseIndex: 0 }, { type: "START_REST", exerciseIndex: 1 });
    expect(rest1.activeRest).toEqual({ exerciseIndex: 1, durationSeconds: 90 });
    expect(dispatch(rest1, { type: "DISMISS_REST" }).activeRest).toBeNull();
  });
});

describe("finish, discard, and state guards", () => {
  it("handles FINISH_REQUEST, double-submit guard, FINISH_ERROR fallback/recovery, retry, FINISH_SUCCESS, and DISCARD", () => {
    const withRest = dispatch(
      INITIAL_WORKOUT_SESSION_STATE,
      { type: "RESUME_WORKOUT", workout: makeWorkout(), elapsed: 120 },
      { type: "START_REST", exerciseIndex: 0 }
    );
    const finishing = dispatch(withRest, { type: "FINISH_REQUEST", elapsed: 240 });
    expect(finishing).toMatchObject({ status: "finishing", elapsed: 240, activeRest: null, saveError: null });
    expect(dispatch(withRest, { type: "FINISH_REQUEST", elapsed: -1 }).elapsed).toBe(120);
    expect(dispatch(withRest, { type: "FINISH_REQUEST" }).elapsed).toBe(120);
    expect(dispatch(finishing, { type: "FINISH_REQUEST", elapsed: 300 })).toBe(finishing);

    const failed = dispatch(finishing, { type: "FINISH_ERROR", error: "  Network down  " });
    expect(failed).toMatchObject({ status: "active", activeRest: null, saveError: "Network down", elapsed: 240 });
    expect(failed.workout).toBe(withRest.workout);
    expect(failed.logs).toBe(withRest.logs);
    expect(dispatch(finishing, { type: "FINISH_ERROR", error: "   " }).saveError).toBe(DEFAULT_FINISH_ERROR_MESSAGE);
    expect(dispatch(finishing, { type: "FINISH_ERROR" }).saveError).toBe(DEFAULT_FINISH_ERROR_MESSAGE);

    const retried = dispatch(failed, { type: "FINISH_REQUEST" });
    expect(retried.saveError).toBeNull();
    expect(dispatch(retried, { type: "FINISH_SUCCESS" })).toBe(INITIAL_WORKOUT_SESSION_STATE);

    expect(dispatch(withRest, { type: "DISCARD_WORKOUT" })).toBe(INITIAL_WORKOUT_SESSION_STATE);
    expect(dispatch(INITIAL_WORKOUT_SESSION_STATE, { type: "DISCARD_WORKOUT" })).toBe(INITIAL_WORKOUT_SESSION_STATE);
    expect(dispatch(finishing, { type: "DISCARD_WORKOUT" })).toBe(finishing);
  });

  const activeOnlyActions: WorkoutAction[] = [
    { type: "UPDATE_SET", exerciseIndex: 0, setIndex: 0, field: "weight", value: "100" },
    { type: "TOGGLE_SET_COMPLETE", exerciseIndex: 0, setIndex: 0 },
    { type: "ADD_SET", exerciseIndex: 0 },
    { type: "REMOVE_SET", exerciseIndex: 0, setIndex: 0 },
    { type: "START_REST", exerciseIndex: 0 },
    { type: "FINISH_REQUEST" },
  ];

  it.each<[string, () => WorkoutSessionState, WorkoutAction[]]>([
    ["idle", () => INITIAL_WORKOUT_SESSION_STATE, [...activeOnlyActions, { type: "FINISH_SUCCESS" }, { type: "FINISH_ERROR", error: "err" }]],
    ["active", () => startActive(), [{ type: "FINISH_SUCCESS" }, { type: "FINISH_ERROR", error: "err" }]],
    ["finishing", () => dispatch(startActive(), { type: "FINISH_REQUEST" }), [
      ...activeOnlyActions, { type: "START_WORKOUT", workout: makeWorkout() },
      { type: "RESUME_WORKOUT", workout: makeWorkout() }, { type: "DISMISS_REST" },
    ]],
  ])("rejects disallowed actions in %s status", (_label, makeState, disallowed) => {
    const state = makeState();
    for (const action of disallowed) expect(workoutSessionReducer(state, action)).toBe(state);
  });
});

describe("fallback, immutability, and helper exports", () => {
  it("no-ops on unknown action and never mutates frozen input state", () => {
    const frozen = deepFreeze(dispatch(startActive(), { type: "START_REST", exerciseIndex: 0 }));
    expect(workoutSessionReducer(frozen, { type: "UNKNOWN_ACTION" } as unknown as WorkoutAction)).toBe(frozen);
    const updated = dispatch(frozen, { type: "UPDATE_SET", exerciseIndex: 0, setIndex: 0, field: "weight", value: "200" });
    expect(updated.logs[0].sets[0].weight).toBe("200");
    expect(updated.logs[1]).toBe(frozen.logs[1]);
    expect(frozen.logs[0].sets[0].weight).toBe("");
    expect(dispatch(frozen, { type: "TOGGLE_SET_COMPLETE", exerciseIndex: 0, setIndex: 0 }).logs[0].sets[0].completed).toBe(true);
    expect(dispatch(frozen, { type: "ADD_SET", exerciseIndex: 0 }).logs[0].sets).toHaveLength(3);
    expect(dispatch(frozen, { type: "REMOVE_SET", exerciseIndex: 0, setIndex: 0 }).logs[0].sets).toHaveLength(1);
    expect(dispatch(frozen, { type: "DISMISS_REST" }).activeRest).toBeNull();
  });

  it("initializes idle, fresh, and resumed sessions via initWorkoutSessionState", () => {
    expect(initWorkoutSessionState(null)).toBe(INITIAL_WORKOUT_SESSION_STATE);
    expect(initWorkoutSessionState(undefined)).toBe(INITIAL_WORKOUT_SESSION_STATE);
    expect(initWorkoutSessionState(makeWorkout({ elapsed: 0 }))).toMatchObject({ status: "active", elapsed: 0 });
    expect(initWorkoutSessionState(makeWorkout({ elapsed: 95 })).elapsed).toBe(95);
    const withLogs = makeWorkout({ logs: [{ name: "Bench Press", sets: [{ weight: "135", reps: "8", completed: true }] }] });
    expect(initWorkoutSessionState(withLogs).logs[0].sets[0].weight).toBe("135");
  });

  it("builds ActiveWorkoutDraft or null via buildActiveWorkoutDraft", () => {
    expect(buildActiveWorkoutDraft(INITIAL_WORKOUT_SESSION_STATE)).toBeNull();
    const workout = makeWorkout({ dayNumber: undefined, dayName: undefined as unknown as string, focus: undefined as unknown as string });
    const state = dispatch(INITIAL_WORKOUT_SESSION_STATE, { type: "RESUME_WORKOUT", workout, elapsed: 60 });
    expect(buildActiveWorkoutDraft(state)).toEqual({
      weekNumber: 1, dayNumber: null, dayName: "", focus: "", workout, logs: state.logs, elapsed: 60,
    });
    expect(buildActiveWorkoutDraft(state, 145)?.elapsed).toBe(145);
    expect(buildActiveWorkoutDraft(state, -5)?.elapsed).toBe(60);
    expect(buildActiveWorkoutDraft(state, Number.NaN)?.elapsed).toBe(60);
  });
});
