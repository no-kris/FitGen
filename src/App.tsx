import {
  createElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from "react";
import Modal from "./components/ui/Modal";
import ToastProvider from "./components/ui/ToastProvider";
import AuthModal from "./features/auth/AuthModal";
import Layout from "./components/layout/Layout";
import { activeWorkoutStore } from "./services/storage/activeWorkoutStore";
import { AuthContext, type AuthContextValue } from "./context/AuthContext";
import { DataContext, type DataContextValue } from "./context/DataContext";
import { useAuthObserver } from "./hooks/useAuthObserver";
import { useUserData } from "./hooks/useUserData";
import type {
  ActiveWorkoutSession,
  AppView,
  UserProfile,
  WorkoutPlan,
} from "./types";
import { DEFAULT_VIEW, VIEWS, getViewConfig } from "./views";

function App(): ReactElement {
  const [view, setView] = useState<AppView>(DEFAULT_VIEW);
  const [showAuth, setShowAuth] = useState<boolean>(false);
  const [activeWorkout, setActiveWorkout] =
    useState<ActiveWorkoutSession | null>(null);
  const [isSavingPlan, setIsSavingPlan] = useState<boolean>(false);
  const [isResettingProgram, setIsResettingProgram] = useState<boolean>(false);
  const clearLocalDataRef = useRef<(() => void) | null>(null);

  const clearStorage = useCallback((): void => {
    clearLocalDataRef.current?.();
    setActiveWorkout(null);
    activeWorkoutStore.clear();
    setIsSavingPlan(false);
    setIsResettingProgram(false);
  }, []);

  const handleLogoutEvent = useCallback((): void => {
    clearStorage();
    setView(VIEWS.WELCOME);
  }, [clearStorage]);

  const handleSyncComplete = useCallback((hasPlan: boolean): void => {
    setView((currentView) =>
      currentView === VIEWS.WELCOME
        ? hasPlan
          ? VIEWS.PLAN
          : VIEWS.PROFILE
        : currentView
    );
  }, []);

  const { user, setUser } = useAuthObserver(handleLogoutEvent);
  const {
    profile,
    plan,
    workouts,
    status,
    error,
    retrySync,
    savePlan,
    updatePlan,
    addWorkout,
    resetProgram,
    deleteAll,
    clearLocalData,
  } = useUserData(user, { onSyncComplete: handleSyncComplete });

  useEffect(() => {
    clearLocalDataRef.current = clearLocalData;
  }, [clearLocalData]);

  const handleSavePlan = useCallback(
    async (nextPlan: WorkoutPlan, nextProfile: UserProfile): Promise<void> => {
      setIsSavingPlan(true);
      try {
        await savePlan(nextPlan, nextProfile);
        setView(VIEWS.PLAN);
      } finally {
        setIsSavingPlan(false);
      }
    },
    [savePlan]
  );

  const handleResetSystem = useCallback(async (): Promise<void> => {
    setIsResettingProgram(true);
    try {
      await resetProgram();
      activeWorkoutStore.clear();
      setActiveWorkout(null);
      setView(VIEWS.PROFILE);
    } finally {
      setIsResettingProgram(false);
    }
  }, [resetProgram]);

  const handleCloseAuth = useCallback((): void => {
    setShowAuth(false);
  }, []);

  const authContextValue = useMemo<AuthContextValue>(
    () => ({
      user,
      setUser,
      showAuth,
      setShowAuth,
    }),
    [user, setUser, showAuth]
  );

  const dataContextValue = useMemo<DataContextValue>(
    () => ({
      profile,
      plan,
      workouts,
      status,
      error,
      retrySync,
      savePlan,
      updatePlan,
      addWorkout,
      resetProgram,
      deleteAll,
      view,
      setView,
      activeWorkout,
      setActiveWorkout,
      clearStorage,
      handleSavePlan,
      handleResetSystem,
    }),
    [
      profile,
      plan,
      workouts,
      status,
      error,
      retrySync,
      savePlan,
      updatePlan,
      addWorkout,
      resetProgram,
      deleteAll,
      view,
      activeWorkout,
      clearStorage,
      handleSavePlan,
      handleResetSystem,
    ]
  );

  const activeViewConfig = getViewConfig(view);
  const ActiveViewComponent = activeViewConfig.resolveComponent({
    plan,
    isSavingPlan,
    isResettingProgram,
    activeWorkout,
  });

  const viewElement = ActiveViewComponent
    ? createElement(ActiveViewComponent)
    : null;

  const renderedView =
    viewElement && activeViewConfig.wrapperClassName !== null ? (
      <div className={activeViewConfig.wrapperClassName || undefined}>
        {viewElement}
      </div>
    ) : (
      viewElement
    );

  return (
    <ToastProvider>
      <AuthContext.Provider value={authContextValue}>
        <DataContext.Provider value={dataContextValue}>
          <div className="app-container">
            {activeViewConfig.useLayout ? (
              <Layout>{renderedView}</Layout>
            ) : (
              renderedView
            )}
          </div>

          <Modal
            isOpen={showAuth}
            onClose={handleCloseAuth}
            title="LOGIN OR SIGNUP"
          >
            <AuthModal onClose={handleCloseAuth} />
          </Modal>
        </DataContext.Provider>
      </AuthContext.Provider>
    </ToastProvider>
  );
}

export default App;
