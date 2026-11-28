import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import Modal from "../../components/ui/Modal";
import Button from "../../components/ui/Button";

export default function ResetProgramModal({
  isOpen,
  onClose,
  onConfirmReset,
  isSyncPending = false,
  isSyncFailed = false,
  syncError = null,
  onRetrySync,
}) {
  const [isResetting, setIsResetting] = useState(false);
  const [resetError, setResetError] = useState(null);
  const isResettingRef = useRef(false);

  const handleClose = () => {
    if (isResettingRef.current || isResetting) {
      return;
    }
    setResetError(null);
    onClose();
  };

  const handleConfirm = async () => {
    if (isResettingRef.current || isSyncPending || isSyncFailed) {
      return;
    }
    isResettingRef.current = true;
    setIsResetting(true);
    setResetError(null);
    try {
      await onConfirmReset();
      onClose();
    } catch (error) {
      setResetError(
        error?.message || "Failed to reset program. Please try again."
      );
    } finally {
      isResettingRef.current = false;
      setIsResetting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Reset Program?">
      <div className="flex flex-col gap-4">
        <p className="text-lg">
          Are you sure you want to reset your current program? Your workout plan
          and profile will be cleared, but your workout history will be
          preserved.
        </p>
        {isSyncFailed && (
          <div
            role="alert"
            className="alert-error flex items-center justify-between gap-3"
          >
            <span className="text-lg font-bold">
              {syncError?.message || "Failed to sync your cloud data."}
            </span>
            <Button
              type="button"
              text="Retry Sync"
              onClick={() => onRetrySync?.()}
              className="button btn-primary text-base font-bold uppercase p-2 letter-spacing-2 shrink-0"
            />
          </div>
        )}
        {!isSyncFailed && isSyncPending && (
          <div
            role="status"
            aria-live="polite"
            className="card p-3 flex items-center justify-center gap-2 text-muted text-lg font-bold"
          >
            <Loader2 className="animate-spin" size={16} aria-hidden="true" />
            <span>Still syncing your cloud data...</span>
          </div>
        )}
        {!isResetting && resetError && (
          <div role="alert" className="alert-error text-lg font-bold">
            {resetError}
          </div>
        )}
        <div className="flex justify-center w-full gap-2">
          <Button
            type="button"
            text="Cancel"
            onClick={handleClose}
            disabled={isResetting}
            className="button btn-muted w-full font-bold text-lg uppercase p-4 letter-spacing-2"
          />
          <Button
            type="button"
            text={
              isResetting ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2
                    className="animate-spin"
                    size={16}
                    aria-hidden="true"
                  />
                  Resetting...
                </span>
              ) : resetError ? (
                "Retry"
              ) : (
                "Reset Program"
              )
            }
            onClick={handleConfirm}
            disabled={isResetting || isSyncPending || isSyncFailed}
            aria-busy={isResetting}
            className="button btn-danger w-full font-bold text-lg uppercase p-4 letter-spacing-2"
          />
        </div>
      </div>
    </Modal>
  );
}
