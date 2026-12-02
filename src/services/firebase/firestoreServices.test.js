import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

class FakeFieldValue { constructor(op) { this.op = op; } }

const mocks = vi.hoisted(() => ({
  doc: vi.fn((...a) => ({ __type: "doc", path: a.slice(1).join("/"), id: a.at(-1) })),
  collection: vi.fn((...a) => ({ __type: "collection", path: a.slice(1).join("/") })),
  query: vi.fn((colRef, ...constraints) => ({ __type: "query", colRef, constraints })),
  orderBy: vi.fn((field, direction) => ({ __type: "orderBy", field, direction })),
  setDoc: vi.fn(), getDoc: vi.fn(), deleteDoc: vi.fn(), addDoc: vi.fn(),
  getDocs: vi.fn(), onSnapshot: vi.fn(), writeBatch: vi.fn(), deleteField: vi.fn(),
}));

vi.mock("./firebaseHelper", () => ({ db: { __type: "mock-db" } }));
vi.mock("firebase/firestore", () => ({ ...mocks }));

import * as firestoreModule from "./firestoreServices";

const { firestoreService } = firestoreModule;
const currentDir = dirname(fileURLToPath(import.meta.url));
const resettable = ["setDoc", "getDoc", "deleteDoc", "addDoc", "getDocs", "onSnapshot", "writeBatch"];
const setTime = (iso) => { vi.useFakeTimers(); vi.setSystemTime(new Date(iso)); };
const workoutOps = (batch, uid) => batch.ops.filter((op) => op.ref.path.startsWith(`users/${uid}/workouts/`));

function createBatchRecorder() {
  const batches = [];
  const commitOrder = [];
  mocks.writeBatch.mockImplementation(() => {
    const idx = batches.length;
    const ops = [];
    const batch = {
      ops,
      set: vi.fn((ref, data, options) => ops.push({ type: "set", ref, data, options })),
      delete: vi.fn((ref) => ops.push({ type: "delete", ref })),
      commit: vi.fn(async () => { commitOrder.push(idx); }),
    };
    batches.push(batch);
    return batch;
  });
  return { batches, commitOrder };
}

async function withMutedConsoleError(fn) {
  const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  try { return await fn(errSpy); } finally { errSpy.mockRestore(); }
}

describe("firestoreServices", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of resettable) mocks[key].mockReset();
    mocks.deleteField.mockImplementation(() => new FakeFieldValue("deleteField"));
  });
  afterEach(() => vi.useRealTimers());

  it("splits firestoreServices.js into focused TypeScript modules and a thin barrel", () => {
    for (const file of ["firestoreServices.ts", "profilePlanService.ts", "workoutHistoryService.ts", "legacyHistoryMigration.ts", "accountDataService.ts"]) {
      expect(existsSync(resolve(currentDir, file))).toBe(true);
    }
    expect(existsSync(resolve(currentDir, "firestoreServices.js"))).toBe(false);
  });

  it("exports COLLECTIONS, sub-services, and exact 9 canonical firestoreService methods without clearUserData", () => {
    expect(firestoreModule.COLLECTIONS).toEqual({ USERS: "users", WORKOUTS: "workouts" });
    for (const name of ["profilePlanService", "workoutHistoryService", "legacyHistoryMigrationService", "accountDataService"]) {
      expect(firestoreModule[name]).toBeDefined();
    }
    expect(Object.keys(firestoreModule.workoutHistoryService).sort()).toEqual(["addWorkout", "getWorkouts", "subscribeWorkouts"]);
    expect(Object.keys(firestoreModule.legacyHistoryMigrationService)).toEqual(["migrateLegacyHistory"]);
    expect(firestoreService.clearUserData).toBeUndefined();
    expect(Object.keys(firestoreService).sort()).toEqual([
      "addWorkout", "deleteUserData", "getUserData", "getWorkouts",
      "migrateLegacyHistory", "resetUserProgram", "saveUserData", "subscribeUserData", "subscribeWorkouts",
    ]);
    for (const [sub, methods] of [
      [firestoreModule.profilePlanService, ["saveUserData", "getUserData", "subscribeUserData"]],
      [firestoreModule.workoutHistoryService, ["addWorkout", "getWorkouts", "subscribeWorkouts"]],
      [firestoreModule.legacyHistoryMigrationService, ["migrateLegacyHistory"]],
      [firestoreModule.accountDataService, ["resetUserProgram", "deleteUserData"]],
    ]) {
      for (const m of methods) expect(firestoreService[m]).toBe(sub[m]);
    }
  });

  it("stripUndefined recursively cleans nested objects and arrays without mutating input", () => {
    const input = { programName: "Hypertrophy", description: undefined, nested: { keep: "yes", drop: undefined, items: [1, undefined, { a: "x", b: undefined }, null] } };
    const snapshot = structuredClone(input);
    const cleaned = firestoreModule.stripUndefined(input);
    expect(cleaned).toEqual({ programName: "Hypertrophy", nested: { keep: "yes", items: [1, { a: "x" }, null] } });
    expect("description" in cleaned).toBe(false);
    expect(input).toEqual(snapshot);
  });

  it("stripUndefined preserves null, 0, false, empty string, Date, and non-plain FieldValue sentinels", () => {
    const date = new Date("2026-11-23T00:00:00.000Z");
    const sentinel = new FakeFieldValue("deleteField");
    const cleaned = firestoreModule.stripUndefined({ nothing: null, zero: 0, flag: false, empty: "", createdAt: date, removedField: sentinel, dropped: undefined });
    expect(cleaned).toEqual({ nothing: null, zero: 0, flag: false, empty: "", createdAt: date, removedField: sentinel });
    expect(cleaned.createdAt).toBe(date);
    expect(cleaned.removedField).toBe(sentinel);
    expect("dropped" in cleaned).toBe(false);
  });

  it("normalizeWorkoutEntry flattens legacy nested workout.* into exact 7 canonical fields", () => {
    const logs = [{ name: "Bench Press", sets: [{ weight: "135", reps: "10", completed: true }] }];
    const normalized = firestoreModule.normalizeWorkoutEntry({
      workout: { weekNumber: 2, dayNumber: 1, dayName: "Monday", focus: "Push", date: "2026-10-01T15:30:00.000Z", exercises: [{ name: "Bench Press", alternatives: ["DB Press"] }], alternatives: ["Drop"] },
      logs, duration: 2400,
    });
    expect(Object.keys(normalized).sort()).toEqual(["completedAt", "dayName", "dayNumber", "duration", "focus", "logs", "weekNumber"]);
    expect(normalized).toEqual({ weekNumber: 2, dayNumber: 1, dayName: "Monday", focus: "Push", logs, duration: 2400, completedAt: "2026-10-01T15:30:00.000Z" });
    expect("workout" in normalized || "exercises" in normalized || "alternatives" in normalized).toBe(false);
  });

  it("normalizeWorkoutEntry applies fallbackCompletedAt and safe defaults for partial flat inputs", () => {
    expect(firestoreModule.normalizeWorkoutEntry({ dayName: "Friday", focus: "Legs" }, "2026-11-23T12:00:00.000Z")).toEqual({
      weekNumber: 0, dayNumber: null, dayName: "Friday", focus: "Legs", logs: [], duration: 0, completedAt: "2026-11-23T12:00:00.000Z",
    });
  });

  it.each([
    { label: "weekNumber + dayNumber + completedAt", entry: { weekNumber: 1, dayNumber: 3, dayName: "Wednesday", completedAt: "2026-10-05T18:20:00.000Z" }, index: 0, expected: "migrated-w1-d3-2026-10-05T18_20_00_000Z" },
    { label: "sanitized lowercase dayName + index fallback", entry: { weekNumber: 2, dayNumber: null, dayName: "Upper Body A", completedAt: "" }, index: 4, expected: "migrated-w2-upper_body_a-idx4" },
  ])("buildMigrationWorkoutId builds deterministic ID from $label", ({ entry, index, expected }) => {
    const id = firestoreModule.buildMigrationWorkoutId(entry, index);
    expect(id).toBe(expected);
    expect(firestoreModule.buildMigrationWorkoutId(entry, index)).toBe(id);
  });

  it.each([
    ["saveUserData", [{}], "User ID is required to save user data."],
    ["addWorkout", [{ dayName: "Monday" }], "User ID is required to add a workout."],
    ["getWorkouts", [], "User ID is required to fetch workouts."],
    ["migrateLegacyHistory", [[]], "User ID is required to migrate workout history."],
    ["resetUserProgram", [], "User ID is required to reset program."],
    ["deleteUserData", [], "User ID is required to delete user data."],
  ])("%s rejects missing userId without calling Firestore SDK", async (method, extraArgs, message) => {
    for (const badId of ["", null]) await expect(firestoreService[method](badId, ...extraArgs)).rejects.toThrow(message);
    for (const key of ["setDoc", "addDoc", "getDocs", "writeBatch", "deleteDoc"]) expect(mocks[key]).not.toHaveBeenCalled();
  });

  it.each([
    ["subscribeUserData", true, ["", null, undefined], "User ID is required to subscribe to user data."],
    ["subscribeUserData", false, [null, undefined, {}, "cb"], "onData callback is required to subscribe to user data."],
    ["subscribeWorkouts", true, ["", null, undefined], "User ID is required to subscribe to workouts."],
    ["subscribeWorkouts", false, [null, undefined, {}, 42], "onData callback is required to subscribe to workouts."],
  ])("%s throws synchronously on invalid args without subscribing", (method, badUserId, values, message) => {
    for (const val of values) expect(() => firestoreService[method](...(badUserId ? [val, vi.fn()] : ["user-1", val]))).toThrow(message);
    for (const key of ["doc", "collection", "query", "onSnapshot"]) expect(mocks[key]).not.toHaveBeenCalled();
  });

  it.each([
    { label: "saveUserData", setup: (e) => mocks.setDoc.mockRejectedValueOnce(e), invoke: () => firestoreService.saveUserData("u1", { profile: {} }), logMsg: "Error saving user:" },
    { label: "getUserData", setup: (e) => mocks.getDoc.mockRejectedValueOnce(e), invoke: () => firestoreService.getUserData("u1"), logMsg: "Error fetching user data:" },
    { label: "addWorkout", setup: (e) => mocks.addDoc.mockRejectedValueOnce(e), invoke: () => firestoreService.addWorkout("u1", { dayName: "Mon" }), logMsg: "Error adding workout:" },
    { label: "getWorkouts", setup: (e) => mocks.getDocs.mockRejectedValueOnce(e), invoke: () => firestoreService.getWorkouts("u1"), logMsg: "Error fetching workouts:" },
    { label: "migrateLegacyHistory", setup: (e) => mocks.writeBatch.mockImplementationOnce(() => ({ set: vi.fn(), commit: vi.fn().mockRejectedValueOnce(e) })), invoke: () => firestoreService.migrateLegacyHistory("u1", [{ dayName: "Mon" }]), logMsg: "Error migrating legacy history:" },
    { label: "resetUserProgram", setup: (e) => mocks.setDoc.mockRejectedValueOnce(e), invoke: () => firestoreService.resetUserProgram("u1"), logMsg: "Error resetting user program:" },
    { label: "deleteUserData (getDocs)", setup: (e) => mocks.getDocs.mockRejectedValueOnce(e), invoke: () => firestoreService.deleteUserData("u1"), logMsg: "Error deleting user data:" },
    { label: "deleteUserData (batch.commit)", setup: (e) => { mocks.getDocs.mockResolvedValueOnce({ docs: [{ id: "w-1" }] }); mocks.writeBatch.mockImplementationOnce(() => ({ delete: vi.fn(), commit: vi.fn().mockRejectedValueOnce(e) })); }, invoke: () => firestoreService.deleteUserData("u1"), logMsg: "Error deleting user data:" },
  ])("logs and rethrows original Firestore error in $label", async ({ label, setup, invoke, logMsg }) => {
    await withMutedConsoleError(async (errSpy) => {
      const err = new Error(`fail-${label}`);
      setup(err);
      await expect(invoke()).rejects.toBe(err);
      expect(errSpy).toHaveBeenCalledWith(logMsg, err);
    });
  });

  it("saveUserData strips undefined, omits history/workouts, stamps updatedAt, and merges", async () => {
    setTime("2026-11-23T05:00:00.000Z");
    mocks.setDoc.mockResolvedValueOnce(undefined);
    await firestoreService.saveUserData("user-1", { plan: { programName: "Strength", description: undefined }, profile: { goal: "muscle" }, history: [{ drop: true }], workouts: [{ drop: true }] });
    expect(mocks.setDoc).toHaveBeenCalledWith(expect.objectContaining({ path: "users/user-1" }), { plan: { programName: "Strength" }, profile: { goal: "muscle" }, updatedAt: "2026-11-23T05:00:00.000Z" }, { merge: true });
  });

  it("getUserData returns document data when present and null when missing", async () => {
    const userDoc = { profile: { goal: "strength" }, plan: null };
    mocks.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => userDoc }).mockResolvedValueOnce({ exists: () => false, data: () => undefined });
    await expect(firestoreService.getUserData("user-1")).resolves.toEqual(userDoc);
    await expect(firestoreService.getUserData("user-2")).resolves.toBeNull();
    expect(mocks.doc.mock.calls.map((c) => c.slice(1))).toEqual([["users", "user-1"], ["users", "user-2"]]);
  });

  it("addWorkout normalizes payload with ISO completedAt fallback and returns { id, ...payload }", async () => {
    setTime("2026-11-23T06:30:00.000Z");
    mocks.addDoc.mockResolvedValueOnce({ id: "workout-123" });
    const result = await firestoreService.addWorkout("user-42", {
      workout: { weekNumber: 1, dayNumber: 2, dayName: "Wednesday", focus: "Pull", exercises: [{ name: "Pull-up" }] },
      logs: [{ name: "Pull-up", sets: [{ weight: "0", reps: "8", completed: true }] }], duration: 1950,
    });
    const [colRef, payload] = mocks.addDoc.mock.calls[0];
    expect(colRef.path).toBe("users/user-42/workouts");
    expect(payload.completedAt).toBe("2026-11-23T06:30:00.000Z");
    expect("workout" in payload).toBe(false);
    expect(result).toEqual({ id: "workout-123", ...payload });
  });

  it("getWorkouts queries users/{uid}/workouts ordered by completedAt asc and attaches id", async () => {
    const docs = [
      { id: "w-1", data: () => ({ dayName: "Monday", completedAt: "2026-11-20T10:00:00.000Z" }) },
      { id: "w-2", data: () => ({ dayName: "Wednesday", completedAt: "2026-11-22T10:00:00.000Z" }) },
    ];
    mocks.getDocs.mockResolvedValueOnce({ docs });
    const workouts = await firestoreService.getWorkouts("u-9");
    expect(mocks.collection).toHaveBeenCalledWith(expect.anything(), "users", "u-9", "workouts");
    expect(mocks.orderBy).toHaveBeenCalledWith("completedAt", "asc");
    expect(workouts).toEqual(docs.map((d) => ({ id: d.id, ...d.data() })));
  });

  it("subscribeUserData subscribes to users/{uid}, forwards data or null, and returns unsubscribe", () => {
    const [unsubSpy, onData] = [vi.fn(), vi.fn()];
    let onNext;
    mocks.onSnapshot.mockImplementationOnce((...a) => { onNext = a[1]; return unsubSpy; });
    expect(firestoreService.subscribeUserData("user-7", onData)).toBe(unsubSpy);
    expect(mocks.onSnapshot.mock.calls[0][0].path).toBe("users/user-7");
    onNext({ exists: () => true, data: () => ({ profile: { goal: "muscle" } }) });
    onNext({ exists: () => false, data: () => undefined });
    expect(onData.mock.calls).toEqual([[{ profile: { goal: "muscle" } }], [null]]);
  });

  it("subscribeWorkouts subscribes ordered by completedAt asc, maps docs (and empty), and returns unsubscribe", () => {
    const [unsubSpy, onData] = [vi.fn(), vi.fn()];
    let onNext;
    mocks.onSnapshot.mockImplementationOnce((...a) => { onNext = a[1]; return unsubSpy; });
    expect(firestoreService.subscribeWorkouts("user-9", onData)).toBe(unsubSpy);
    expect(mocks.onSnapshot.mock.calls[0][0]).toEqual({
      __type: "query", colRef: { __type: "collection", path: "users/user-9/workouts" },
      constraints: [{ __type: "orderBy", field: "completedAt", direction: "asc" }],
    });
    onNext({ docs: [{ id: "w-1", data: () => ({ dayName: "Monday" }) }] });
    onNext({ docs: [] });
    expect(onData.mock.calls).toEqual([[[{ id: "w-1", dayName: "Monday" }]], [[]]]);
  });

  it.each([
    ["subscribeUserData", "Error subscribing to user data:"],
    ["subscribeWorkouts", "Error subscribing to workouts:"],
  ])("%s logs snapshot errors, forwards to onError, and stays safe when onError is omitted", async (method, logMsg) => {
    await withMutedConsoleError((errSpy) => {
      const captured = [];
      mocks.onSnapshot.mockImplementation((...a) => { captured.push(a[2]); return vi.fn(); });
      const onError = vi.fn();
      const [err1, err2] = [new Error("permission-denied"), new Error("unavailable")];
      firestoreService[method]("u-1", vi.fn(), onError);
      captured[0](err1);
      expect(errSpy).toHaveBeenCalledWith(logMsg, err1);
      expect(onError).toHaveBeenCalledWith(err1);
      firestoreService[method]("u-2", vi.fn());
      expect(() => captured[1](err2)).not.toThrow();
      expect(errSpy).toHaveBeenCalledWith(logMsg, err2);
    });
  });

  it("migrateLegacyHistory is a no-op when legacyHistory is not an array", async () => {
    const { batches } = createBatchRecorder();
    await expect(firestoreService.migrateLegacyHistory("user-1", null)).resolves.toEqual({ migratedCount: 0 });
    expect(batches).toHaveLength(0);
  });

  it.each([
    { label: "empty array", input: [] },
    { label: "invalid-only entries", input: [null, "bad", []] },
  ])("migrateLegacyHistory clears users/{uid}.history in 1 batch for $label", async ({ input }) => {
    const { batches } = createBatchRecorder();
    await expect(firestoreService.migrateLegacyHistory("user-empty", input)).resolves.toEqual({ migratedCount: 0 });
    expect(batches).toHaveLength(1);
    expect(batches[0].ops[0]).toMatchObject({ ref: { path: "users/user-empty" }, options: { merge: true } });
    expect(batches[0].ops[0].data.history).toBeInstanceOf(FakeFieldValue);
  });

  it("migrateLegacyHistory skips invalid items, preserves original index for deterministic dateless IDs, and deletes users/{uid}.history", async () => {
    setTime("2026-11-23T08:00:00.000Z");
    const legacyHistory = [
      { workout: { weekNumber: 1, dayNumber: 1, dayName: "Monday", focus: "Push", date: "2026-11-01T10:00:00.000Z" }, logs: [], duration: 1800 },
      null,
      { workout: { weekNumber: 1, dayName: "Friday", focus: "Legs" }, logs: [], duration: 1100 },
    ];
    const run1 = createBatchRecorder();
    expect(await firestoreService.migrateLegacyHistory("user-1", legacyHistory)).toEqual({ migratedCount: 2 });
    const ops1 = workoutOps(run1.batches[0], "user-1");
    const userOp = run1.batches[0].ops.find((op) => op.ref.path === "users/user-1");
    const run2 = createBatchRecorder();
    await firestoreService.migrateLegacyHistory("user-1", legacyHistory);
    expect(ops1).toHaveLength(2);
    expect(ops1[0].data.workout).toBeUndefined();
    expect(ops1[1].ref.id).toBe("migrated-w1-friday-idx2");
    expect(workoutOps(run2.batches[0], "user-1").map((op) => op.ref.id)).toEqual(ops1.map((op) => op.ref.id));
    expect(userOp).toMatchObject({ options: { merge: true }, data: { updatedAt: "2026-11-23T08:00:00.000Z" } });
    expect(userOp.data.history).toBeInstanceOf(FakeFieldValue);
  });

  it("migrateLegacyHistory chunks 455 entries across 2 batches and deletes history only in the final batch", async () => {
    const { batches } = createBatchRecorder();
    const largeHistory = [...Array(455).keys()].map((i) => ({
      weekNumber: 1 + Math.floor(i / 7), dayNumber: (i % 7) + 1, dayName: `Day ${i + 1}`,
      focus: "Full Body", logs: [], duration: 1200, completedAt: `2026-01-01T00:00:${String(i).padStart(4, "0")}Z`,
    }));
    expect(await firestoreService.migrateLegacyHistory("user-big", largeHistory)).toEqual({ migratedCount: 455 });
    expect(batches).toHaveLength(2);
    expect(batches[0].ops).toHaveLength(450);
    expect(batches[0].ops.some((op) => op.ref.path === "users/user-big")).toBe(false);
    expect(workoutOps(batches[1], "user-big")).toHaveLength(5);
    expect(batches[1].ops.find((op) => op.ref.path === "users/user-big")?.data.history).toBeInstanceOf(FakeFieldValue);
  });

  it("resetUserProgram merges { plan: null, profile: null, updatedAt } without touching workouts", async () => {
    setTime("2026-11-24T01:00:00.000Z");
    mocks.setDoc.mockResolvedValueOnce(undefined);
    await firestoreService.resetUserProgram("user-reset-1");
    expect(mocks.setDoc).toHaveBeenCalledWith(expect.objectContaining({ path: "users/user-reset-1" }), { plan: null, profile: null, updatedAt: "2026-11-24T01:00:00.000Z" }, { merge: true });
    for (const key of ["collection", "getDocs", "writeBatch", "deleteDoc"]) expect(mocks[key]).not.toHaveBeenCalled();
  });

  it.each([[0, [1]], [3, [4]], [450, [450, 1]], [455, [450, 6]]])("deleteUserData removes %i workouts strictly before users/{uid} in sequential batches", async (count, expectedSizes) => {
    mocks.getDocs.mockResolvedValueOnce({ docs: [...Array(count).keys()].map((i) => ({ id: `w-${i + 1}` })) });
    const { batches, commitOrder } = createBatchRecorder();
    expect(await firestoreService.deleteUserData("user-del")).toEqual({ deletedWorkoutsCount: count });
    expect(mocks.collection).toHaveBeenCalledWith(expect.anything(), "users", "user-del", "workouts");
    expect(mocks.orderBy).not.toHaveBeenCalled();
    expect(batches.map((b) => b.ops.length)).toEqual(expectedSizes);
    expect(commitOrder).toEqual([...expectedSizes.keys()]);
    const allPaths = batches.flatMap((b) => b.ops.map((op) => op.ref.path));
    expect(allPaths.slice(0, count).every((p) => p.startsWith("users/user-del/workouts/"))).toBe(true);
    expect(allPaths.at(-1)).toBe("users/user-del");
  });
});
