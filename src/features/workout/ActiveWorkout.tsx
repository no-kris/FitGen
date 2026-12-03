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
      <div className="flex flex-col h-full">
        <div className="p-4 border-b flex items-center justify-between sticky">
          <Button
            onClick={() => setConfirmModal("exit")}
            Icon={ArrowLeft}
            iconSize={24}
            text=""
            className="text-muted"
            disabled={isSaving}
            aria-label="Exit workout"
          />
          <div className="text-center flex flex-col gap-2">
            <span className="text-xl font-bold text-primary">
              {formatTimer(elapsed)}
            </span>
          </div>
          <Button
            text="FINISH"
            onClick={() => setConfirmModal("finish")}
            className="text-lg bg-primary text-dark p-2 letter-spacing-2"
            disabled={isSaving}
            aria-busy={isSaving}
          />
        </div>

        <div className="p-4 flex flex-col gap-4">
          {session.saveError && !confirmModal && (
            <div
              role="alert"
              className="alert-error flex items-center justify-between gap-3"
            >
              <span className="text-lg font-bold">{session.saveError}</span>
              <Button
                text="Retry"
                onClick={handleConfirmFinish}
                disabled={isSaving}
                className="button btn-primary text-base font-bold uppercase p-2 letter-spacing-2"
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
        <div className="flex flex-col gap-3">
          <p className="text-lg font-bold">
            {confirmModal === "exit" ? "Save progress?" : "Finished workout?"}
          </p>
          {confirmModal === "finish" && session.saveError && (
            <div role="alert" className="alert-error text-lg font-bold">
              {session.saveError}
            </div>
          )}
          <div className="flex justify-center w-full gap-2">
            <Button
              text="Cancel"
              onClick={() => setConfirmModal(null)}
              disabled={isSaving}
              className="button btn-muted w-full font-bold text-lg uppercase p-4 letter-spacing-2"
            />
            {confirmModal === "exit" ? (
              <>
                <Button
                  text="Save"
                  onClick={handleSaveProgress}
                  className="button btn-primary w-full font-bold text-lg uppercase p-4 letter-spacing-2"
                />
                <Button
                  text="Discard"
                  onClick={handleDiscard}
                  className="button btn-danger w-full font-bold text-lg uppercase p-4 letter-spacing-2"
                />
              </>
            ) : (
              <Button
                text={
                  isSaving ? (
                    <span className="flex items-center justify-center gap-2">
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
                className="button btn-primary w-full font-bold text-lg uppercase p-4 letter-spacing-2"
              />
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
