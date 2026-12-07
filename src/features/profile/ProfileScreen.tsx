import { useState, type ReactElement } from "react";
import DeleteAccountModal from "../auth/DeleteAccountModal";
import { useAuth } from "../../hooks/useAuth";
import { useAuthContext } from "../../context/AuthContext";
import { useDataContext } from "../../context/DataContext";
import type { ProfileModalType } from "../../types";
import AccountActionsSection from "./AccountActionsSection";
import ProfileDetailsCard from "./ProfileDetailsCard";
import ReportIssueModal from "./ReportIssueModal";
import ResetProgramModal from "./ResetProgramModal";

export default function ProfileScreen(): ReactElement {
  const { user } = useAuthContext();
  const {
    profile = null,
    handleResetSystem: onResetSystem,
    clearStorage,
    deleteAll,
    status = "ready",
    error = null,
    retrySync,
  } = useDataContext();
  const { handleLogout, handleDeleteAccount } = useAuth({
    user,
    clearStorage,
    deleteAll,
  });
  const [activeModal, setActiveModal] = useState<ProfileModalType | null>(null);

  const isSyncFailed = Boolean(user && status === "error");
  const isSyncPending = Boolean(user && status === "loading");

  return (
    <div className="profile-screen">
      <header className="screen-header">
        <h1 className="screen-title">Profile</h1>
      </header>

      <ProfileDetailsCard profile={profile} />
      <AccountActionsSection
        isSyncPending={isSyncPending}
        isSyncFailed={isSyncFailed}
        syncError={error}
        onRetrySync={retrySync}
        onLogout={handleLogout}
        onOpenReset={() => setActiveModal("reset")}
        onOpenDeleteAccount={() => setActiveModal("delete-account")}
        onOpenReport={() => setActiveModal("report")}
      />

      {activeModal === "delete-account" && (
        <DeleteAccountModal
          isOpen
          onClose={() => setActiveModal(null)}
          onConfirmDelete={handleDeleteAccount}
        />
      )}

      {activeModal === "reset" && (
        <ResetProgramModal
          isOpen
          onClose={() => setActiveModal(null)}
          onConfirmReset={onResetSystem}
          isSyncPending={isSyncPending}
          isSyncFailed={isSyncFailed}
          syncError={error}
          onRetrySync={retrySync}
        />
      )}

      {activeModal === "report" && (
        <ReportIssueModal
          isOpen
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}
