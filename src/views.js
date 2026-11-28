import WelcomeScreen from "./features/onboarding/WelcomeScreen";
import PlanDashboard from "./features/dashboard/PlanDashboard";
import LogsScreen from "./components/screens/LogsScreen";
import ProfileScreen from "./components/screens/ProfileScreen";
import ProfileSetupForm from "./features/onboarding/ProfileSetupForm";
import ActiveWorkout from "./features/workout/ActiveWorkout";

export const VIEWS = Object.freeze({
  WELCOME: "welcome",
  PLAN: "plan",
  LOGS: "logs",
  PROFILE: "profile",
  ACTIVE: "active",
});

export const DEFAULT_VIEW = VIEWS.WELCOME;

export const VIEW_REGISTRY = Object.freeze({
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
    resolveComponent: ({ plan, isSavingPlan, isResettingProgram } = {}) =>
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
    resolveComponent: ({ activeWorkout } = {}) =>
      activeWorkout ? ActiveWorkout : null,
  }),
});

export function isValidView(view) {
  return (
    typeof view === "string" &&
    Object.prototype.hasOwnProperty.call(VIEW_REGISTRY, view)
  );
}

export function getViewConfig(view) {
  return isValidView(view) ? VIEW_REGISTRY[view] : VIEW_REGISTRY[DEFAULT_VIEW];
}
