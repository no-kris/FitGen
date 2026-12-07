import { useRef, useState, type ReactElement } from "react";
import {
  ChevronRight,
  ExternalLink,
  Flag,
  Loader2,
  LogOut,
  RotateCcw,
  Shield,
  Trash2,
} from "lucide-react";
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
    <div className="account-actions-stack">
      <SyncStatusBanner
        isSyncPending={isSyncPending}
        isSyncFailed={isSyncFailed}
        error={syncError}
        onRetrySync={onRetrySync}
      />

      {logoutError && (
        <div role="alert" className="alert-error account-logout-error">
          <span className="sync-banner-message">{logoutError}</span>
          <Button
            type="button"
            text="Retry"
            onClick={() => void handleLogoutClick()}
            disabled={isLoggingOut}
            className="button btn-secondary sync-banner-retry shrink-0"
          />
        </div>
      )}

      <section
        className="card account-section-card"
        aria-labelledby="account-actions-heading"
      >
        <h2 id="account-actions-heading" className="account-section-label">
          Account
        </h2>
        <div className="account-action-list">
          <Button
            type="button"
            onClick={() => void handleLogoutClick()}
            disabled={isLoggingOut}
            aria-busy={isLoggingOut}
            className="btn-secondary account-action-btn"
            text={
              <>
                <span className="account-action-main">
                  {isLoggingOut ? (
                    <Loader2
                      className="animate-spin account-action-icon"
                      size={18}
                      aria-hidden="true"
                    />
                  ) : (
                    <LogOut
                      className="account-action-icon"
                      size={18}
                      aria-hidden="true"
                    />
                  )}
                  <span>{isLoggingOut ? "Logging out..." : "Logout"}</span>
                </span>
                {!isLoggingOut && (
                  <ChevronRight
                    className="account-action-trailing"
                    size={16}
                    aria-hidden="true"
                  />
                )}
              </>
            }
          />
          <Button
            type="button"
            onClick={onOpenReport}
            className="btn-secondary account-action-btn"
            text={
              <>
                <span className="account-action-main">
                  <Flag
                    className="account-action-icon"
                    size={18}
                    aria-hidden="true"
                  />
                  <span>File Report</span>
                </span>
                <ChevronRight
                  className="account-action-trailing"
                  size={16}
                  aria-hidden="true"
                />
              </>
            }
          />
          <Button
            type="button"
            onClick={() =>
              window.open(PRIVACY_POLICY_URL, "_blank", "noopener,noreferrer")
            }
            className="btn-secondary account-action-btn"
            text={
              <>
                <span className="account-action-main">
                  <Shield
                    className="account-action-icon"
                    size={18}
                    aria-hidden="true"
                  />
                  <span>Privacy Policy</span>
                </span>
                <ExternalLink
                  className="account-action-trailing"
                  size={16}
                  aria-hidden="true"
                />
              </>
            }
          />
        </div>
      </section>

      <section
        className="card account-section-card danger-zone-card"
        aria-labelledby="danger-zone-heading"
      >
        <div className="danger-zone-header">
          <h2 id="danger-zone-heading" className="danger-zone-label">
            Danger Zone
          </h2>
          <p className="danger-zone-description">
            Reset your active plan or permanently delete your account.
          </p>
        </div>
        <div className="account-action-list">
          <Button
            type="button"
            onClick={onOpenReset}
            className="btn-danger-subtle account-action-btn"
            text={
              <>
                <span className="account-action-main">
                  <RotateCcw
                    className="danger-action-icon"
                    size={18}
                    aria-hidden="true"
                  />
                  <span>Reset Program</span>
                </span>
                <ChevronRight
                  className="danger-action-trailing"
                  size={16}
                  aria-hidden="true"
                />
              </>
            }
          />
          <Button
            type="button"
            onClick={onOpenDeleteAccount}
            className="btn-danger-subtle account-action-btn"
            text={
              <>
                <span className="account-action-main">
                  <Trash2
                    className="danger-action-icon"
                    size={18}
                    aria-hidden="true"
                  />
                  <span>Delete Account</span>
                </span>
                <ChevronRight
                  className="danger-action-trailing"
                  size={16}
                  aria-hidden="true"
                />
              </>
            }
          />
        </div>
      </section>
    </div>
  );
}
