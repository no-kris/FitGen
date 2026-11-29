import { existsSync, readFileSync } from "node:fs";
import { describe, it, expect, vi } from "vitest";

vi.mock("../features/onboarding/WelcomeScreen", () => ({ default: () => null }));
vi.mock("../features/dashboard/PlanDashboard", () => ({ default: () => null }));
vi.mock("../components/screens/LogsScreen", () => ({ default: () => null }));
vi.mock("../components/screens/ProfileScreen", () => ({ default: () => null }));
vi.mock("../features/onboarding/ProfileSetupForm", () => ({ default: () => null }));
vi.mock("../features/workout/ActiveWorkout", () => ({ default: () => null }));
vi.mock("../services/firebase/firebaseHelper", () => ({ db: {}, auth: { currentUser: null } }));
vi.mock("firebase/firestore", () => ({
  doc: vi.fn(),
  setDoc: vi.fn(),
  getDoc: vi.fn(),
  collection: vi.fn(),
  addDoc: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  orderBy: vi.fn(),
  onSnapshot: vi.fn(),
  writeBatch: vi.fn(),
  deleteField: vi.fn(),
}));

import { VIEWS } from "../views";
import { TOAST_VARIANTS } from "../context/ToastContext";
import { normalizeWorkoutEntry } from "../services/firebase/firestoreServices";
import type {
  ActiveWorkoutDraft,
  ActiveWorkoutSession,
  ApiErrorCode,
  ApiErrorResponse,
  ApiRequestOptions,
  AppView,
  EquipmentOption,
  Exercise,
  ExerciseLog,
  ExperienceLevel,
  FitnessGoal,
  GeneratePlanRequest,
  GeneratePlanResponse,
  GenerateWeekRequest,
  GenerateWeekResponse,
  InitialPlanInput,
  ModalBaseProps,
  NextWeekPlanResult,
  PlanDay,
  PlanWeek,
  ProfileFormData,
  ProfileModalType,
  ProfileTextInput,
  SetLog,
  ShowToastInput,
  SyncStatus,
  ToastContextValue,
  ToastItem,
  ToastOptions,
  ToastVariant,
  UserProfile,
  Weekday,
  WorkoutConfirmModalType,
  WorkoutLogEntry,
  WorkoutLogPayload,
  WorkoutPlan,
} from "./index";

describe("src/types domain contracts", () => {
  it.each([
    "profile.ts",
    "plan.ts",
    "workout.ts",
    "api.ts",
    "app.ts",
    "index.ts",
  ])("defines pure type-only module src/types/%s with zero runtime imports", (file) => {
    const fileUrl = new URL(`./${file}`, import.meta.url);
    expect(existsSync(fileUrl)).toBe(true);

    const source = readFileSync(fileUrl, "utf8");
    expect(source).not.toMatch(/from\s+["'](?:react|firebase|@firebase)/);
    expect(source).not.toMatch(/^\s*import\s+(?!type\b)/m);
    expect(source).not.toMatch(/^\s*export\s+(?:const|let|var|function|class|default)\b/m);
  });

  it("resolves src/types/index.ts barrel with zero runtime exports", async () => {
    const barrelUrl = new URL("./index.ts", import.meta.url);
    expect(existsSync(barrelUrl)).toBe(true);

    const barrelPath = "./index";
    const barrel = await import(barrelPath);
    expect(Object.keys(barrel)).toEqual([]);
  });

  it("matches runtime VIEWS and TOAST_VARIANTS constants 1:1", () => {
    const expectedViews: AppView[] = ["welcome", "plan", "logs", "profile", "active"];
    const expectedVariants: ToastVariant[] = ["info", "success", "error"];

    expect(Object.values(VIEWS).sort()).toEqual([...expectedViews].sort());
    expect(Object.values(TOAST_VARIANTS).sort()).toEqual([...expectedVariants].sort());
  });

  it("models canonical and legacy profile and plan shapes", () => {
    const goal: FitnessGoal = "build muscle";
    const level: ExperienceLevel = "intermediate";
    const equipment: EquipmentOption = "full gym";
    const selectedDays: Weekday[] = ["Monday", "Wednesday", "Friday"];
    const legacyExclusions: ProfileTextInput = ["knee pain"];

    const formData = {
      goal,
      level,
      selectedDays,
      equipment,
      duration: 60,
      weeks: 6,
      exclusions: "",
      priorities: "upper body",
    } satisfies ProfileFormData;

    const storedProfile = {
      goal,
      level,
      selectedDays,
      equipment,
      duration: 60,
      exclusions: legacyExclusions,
      priorities: null,
    } satisfies UserProfile;

    const initialInput = {
      ...formData,
      exclusions: legacyExclusions,
    } satisfies InitialPlanInput;

    const exercises: Exercise[] = [
      { name: "Bench Press", sets: 3, reps: "8-12", rest: "90s", restSeconds: 90, alternatives: ["DB Press"] },
      { name: "Plank", sets: "3-4", reps: "60s", rest: "60s" },
    ];
    const schedule: PlanDay[] = [{ dayNumber: 1, dayName: "Monday", focus: "Push", exercises }];
    const weeks: PlanWeek[] = [{ weekNumber: 1, description: "Foundation", schedule }];
    const plan = { programName: "Hypertrophy", totalWeeks: 6, weeks } satisfies WorkoutPlan;
    const nextWeek = { weeks: [{ weekNumber: 2, schedule }] } satisfies NextWeekPlanResult;

    expect(storedProfile.level).toBe("intermediate");
    expect(initialInput.duration).toBe(60);
    expect(plan.weeks).toHaveLength(1);
    expect(nextWeek.weeks[0].weekNumber).toBe(2);
  });

  it("models ActiveWorkoutDraft and matches normalizeWorkoutEntry output 1:1", () => {
    const sets: SetLog[] = [{ weight: "135", reps: "10", completed: true }];
    const logs: ExerciseLog[] = [{ name: "Bench Press", sets }];

    const normalized = normalizeWorkoutEntry(
      {
        workout: { weekNumber: 1, dayNumber: 1, dayName: "Monday", focus: "Push" },
        logs,
        duration: 1800,
      },
      "2026-11-28T12:00:00.000Z"
    );

    const payload = {
      weekNumber: 1,
      dayNumber: 1,
      dayName: "Monday",
      focus: "Push",
      logs,
      duration: 1800,
      completedAt: "2026-11-28T12:00:00.000Z",
    } satisfies WorkoutLogPayload;

    const entry = { id: "workout-1", ...payload } satisfies WorkoutLogEntry;
    const session: ActiveWorkoutSession = {
      weekNumber: 1,
      dayNumber: 1,
      dayName: "Monday",
      focus: "Push",
      exercises: [],
      logs,
      elapsed: 120,
    };
    const draft = {
      weekNumber: 1,
      dayNumber: 1,
      dayName: "Monday",
      focus: "Push",
      workout: session,
      logs,
      elapsed: 120,
    } satisfies ActiveWorkoutDraft;

    expect(normalized).toEqual(payload);
    expect(entry.id).toBe("workout-1");
    expect(draft.elapsed).toBe(120);
  });

  it("models API payloads, errors, and app UI state types", () => {
    const planReq = {
      goal: "gain strength",
      level: "beginner",
      selectedDays: ["Monday", "Thursday"],
      equipment: "bodyweight",
      duration: 45,
      weeks: 4,
      exclusions: "None",
      priorities: "None",
    } satisfies GeneratePlanRequest;

    const planRes = {
      plan: { programName: "Strength", totalWeeks: 4, weeks: [{ weekNumber: 1, schedule: [] }] },
    } satisfies GeneratePlanResponse;

    const weekReq = {
      profile: {
        goal: planReq.goal,
        level: planReq.level,
        equipment: planReq.equipment,
        selectedDays: planReq.selectedDays,
        exclusions: planReq.exclusions,
        priorities: planReq.priorities,
      },
      programName: "Strength",
      lastWeek: {
        weekNumber: 1,
        schedule: [{ dayName: "Monday", focus: "Full Body", exercises: [{ name: "Push-up" }] }],
      },
      recentWorkouts: [],
      feedback: "Felt great",
    } satisfies GenerateWeekRequest;

    const weekRes = {
      plan: { weeks: [{ weekNumber: 2, schedule: [] }] },
    } satisfies GenerateWeekResponse;

    const errorCode: ApiErrorCode = "RATE_LIMIT_EXCEEDED";
    const apiError = {
      error: "Too many requests",
      code: errorCode,
      retryAfterSeconds: 60,
    } satisfies ApiErrorResponse;
    const reqOptions = { maxAttempts: 2, timeoutMs: 30000 } satisfies ApiRequestOptions;

    const toastOption = { message: "Saved", variant: "success", duration: 4000 } satisfies ToastOptions;
    const toastInputs: ShowToastInput[] = ["Quick notice", toastOption];
    const toastItem = { id: "t-1", message: "Saved", variant: "success", duration: 4000 } satisfies ToastItem;
    const toastCtx: ToastContextValue = {
      showToast: () => "t-1",
      dismissToast: () => undefined,
      clearToasts: () => undefined,
    };
    const modalProps = { isOpen: true, onClose: () => undefined, title: "Confirm" } satisfies ModalBaseProps;
    const syncStatuses: SyncStatus[] = ["loading", "ready", "error"];
    const profileModals: ProfileModalType[] = ["reset", "report", "delete-account"];
    const workoutModals: WorkoutConfirmModalType[] = ["exit", "finish"];

    expect(planRes.plan.programName).toBe("Strength");
    expect(weekReq.lastWeek.schedule[0].exercises[0].name).toBe("Push-up");
    expect(weekRes.plan.weeks[0].weekNumber).toBe(2);
    expect(apiError.code).toBe("RATE_LIMIT_EXCEEDED");
    expect(reqOptions.maxAttempts).toBe(2);
    expect(toastInputs).toHaveLength(2);
    expect(toastItem.id).toBe("t-1");
    expect(toastCtx.showToast("ok")).toBe("t-1");
    expect(modalProps.isOpen).toBe(true);
    expect(syncStatuses).toHaveLength(3);
    expect(profileModals).toHaveLength(3);
    expect(workoutModals).toHaveLength(2);
  });
});
