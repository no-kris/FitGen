import { useRef, useState, type ReactElement } from "react";
import { Loader2, LogOut } from "lucide-react";
import Button from "../../components/ui/Button";
import SyncStatusBanner from "../../components/ui/SyncStatusBanner";
import getErrorMessage from "../../utils/getErrorMessage";

const PRIVACY_POLICY_URL =
  "https://docs.google.com/document/d/e/2PACX-1vQIArxvMDxCVizYEzY1IgbwGab-v29NuDK43yi6oeIvZZxDmwIBbj_68wbUIsTdFOWQSC9sUbzSrdHX/pub";
const FALLBACK_LOGOUT_ERROR = "Failed to log out. Please try again.";

export interface AccountActionsSectionProps {
  isSyncPending: boolean;
  isSyncFailed: boolean;
  syncError: Error | { message?: string } | null;
  onRetrySync?: () => void;
  onLogout: () => Promise<void>;
  onOpenReset: () => void;
  onOpenDeleteAccount: () => void;
  onOpenReport: () => void;
}

export default function AccountActionsSection({
  isSyncPending,
  isSyncFailed,
  syncError,
  onRetrySync,
  onLogout,
  onOpenReset,
  onOpenDeleteAccount,
  onOpenReport,
}: AccountActionsSectionProps): ReactElement {
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const isLoggingOutRef = useRef<boolean>(false);

  const handleLogoutClick = async (): Promise<void> => {
    if (isLoggingOutRef.current) {
      return;
    }
    isLoggingOutRef.current = true;
    setIsLoggingOut(true);
    setLogoutError(null);
    try {
      await onLogout();
    } catch (error: unknown) {
      setLogoutError(getErrorMessage(error, FALLBACK_LOGOUT_ERROR));
    } finally {
      isLoggingOutRef.current = false;
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div>
        <SyncStatusBanner
          isSyncPending={isSyncPending}
          isSyncFailed={isSyncFailed}
          error={syncError}
          onRetrySync={onRetrySync}
          className="mb-4"
        />
        {logoutError && (
          <div
            role="alert"
            className="alert-error flex items-center justify-between gap-3 mb-4"
          >
            <span className="text-lg font-bold">{logoutError}</span>
            <Button
              type="button"
              text="Retry"
              onClick={() => void handleLogoutClick()}
              disabled={isLoggingOut}
              className="button btn-primary text-base font-bold uppercase p-2 letter-spacing-2 shrink-0"
            />
          </div>
        )}
        <Button
          type="button"
          text="RESET SYSTEM"
          onClick={onOpenReset}
          className="button btn-danger w-full mb-4 text-2xl font-bold letter-spacing-2 p-3"
        />
        <Button
          type="button"
          text={
            isLoggingOut ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2
                  className="animate-spin"
                  size={16}
                  aria-hidden="true"
                />
                Logging out...
              </span>
            ) : (
              "LOGOUT"
            )
          }
          onClick={() => void handleLogoutClick()}
          Icon={isLoggingOut ? null : LogOut}
          iconSize={20}
          disabled={isLoggingOut}
          aria-busy={isLoggingOut}
          className="flex items-center justify-center gap-2 button btn-secondary w-full mb-4 text-2xl font-bold letter-spacing-2 p-3"
        />
      </div>

      <div className="flex justify-between pb-4">
        <Button
          type="button"
          text="PRIVACY POLICY"
          onClick={() =>
            window.open(PRIVACY_POLICY_URL, "_blank", "noopener,noreferrer")
          }
          className="text-success uppercase"
        />
        <Button
          type="button"
          text="DELETE ACCOUNT"
          onClick={onOpenDeleteAccount}
          className="text-error uppercase"
        />
        <Button
          type="button"
          text="File REPORT"
          onClick={onOpenReport}
          className="text-primary uppercase"
        />
      </div>
    </div>
  );
}
