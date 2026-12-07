import { useRef, useState, type ReactElement } from "react";
import { Loader2 } from "lucide-react";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import SyncStatusBanner from "../../components/ui/SyncStatusBanner";
import type { ModalBaseProps } from "../../types";
import getErrorMessage from "../../utils/getErrorMessage";

const FALLBACK_RESET_ERROR = "Failed to reset program. Please try again.";

export interface ResetProgramModalProps
  extends Pick<ModalBaseProps, "isOpen" | "onClose"> {
  onConfirmReset: () => Promise<unknown> | void;
  isSyncPending?: boolean;
  isSyncFailed?: boolean;
  syncError?: Error | { message?: string } | null;
  onRetrySync?: () => void;
}

export default function ResetProgramModal({
  isOpen,
  onClose,
  onConfirmReset,
  isSyncPending = false,
  isSyncFailed = false,
  syncError = null,
  onRetrySync,
}: ResetProgramModalProps): ReactElement {
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const isResettingRef = useRef<boolean>(false);

  const handleClose = (): void => {
    if (isResettingRef.current || isResetting) {
      return;
    }
    setResetError(null);
    onClose();
  };

  const handleConfirm = async (): Promise<void> => {
    if (isResettingRef.current || isSyncPending || isSyncFailed) {
      return;
    }
    isResettingRef.current = true;
    setIsResetting(true);
    setResetError(null);
    try {
      await onConfirmReset();
      onClose();
    } catch (error: unknown) {
      setResetError(getErrorMessage(error, FALLBACK_RESET_ERROR));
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
        <SyncStatusBanner
          isSyncPending={isSyncPending}
          isSyncFailed={isSyncFailed}
          error={syncError}
          onRetrySync={onRetrySync}
          pendingMessage="Still syncing your cloud data..."
        />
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
            onClick={() => void handleConfirm()}
            disabled={isResetting || isSyncPending || isSyncFailed}
            aria-busy={isResetting}
            className="button btn-danger w-full font-bold text-lg uppercase p-4 letter-spacing-2"
          />
        </div>
      </div>
    </Modal>
  );
}
