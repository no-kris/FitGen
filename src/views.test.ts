import { describe, it, expect, vi } from "vitest";
import type { ComponentType } from "react";
import type { ActiveWorkoutSession, WorkoutPlan } from "./types";

vi.mock("./features/onboarding/WelcomeScreen", () => ({
  default: function MockWelcomeScreen() {
    return null;
  },
}));

vi.mock("./features/dashboard/PlanDashboard", () => ({
  default: function MockPlanDashboard() {
    return null;
  },
}));

vi.mock("./features/logs/LogsScreen", () => ({
  default: function MockLogsScreen() {
    return null;
  },
}));

vi.mock("./features/profile/ProfileScreen", () => ({
  default: function MockProfileScreen() {
    return null;
  },
}));

vi.mock("./features/onboarding/ProfileSetupForm", () => ({
  default: function MockProfileSetupForm() {
    return null;
  },
}));

vi.mock("./features/workout/ActiveWorkout", () => ({
  default: function MockActiveWorkout() {
    return null;
  },
}));

import WelcomeScreen from "./features/onboarding/WelcomeScreen";
import PlanDashboard from "./features/dashboard/PlanDashboard";
import LogsScreen from "./features/logs/LogsScreen";
import ProfileScreen from "./features/profile/ProfileScreen";
import ProfileSetupForm from "./features/onboarding/ProfileSetupForm";
import ActiveWorkout from "./features/workout/ActiveWorkout";
import {
  VIEWS,
  DEFAULT_VIEW,
  VIEW_REGISTRY,
  isValidView,
  getViewConfig,
} from "./views";

describe("views registry", () => {
  it("exports frozen canonical VIEWS constants and DEFAULT_VIEW", () => {
    expect(VIEWS).toEqual({
      WELCOME: "welcome",
      PLAN: "plan",
      LOGS: "logs",
      PROFILE: "profile",
      ACTIVE: "active",
    });
    expect(Object.isFrozen(VIEWS)).toBe(true);
    expect(DEFAULT_VIEW).toBe(VIEWS.WELCOME);
  });

  it("exports a frozen VIEW_REGISTRY with frozen entries for every view", () => {
    expect(Object.isFrozen(VIEW_REGISTRY)).toBe(true);
    expect(Object.keys(VIEW_REGISTRY).sort()).toEqual(
      Object.values(VIEWS).sort()
    );

    for (const viewId of Object.values(VIEWS)) {
      expect(Object.isFrozen(VIEW_REGISTRY[viewId])).toBe(true);
    }

    expect(VIEW_REGISTRY[VIEWS.WELCOME]).toMatchObject({
      id: VIEWS.WELCOME,
      useLayout: false,
      showNav: false,
      wrapperClassName: null,
      component: WelcomeScreen,
    });
    expect(VIEW_REGISTRY[VIEWS.WELCOME].resolveComponent()).toBe(WelcomeScreen);

    expect(VIEW_REGISTRY[VIEWS.PLAN]).toMatchObject({
      id: VIEWS.PLAN,
      useLayout: true,
      showNav: true,
      wrapperClassName: null,
      component: PlanDashboard,
    });
    expect(VIEW_REGISTRY[VIEWS.PLAN].resolveComponent()).toBe(PlanDashboard);

    expect(VIEW_REGISTRY[VIEWS.LOGS]).toMatchObject({
      id: VIEWS.LOGS,
      useLayout: true,
      showNav: true,
      wrapperClassName: "view-container",
      component: LogsScreen,
    });
    expect(VIEW_REGISTRY[VIEWS.LOGS].resolveComponent()).toBe(LogsScreen);

    expect(VIEW_REGISTRY[VIEWS.PROFILE]).toMatchObject({
      id: VIEWS.PROFILE,
      useLayout: true,
      showNav: true,
      wrapperClassName: "view-container",
      component: ProfileScreen,
      setupComponent: ProfileSetupForm,
    });

    expect(VIEW_REGISTRY[VIEWS.ACTIVE]).toMatchObject({
      id: VIEWS.ACTIVE,
      useLayout: true,
      showNav: false,
      wrapperClassName: "",
      component: ActiveWorkout,
    });
  });

  describe("VIEWS.PROFILE resolveComponent", () => {
    const samplePlan: WorkoutPlan = {
      programName: "PPL",
      totalWeeks: 4,
      weeks: [],
    };

    it.each<{
      plan: WorkoutPlan | null;
      isSavingPlan: boolean;
      isResettingProgram: boolean;
      expected: ComponentType;
      label: string;
    }>([
      {
        plan: null,
        isSavingPlan: false,
        isResettingProgram: false,
        expected: ProfileSetupForm,
        label: "ProfileSetupForm",
      },
      {
        plan: null,
        isSavingPlan: false,
        isResettingProgram: true,
        expected: ProfileScreen,
        label: "ProfileScreen (pinned during reset)",
      },
      {
        plan: null,
        isSavingPlan: true,
        isResettingProgram: false,
        expected: ProfileSetupForm,
        label: "ProfileSetupForm",
      },
      {
        plan: null,
        isSavingPlan: true,
        isResettingProgram: true,
        expected: ProfileSetupForm,
        label: "ProfileSetupForm (saving takes precedence)",
      },
      {
        plan: samplePlan,
        isSavingPlan: false,
        isResettingProgram: false,
        expected: ProfileScreen,
        label: "ProfileScreen",
      },
      {
        plan: samplePlan,
        isSavingPlan: false,
        isResettingProgram: true,
        expected: ProfileScreen,
        label: "ProfileScreen",
      },
      {
        plan: samplePlan,
        isSavingPlan: true,
        isResettingProgram: false,
        expected: ProfileSetupForm,
        label: "ProfileSetupForm (pinned during save)",
      },
      {
        plan: samplePlan,
        isSavingPlan: true,
        isResettingProgram: true,
        expected: ProfileSetupForm,
        label: "ProfileSetupForm (saving overrides reset)",
      },
    ])(
      "resolves $label when isSavingPlan=$isSavingPlan, isResettingProgram=$isResettingProgram",
      ({ plan, isSavingPlan, isResettingProgram, expected }) => {
        expect(
          VIEW_REGISTRY[VIEWS.PROFILE].resolveComponent({
            plan,
            isSavingPlan,
            isResettingProgram,
          })
        ).toBe(expected);
      }
    );

    it("defaults to ProfileSetupForm when called with no state argument", () => {
      expect(VIEW_REGISTRY[VIEWS.PROFILE].resolveComponent()).toBe(
        ProfileSetupForm
      );
    });
  });

  describe("VIEWS.ACTIVE resolveComponent", () => {
    it("resolves ActiveWorkout when activeWorkout is present and null when absent", () => {
      const session: ActiveWorkoutSession = {
        weekNumber: 1,
        dayNumber: 1,
        dayName: "Monday",
        focus: "Push",
        exercises: [],
      };
      expect(
        VIEW_REGISTRY[VIEWS.ACTIVE].resolveComponent({ activeWorkout: session })
      ).toBe(ActiveWorkout);
      expect(
        VIEW_REGISTRY[VIEWS.ACTIVE].resolveComponent({ activeWorkout: null })
      ).toBeNull();
      expect(VIEW_REGISTRY[VIEWS.ACTIVE].resolveComponent()).toBeNull();
    });
  });

  describe("isValidView and getViewConfig", () => {
    it.each(Object.values(VIEWS))(
      "recognizes valid view %j and returns its registry entry",
      (viewId) => {
        expect(isValidView(viewId)).toBe(true);
        expect(getViewConfig(viewId)).toBe(VIEW_REGISTRY[viewId]);
      }
    );

    it.each<unknown>([
      "unknown",
      "",
      null,
      undefined,
      42,
      "toString",
      "constructor",
      "__proto__",
    ])(
      "rejects invalid or prototype key %j and falls back to DEFAULT_VIEW config",
      (invalidKey) => {
        expect(isValidView(invalidKey)).toBe(false);
        expect(getViewConfig(invalidKey)).toBe(VIEW_REGISTRY[DEFAULT_VIEW]);
      }
    );
  });
});
