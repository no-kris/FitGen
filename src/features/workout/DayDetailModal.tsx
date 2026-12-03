import { useRef, useState, type ReactElement } from "react";
import { Loader2, Shuffle } from "lucide-react";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import type { ModalBaseProps, PlanDay } from "../../types";
import ExerciseAlternativeList from "./ExerciseAlternativeList";

export interface SwapTarget {
  exerciseIndex: number;
  altName: string;
}

export interface SwapFailure extends SwapTarget {
  message: string;
}

export interface DayDetailModalProps
  extends Pick<ModalBaseProps, "isOpen" | "onClose"> {
  details: PlanDay | null;
  onReplaceExercise: (exerciseIndex: number, altName: string) => Promise<unknown> | void;
  isSyncPending?: boolean;
  isSyncFailed?: boolean;
  syncError?: Error | { message?: string } | null;
  onRetrySync?: () => void;
}

const DEFAULT_SWAP_ERROR_MESSAGE = "Failed to replace exercise. Please try again.";
const DEFAULT_SYNC_ERROR_MESSAGE = "Failed to sync your cloud data.";

function getErrorMessage(error: unknown, fallback: string): string {
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message.trim().length > 0
  ) {
    return error.message;
  }
  return fallback;
}

export default function DayDetailModal({
  isOpen,
  onClose,
  details,
  onReplaceExercise,
  isSyncPending = false,
  isSyncFailed = false,
  syncError = null,
  onRetrySync,
}: DayDetailModalProps): ReactElement | null {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const [pendingSwap, setPendingSwap] = useState<SwapTarget | null>(null);
  const [swapFailure, setSwapFailure] = useState<SwapFailure | null>(null);
  const isReplacingRef = useRef<boolean>(false);

  const isReplacing = pendingSwap !== null;
  const isSwapDisabled = isReplacing || isSyncPending || isSyncFailed;

  if (!isOpen || !details) return null;

  const exercises = Array.isArray(details.exercises) ? details.exercises : [];

  const handleClose = (): void => {
    if (isReplacingRef.current || isReplacing) return;
    setExpandedIndex(null);
    setSwapFailure(null);
    onClose();
  };

  const handleExpand = (index: number): void => {
    if (isReplacingRef.current || isReplacing) return;
    setSwapFailure(null);
    setExpandedIndex((prev) => (prev === index ? null : index));
  };

  const handleSelectAlternative = async (index: number, alt: string): Promise<void> => {
    if (isReplacingRef.current || isSyncPending || isSyncFailed) return;
    isReplacingRef.current = true;
    setPendingSwap({ exerciseIndex: index, altName: alt });
    setSwapFailure(null);

    try {
      await onReplaceExercise(index, alt);
      setExpandedIndex(null);
    } catch (error: unknown) {
      setSwapFailure({
        exerciseIndex: index,
        altName: alt,
        message: getErrorMessage(error, DEFAULT_SWAP_ERROR_MESSAGE),
      });
    } finally {
      isReplacingRef.current = false;
      setPendingSwap(null);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="WORKOUT DETAILS">
      <div className="view-container p-2">
        <div className="flex flex-col gap-3 justify-between pb-2">
          <div>
            <h1 className="text-3xl font-bold">{details.dayName}</h1>
            <span className="text-primary text-lg">{details.focus}</span>
          </div>

          {isSyncFailed ? (
            <div role="alert" className="alert-error flex items-center justify-between gap-3">
              <span className="text-lg font-bold">
                {getErrorMessage(syncError, DEFAULT_SYNC_ERROR_MESSAGE)}
              </span>
              <Button
                type="button"
                text="Retry Sync"
                onClick={() => onRetrySync?.()}
                className="button btn-primary text-base font-bold uppercase p-2 letter-spacing-2 shrink-0"
              />
            </div>
          ) : (
            isSyncPending && (
              <div
                role="status"
                aria-live="polite"
                className="card p-3 flex items-center justify-center gap-2 text-muted text-lg font-bold"
              >
                <Loader2 className="animate-spin" size={16} aria-hidden="true" />
                <span>Still syncing your cloud data...</span>
              </div>
            )
          )}

          {swapFailure && (
            <div role="alert" className="alert-error flex items-center justify-between gap-3">
              <span className="text-lg font-bold">{swapFailure.message}</span>
              <Button
                type="button"
                text="Retry"
                disabled={isSwapDisabled}
                onClick={() =>
                  void handleSelectAlternative(swapFailure.exerciseIndex, swapFailure.altName)
                }
                className="button btn-primary text-base font-bold uppercase p-2 letter-spacing-2 shrink-0"
              />
            </div>
          )}

          <div>
            {exercises.map((exercise, index) => (
              <div key={index} className="card mb-4">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h2 className="text-xl font-bold">{exercise.name}</h2>
                    <div>
                      <span className="text-primary text-lg font-bold letter-spacing-2">
                        {exercise.sets} SETS x {exercise.reps} REPS
                      </span>
                    </div>
                  </div>
                  <div>
                    {Array.isArray(exercise.alternatives) && exercise.alternatives.length > 0 && (
                      <Button
                        type="button"
                        onClick={() => handleExpand(index)}
                        Icon={Shuffle}
                        iconSize={20}
                        disabled={isReplacing}
                        aria-label={`Swap ${exercise.name}`}
                        aria-expanded={expandedIndex === index}
                        className={`px-2 py-1 ${
                          expandedIndex === index ? "text-primary" : "text-muted"
                        }`}
                        text=""
                      />
                    )}
                  </div>
                </div>
                {expandedIndex === index && (
                  <ExerciseAlternativeList
                    alternatives={exercise.alternatives}
                    pendingAlternative={
                      pendingSwap?.exerciseIndex === index ? pendingSwap.altName : null
                    }
                    isDisabled={isSwapDisabled}
                    onSelect={(alt) => void handleSelectAlternative(index, alt)}
                  />
                )}
              </div>
            ))}
          </div>

          <Button
            type="button"
            text="CLOSE"
            disabled={isReplacing}
            className="button btn-muted p-2 w-full font-bold text-xl uppercase"
            onClick={handleClose}
          />
        </div>
      </div>
    </Modal>
  );
}
