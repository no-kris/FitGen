import { ArrowLeft, Loader2 } from "lucide-react";
import {
  useEffect,
  useReducer,
  useRef,
  useState,
  type ReactElement,
} from "react";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import formatTimer from "../../utils/formatTimer";
import { useDataContext } from "../../context/DataContext";
import { useWorkout } from "../../hooks/useWorkout";
import type { WorkoutConfirmModalType } from "../../types";
import WorkoutCard from "./WorkoutCard";
import {
  DEFAULT_FINISH_ERROR_MESSAGE,
  initWorkoutSessionState,
  workoutSessionReducer,
  type SetLogEditableField,
} from "./workoutSessionReducer";

export default function ActiveWorkout(): ReactElement | null {
  const { activeWorkout: workout } = useDataContext();
  const {
    handleFinishWorkout,
    handleSaveWorkoutDraft,
    handlePauseWorkout,
    handleDiscardActiveWorkout,
  } = useWorkout();

  const [session, dispatch] = useReducer(
    workoutSessionReducer,
    workout,
    initWorkoutSessionState
  );
  const [elapsed, setElapsed] = useState<number>(() => session.elapsed);
  const [confirmModal, setConfirmModal] =
    useState<WorkoutConfirmModalType | null>(null);

  const elapsedRef = useRef<number>(session.elapsed);
  const isSubmittingRef = useRef<boolean>(false);

  const isSaving = session.status === "finishing";

  useEffect(() => {
    if (session.status !== "active") {
      return;
    }
    const startTime = Date.now() - elapsedRef.current * 1000;
    const interval = setInterval(() => {
      const elapsedTime = Math.floor((Date.now() - startTime) / 1000);
      elapsedRef.current = elapsedTime;
      setElapsed(elapsedTime);
    }, 1000);
    return () => clearInterval(interval);
  }, [session.status]);

  useEffect(() => {
    if (session.status !== "active") {
      return;
    }
    handleSaveWorkoutDraft(session, elapsed);
  }, [session, elapsed, handleSaveWorkoutDraft]);

  if (!session.workout) {
    return null;
  }

  const handleSaveProgress = (): void => {
    handlePauseWorkout(session, elapsedRef.current);
  };

  const handleDiscard = (): void => {
    dispatch({ type: "DISCARD_WORKOUT" });
    handleDiscardActiveWorkout();
  };

  const handleConfirmFinish = async (): Promise<void> => {
    if (
      isSubmittingRef.current ||
      session.status !== "active" ||
      !session.workout
    ) {
      return;
    }

    isSubmittingRef.current = true;
    const finalElapsed = elapsedRef.current;
    dispatch({ type: "FINISH_REQUEST", elapsed: finalElapsed });

    try {
      const saved = await handleFinishWorkout({
        workout: session.workout,
        logs: session.logs,
        duration: finalElapsed,
      });
      if (saved) {
        dispatch({ type: "FINISH_SUCCESS" });
        setConfirmModal(null);
      } else {
        dispatch({ type: "FINISH_ERROR" });
      }
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : DEFAULT_FINISH_ERROR_MESSAGE;
      dispatch({ type: "FINISH_ERROR", error: message });
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const handleUpdateSet = (
    exerciseIndex: number,
    setIndex: number,
    field: SetLogEditableField,
    value: string
  ): void => {
    dispatch({ type: "UPDATE_SET", exerciseIndex, setIndex, field, value });
  };

  const handleToggleSet = (exerciseIndex: number, setIndex: number): void => {
    dispatch({ type: "TOGGLE_SET_COMPLETE", exerciseIndex, setIndex });
  };

  const handleAddSet = (exerciseIndex: number): void => {
    dispatch({ type: "ADD_SET", exerciseIndex });
  };

  const handleRemoveSet = (exerciseIndex: number, setIndex: number): void => {
    dispatch({ type: "REMOVE_SET", exerciseIndex, setIndex });
  };

  const handleStartRest = (exerciseIndex: number): void => {
    dispatch({ type: "START_REST", exerciseIndex });
  };

  const handleDismissRest = (): void => {
    dispatch({ type: "DISMISS_REST" });
  };

  return (
    <>
      <div className="active-workout-screen">
        <header className="active-workout-header">
          <Button
            type="button"
            onClick={() => setConfirmModal("exit")}
            Icon={ArrowLeft}
            iconSize={20}
            text=""
            className="btn-icon active-workout-back-btn"
            disabled={isSaving}
            aria-label="Exit workout"
          />
          <span className="active-workout-timer">{formatTimer(elapsed)}</span>
          <Button
            type="button"
            text="Finish"
            onClick={() => setConfirmModal("finish")}
            className="btn-primary active-workout-finish-btn"
            disabled={isSaving}
            aria-busy={isSaving}
          />
        </header>

        <div className="active-workout-body">
          {session.saveError && !confirmModal && (
            <div role="alert" className="alert-error active-workout-error-banner">
              <span className="active-workout-error-text">
                {session.saveError}
              </span>
              <Button
                type="button"
                text="Retry"
                onClick={handleConfirmFinish}
                disabled={isSaving}
                className="btn-primary active-workout-retry-btn"
              />
            </div>
          )}
          <WorkoutCard
            workout={session.workout}
            logs={session.logs}
            activeRest={session.activeRest}
            onUpdateSet={handleUpdateSet}
            onToggleSet={handleToggleSet}
            onAddSet={handleAddSet}
            onRemoveSet={handleRemoveSet}
            onStartRest={handleStartRest}
            onDismissRest={handleDismissRest}
          />
        </div>
      </div>

      <Modal
        isOpen={Boolean(confirmModal)}
        onClose={() => {
          if (!isSaving) {
            setConfirmModal(null);
          }
        }}
        title="Confirm Action"
      >
        <div className="active-workout-modal-body">
          <p className="active-workout-modal-prompt">
            {confirmModal === "exit" ? "Save progress?" : "Finished workout?"}
          </p>
          {confirmModal === "finish" && session.saveError && (
            <div role="alert" className="alert-error active-workout-error-text">
              {session.saveError}
            </div>
          )}
          <div className="active-workout-modal-actions">
            <Button
              type="button"
              text="Cancel"
              onClick={() => setConfirmModal(null)}
              disabled={isSaving}
              className="btn-secondary active-workout-modal-btn"
            />
            {confirmModal === "exit" ? (
              <>
                <Button
                  type="button"
                  text="Save"
                  onClick={handleSaveProgress}
                  className="btn-primary active-workout-modal-btn"
                />
                <Button
                  type="button"
                  text="Discard"
                  onClick={handleDiscard}
                  className="btn-danger active-workout-modal-btn"
                />
              </>
            ) : (
              <Button
                type="button"
                text={
                  isSaving ? (
                    <span className="active-workout-saving-label">
                      <Loader2
                        className="animate-spin"
                        size={16}
                        aria-hidden="true"
                      />
                      Saving...
                    </span>
                  ) : session.saveError ? (
                    "Retry"
                  ) : (
                    "Finish"
                  )
                }
                onClick={handleConfirmFinish}
                disabled={isSaving}
                aria-busy={isSaving}
                className="btn-primary active-workout-modal-btn"
              />
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
