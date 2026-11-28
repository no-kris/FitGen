import { describe, it, expect, vi } from "vitest";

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

vi.mock("./components/screens/LogsScreen", () => ({
  default: function MockLogsScreen() {
    return null;
  },
}));

vi.mock("./components/screens/ProfileScreen", () => ({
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
import LogsScreen from "./components/screens/LogsScreen";
import ProfileScreen from "./components/screens/ProfileScreen";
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
    const samplePlan = { programName: "PPL", weeks: [] };

    it.each([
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
      "resolves $label when plan=$plan, isSavingPlan=$isSavingPlan, isResettingProgram=$isResettingProgram",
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
      expect(
        VIEW_REGISTRY[VIEWS.ACTIVE].resolveComponent({
          activeWorkout: { weekNumber: 1, dayName: "Monday" },
        })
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

    it.each([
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
