import type { ReactElement } from "react";
import { Loader2 } from "lucide-react";
import getErrorMessage from "../../utils/getErrorMessage";
import Button from "./Button";

export interface SyncStatusBannerProps {
  isSyncPending?: boolean;
  isSyncFailed?: boolean;
  error?: Error | { message?: string } | null;
  onRetrySync?: () => void;
  className?: string;
  pendingMessage?: string;
  fallbackErrorMessage?: string;
}

const DEFAULT_PENDING_MESSAGE = "Syncing your cloud data...";
const DEFAULT_ERROR_MESSAGE = "Failed to sync your cloud data.";

function appendClassName(base: string, extra: string): string {
  const trimmed = extra.trim();
  return trimmed.length > 0 ? `${base} ${trimmed}` : base;
}

export default function SyncStatusBanner({
  isSyncPending = false,
  isSyncFailed = false,
  error = null,
  onRetrySync,
  className = "",
  pendingMessage = DEFAULT_PENDING_MESSAGE,
  fallbackErrorMessage = DEFAULT_ERROR_MESSAGE,
}: SyncStatusBannerProps): ReactElement | null {
  if (isSyncFailed) {
    return (
      <div
        role="alert"
        className={appendClassName(
          "alert-error flex items-center justify-between gap-3",
          className
        )}
      >
        <span className="sync-banner-message">
          {getErrorMessage(error, fallbackErrorMessage)}
        </span>
        <Button
          type="button"
          text="Retry Sync"
          onClick={() => onRetrySync?.()}
          className="button btn-secondary sync-banner-retry shrink-0"
        />
      </div>
    );
  }

  if (isSyncPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={appendClassName("sync-banner-pending", className)}
      >
        <Loader2 className="animate-spin shrink-0" size={16} aria-hidden="true" />
        <span>{pendingMessage}</span>
      </div>
    );
  }

  return null;
}
