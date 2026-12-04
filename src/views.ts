import type { ComponentType } from "react";
import WelcomeScreen from "./features/onboarding/WelcomeScreen";
import PlanDashboard from "./features/dashboard/PlanDashboard";
import LogsScreen from "./features/logs/LogsScreen";
import ProfileScreen from "./features/profile/ProfileScreen";
import ProfileSetupForm from "./features/onboarding/ProfileSetupForm";
import ActiveWorkout from "./features/workout/ActiveWorkout";
import type { ActiveWorkoutSession, AppView, WorkoutPlan } from "./types";

export const VIEWS = Object.freeze({
  WELCOME: "welcome",
  PLAN: "plan",
  LOGS: "logs",
  PROFILE: "profile",
  ACTIVE: "active",
} as const satisfies Record<string, AppView>);

export const DEFAULT_VIEW: AppView = VIEWS.WELCOME;

export interface ViewResolveState {
  plan?: WorkoutPlan | null;
  isSavingPlan?: boolean;
  isResettingProgram?: boolean;
  activeWorkout?: ActiveWorkoutSession | null;
}

export interface ViewConfig {
  readonly id: AppView;
  readonly useLayout: boolean;
  readonly showNav: boolean;
  readonly wrapperClassName: string | null;
  readonly component: ComponentType;
  readonly setupComponent?: ComponentType;
  readonly resolveComponent: (state?: ViewResolveState) => ComponentType | null;
}

export const VIEW_REGISTRY: Readonly<Record<AppView, ViewConfig>> =
  Object.freeze({
    [VIEWS.WELCOME]: Object.freeze({
      id: VIEWS.WELCOME,
      useLayout: false,
      showNav: false,
      wrapperClassName: null,
      component: WelcomeScreen,
      resolveComponent: () => WelcomeScreen,
    }),
    [VIEWS.PLAN]: Object.freeze({
      id: VIEWS.PLAN,
      useLayout: true,
      showNav: true,
      wrapperClassName: null,
      component: PlanDashboard,
      resolveComponent: () => PlanDashboard,
    }),
    [VIEWS.LOGS]: Object.freeze({
      id: VIEWS.LOGS,
      useLayout: true,
      showNav: true,
      wrapperClassName: "view-container",
      component: LogsScreen,
      resolveComponent: () => LogsScreen,
    }),
    [VIEWS.PROFILE]: Object.freeze({
      id: VIEWS.PROFILE,
      useLayout: true,
      showNav: true,
      wrapperClassName: "view-container",
      component: ProfileScreen,
      setupComponent: ProfileSetupForm,
      resolveComponent: ({
        plan,
        isSavingPlan,
        isResettingProgram,
      }: ViewResolveState = {}) =>
        (Boolean(plan) || isResettingProgram) && !isSavingPlan
          ? ProfileScreen
          : ProfileSetupForm,
    }),
    [VIEWS.ACTIVE]: Object.freeze({
      id: VIEWS.ACTIVE,
      useLayout: true,
      showNav: false,
      wrapperClassName: "",
      component: ActiveWorkout,
      resolveComponent: ({ activeWorkout }: ViewResolveState = {}) =>
        activeWorkout ? ActiveWorkout : null,
    }),
  });

export function isValidView(view: unknown): view is AppView {
  return (
    typeof view === "string" &&
    Object.prototype.hasOwnProperty.call(VIEW_REGISTRY, view)
  );
}

export function getViewConfig(view: unknown): ViewConfig {
  return isValidView(view) ? VIEW_REGISTRY[view] : VIEW_REGISTRY[DEFAULT_VIEW];
}
