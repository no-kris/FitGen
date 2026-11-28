import {
  createElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Modal from "./components/ui/Modal";
import ToastProvider from "./components/ui/ToastProvider";
import AuthModal from "./features/auth/AuthModal";
import Layout from "./components/layout/Layout";
import { activeWorkoutStore } from "./services/storage/activeWorkoutStore";
import { AuthContext } from "./context/AuthContext";
import { DataContext } from "./context/DataContext";
import { useAuthObserver } from "./hooks/useAuthObserver";
import { useUserData } from "./hooks/useUserData";
import { DEFAULT_VIEW, VIEWS, getViewConfig } from "./views";

function App() {
  const [view, setView] = useState(DEFAULT_VIEW);
  const [showAuth, setShowAuth] = useState(false);
  const [activeWorkout, setActiveWorkout] = useState(null);
  const [isSavingPlan, setIsSavingPlan] = useState(false);
  const [isResettingProgram, setIsResettingProgram] = useState(false);
  const clearLocalDataRef = useRef(null);

  const clearStorage = useCallback(() => {
    clearLocalDataRef.current?.();
    setActiveWorkout(null);
    activeWorkoutStore.clear();
    setIsSavingPlan(false);
    setIsResettingProgram(false);
  }, []);

  const handleLogoutEvent = useCallback(() => {
    clearStorage();
    setView(VIEWS.WELCOME);
  }, [clearStorage]);

  const handleSyncComplete = useCallback((hasPlan) => {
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
    isSynced,
    syncError,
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

  const userData = useMemo(
    () => ({ profile, plan, history: workouts }),
    [profile, plan, workouts]
  );

  const handleSavePlan = useCallback(
    async (nextPlan, nextProfile) => {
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

  const handleResetSystem = useCallback(async () => {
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

  const handleCloseAuth = useCallback(() => {
    setShowAuth(false);
  }, []);

  const authContextValue = useMemo(
    () => ({
      user,
      setUser,
      showAuth,
      setShowAuth,
    }),
    [user, setUser, showAuth]
  );

  const dataContextValue = useMemo(
    () => ({
      profile,
      plan,
      workouts,
      status,
      error,
      isSynced,
      syncError,
      retrySync,
      savePlan,
      updatePlan,
      addWorkout,
      resetProgram,
      deleteAll,
      userData,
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
      isSynced,
      syncError,
      retrySync,
      savePlan,
      updatePlan,
      addWorkout,
      resetProgram,
      deleteAll,
      userData,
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
