import { describe, it, expect } from "vitest";
import type {
  SyncStatus,
  UserProfile,
  WorkoutLogEntry,
  WorkoutLogPayload,
  WorkoutPlan,
} from "../types";
import type { RawWorkoutInput } from "../services/firebase/firestoreServices";
import {
  EMPTY_DATA_STATE,
  EMPTY_WORKOUTS,
  SYNC_ERRORS,
  applyCommittedDocSnapshot,
  assertReadyForCloudWrite,
  buildLocalWorkoutEntry,
  clearPendingDocPatches,
  commitDocPatch,
  createDocSyncState,
  deriveDocFields,
  enqueueDocPatch,
  rollbackDocPatch,
  toError,
  upsertWorkoutById,
} from "./userDataState";

function makePlan(programName: string): WorkoutPlan {
  return { programName, totalWeeks: 4, weeks: [] };
}

function makeProfile(goal: string): UserProfile {
  return {
    goal,
    level: "intermediate",
    selectedDays: ["Monday", "Wednesday", "Friday"],
    equipment: "full gym",
  };
}

function makeWorkout(
  id: string,
  overrides: Partial<WorkoutLogEntry> = {}
): WorkoutLogEntry {
  return {
    id,
    weekNumber: 1,
    dayNumber: 1,
    dayName: "Monday",
    focus: "Push",
    logs: [],
    duration: 1800,
    completedAt: "2026-11-20T10:00:00.000Z",
    ...overrides,
  };
}

describe("userDataState", () => {
  describe("DocSyncState transitions", () => {
    it("initializes defaults, derives fields, and clears pending patches", () => {
      expect(EMPTY_DATA_STATE).toEqual({
        ownerUid: null,
        profile: null,
        plan: null,
        workouts: EMPTY_WORKOUTS,
      });

      const base = createDocSyncState({
        plan: makePlan("Initial"),
        profile: makeProfile("strength"),
      });
      expect(deriveDocFields(base)).toEqual({
        plan: makePlan("Initial"),
        profile: makeProfile("strength"),
      });

      const enqueued = enqueueDocPatch(base, {
        hasPlan: true,
        plan: makePlan("Draft"),
        hasProfile: false,
      });
      expect(enqueued.fields.plan).toEqual(makePlan("Draft"));
      expect(enqueued.fields.profile).toEqual(makeProfile("strength"));

      const cleared = clearPendingDocPatches(enqueued.state);
      expect(cleared.pending).toEqual([]);
      expect(deriveDocFields(cleared)).toEqual({
        plan: makePlan("Initial"),
        profile: makeProfile("strength"),
      });
    });

    it("enqueues, commits, and rolls back doc patches cleanly", () => {
      const base = createDocSyncState({
        plan: makePlan("P1"),
        profile: makeProfile("muscle"),
      });

      const p1 = enqueueDocPatch(base, {
        hasPlan: true,
        plan: makePlan("P2"),
        hasProfile: true,
        profile: makeProfile("strength"),
      });
      expect(p1.fields).toEqual({
        plan: makePlan("P2"),
        profile: makeProfile("strength"),
      });

      const committed = commitDocPatch(p1.state, p1.patchId);
      expect(committed.state.pending).toEqual([]);
      expect(committed.state.committed).toEqual({
        plan: makePlan("P2"),
        profile: makeProfile("strength"),
      });
      expect(committed.fields).toEqual(committed.state.committed);

      const p2 = enqueueDocPatch(committed.state, {
        hasPlan: true,
        plan: null,
        hasProfile: true,
        profile: null,
      });
      expect(p2.fields).toEqual({ plan: null, profile: null });

      const rolledBack = rollbackDocPatch(p2.state, p2.patchId);
      expect(rolledBack.state.pending).toEqual([]);
      expect(rolledBack.fields).toEqual({
        plan: makePlan("P2"),
        profile: makeProfile("strength"),
      });
    });

    it("applies live cloud snapshots to untouched fields during a pending patch and rolls back to live baseline", () => {
      const base = createDocSyncState({
        plan: makePlan("Cloud Plan 1"),
        profile: makeProfile("Initial Goal"),
      });

      const pendingPlan = enqueueDocPatch(base, {
        hasPlan: true,
        plan: makePlan("Optimistic Plan"),
        hasProfile: false,
      });

      const afterSnap = applyCommittedDocSnapshot(pendingPlan.state, {
        plan: makePlan("Cloud Plan 2"),
        profile: makeProfile("Remote Goal"),
      });

      expect(afterSnap.fields).toEqual({
        plan: makePlan("Optimistic Plan"),
        profile: makeProfile("Remote Goal"),
      });

      const rolledBack = rollbackDocPatch(afterSnap.state, pendingPlan.patchId);
      expect(rolledBack.fields).toEqual({
        plan: makePlan("Cloud Plan 2"),
        profile: makeProfile("Remote Goal"),
      });
    });

    it("handles overlapping patches when #1 rolls back or #2 commits before #1 settles", () => {
      const base = createDocSyncState({
        plan: makePlan("Base"),
        profile: makeProfile("Base Goal"),
      });

      const p1 = enqueueDocPatch(base, {
        hasPlan: true,
        plan: makePlan("Patch 1"),
        hasProfile: false,
      });
      const p2 = enqueueDocPatch(p1.state, {
        hasPlan: true,
        plan: makePlan("Patch 2"),
        hasProfile: false,
      });

      // #1 fails while #2 is still pending -> keeps #2
      const afterP1Rollback = rollbackDocPatch(p2.state, p1.patchId);
      expect(afterP1Rollback.fields.plan).toEqual(makePlan("Patch 2"));

      // #2 commits before #1 settles -> #1 settling later must not overwrite #2
      const afterP2Commit = commitDocPatch(p2.state, p2.patchId);
      expect(afterP2Commit.fields.plan).toEqual(makePlan("Patch 2"));

      const afterLateP1Commit = commitDocPatch(afterP2Commit.state, p1.patchId);
      expect(afterLateP1Commit.fields.plan).toEqual(makePlan("Patch 2"));

      const afterLateP1Rollback = rollbackDocPatch(
        afterP2Commit.state,
        p1.patchId
      );
      expect(afterLateP1Rollback.fields.plan).toEqual(makePlan("Patch 2"));
    });
  });

  describe("upsertWorkoutById", () => {
    it("appends new entries and replaces matching ids in place without mutating input", () => {
      const w1 = makeWorkout("w-1", { focus: "Push" });
      const w2 = makeWorkout("w-2", { focus: "Pull" });
      const original = [w1, w2];

      const w3 = makeWorkout("w-3", { focus: "Legs" });
      const appended = upsertWorkoutById(original, w3);
      expect(appended).toEqual([w1, w2, w3]);
      expect(original).toEqual([w1, w2]);

      const updatedW1 = makeWorkout("w-1", { focus: "Upper Push", duration: 2100 });
      const replaced = upsertWorkoutById(appended, updatedW1);
      expect(replaced).toEqual([updatedW1, w2, w3]);
      expect(replaced).toHaveLength(3);
      expect(appended[0]).toBe(w1);
    });
  });

  describe("buildLocalWorkoutEntry", () => {
    it.each<{
      label: string;
      input: WorkoutLogPayload | RawWorkoutInput;
      fallback: string;
      expected: WorkoutLogEntry;
    }>([
      {
        label: "flat canonical payload",
        input: {
          weekNumber: 2,
          dayNumber: 3,
          dayName: "Wednesday",
          focus: "Pull",
          logs: [{ name: "Row", sets: [{ weight: "135", reps: "8", completed: true }] }],
          duration: 2200,
          completedAt: "2026-11-25T09:00:00.000Z",
        },
        fallback: "2026-11-25T10:00:00.000Z",
        expected: {
          id: "local-1",
          weekNumber: 2,
          dayNumber: 3,
          dayName: "Wednesday",
          focus: "Pull",
          logs: [{ name: "Row", sets: [{ weight: "135", reps: "8", completed: true }] }],
          duration: 2200,
          completedAt: "2026-11-25T09:00:00.000Z",
        },
      },
      {
        label: "legacy nested workout payload",
        input: {
          workout: {
            weekNumber: 1,
            dayNumber: 2,
            dayName: "Tuesday",
            focus: "Legs",
            date: "2026-10-01T15:30:00.000Z",
            exercises: [{ name: "Squat" }],
          },
          logs: [],
          duration: 1500,
        },
        fallback: "2026-11-25T10:00:00.000Z",
        expected: {
          id: "local-1",
          weekNumber: 1,
          dayNumber: 2,
          dayName: "Tuesday",
          focus: "Legs",
          logs: [],
          duration: 1500,
          completedAt: "2026-10-01T15:30:00.000Z",
        },
      },
      {
        label: "missing and invalid fields with fallback timestamp",
        input: {
          weekNumber: -2,
          dayNumber: Number.NaN,
          dayName: 123,
          focus: null,
          logs: "invalid",
          duration: -50,
        },
        fallback: "2026-11-25T10:00:00.000Z",
        expected: {
          id: "local-1",
          weekNumber: 0,
          dayNumber: null,
          dayName: "",
          focus: "",
          logs: [],
          duration: 0,
          completedAt: "2026-11-25T10:00:00.000Z",
        },
      },
    ])("normalizes $label", ({ input, fallback, expected }) => {
      const normalized = buildLocalWorkoutEntry("local-1", input, fallback);
      expect(normalized).toEqual(expected);
      expect(Object.keys(normalized).sort()).toEqual([
        "completedAt",
        "dayName",
        "dayNumber",
        "duration",
        "focus",
        "id",
        "logs",
        "weekNumber",
      ]);
    });
  });

  describe("assertReadyForCloudWrite", () => {
    it.each<{
      label: string;
      uid: string | null;
      status: SyncStatus;
      failedMessage?: string;
      expectedError: string | null;
    }>([
      { label: "logged out while loading", uid: null, status: "loading", expectedError: null },
      { label: "logged out while error", uid: null, status: "error", expectedError: null },
      { label: "signed in and ready", uid: "u-1", status: "ready", expectedError: null },
      {
        label: "signed in while loading",
        uid: "u-1",
        status: "loading",
        expectedError: SYNC_ERRORS.PENDING,
      },
      {
        label: "signed in on error with default message",
        uid: "u-1",
        status: "error",
        expectedError: SYNC_ERRORS.FAILED_DEFAULT,
      },
      {
        label: "signed in on error with savePlan message",
        uid: "u-1",
        status: "error",
        failedMessage: SYNC_ERRORS.FAILED_SAVE_PLAN,
        expectedError: SYNC_ERRORS.FAILED_SAVE_PLAN,
      },
      {
        label: "signed in on error with reset message",
        uid: "u-1",
        status: "error",
        failedMessage: SYNC_ERRORS.FAILED_RESET,
        expectedError: SYNC_ERRORS.FAILED_RESET,
      },
    ])("$label", ({ uid, status, failedMessage, expectedError }) => {
      if (expectedError === null) {
        expect(() =>
          assertReadyForCloudWrite(uid, status, failedMessage)
        ).not.toThrow();
      } else {
        expect(() =>
          assertReadyForCloudWrite(uid, status, failedMessage)
        ).toThrow(expectedError);
      }
    });
  });

  describe("toError", () => {
    it("preserves Error instances by reference and wraps non-Error values", () => {
      const original = new Error("boom");
      expect(toError(original)).toBe(original);

      const wrappedStr = toError("plain failure");
      expect(wrappedStr).toBeInstanceOf(Error);
      expect(wrappedStr.message).toBe("plain failure");

      const wrappedNum = toError(404);
      expect(wrappedNum).toBeInstanceOf(Error);
      expect(wrappedNum.message).toBe("404");
    });
  });
});
