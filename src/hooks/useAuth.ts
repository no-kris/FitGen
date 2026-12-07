import { authService } from "../services/firebase/authServices";
import { activeWorkoutStore } from "../services/storage/activeWorkoutStore";
import { TOAST_VARIANTS, type ShowToastInput } from "../context/ToastContext";
import getErrorMessage from "../utils/getErrorMessage";

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface AuthUserIdentity {
  uid?: string | null;
  email?: string | null;
  isAnonymous?: boolean;
}

export interface UseAuthOptions {
  user?: AuthUserIdentity | null;
  clearStorage?: () => void;
  setShowAuth?: (show: boolean) => void;
  deleteAll?: () => Promise<unknown>;
  showToast?: (input: ShowToastInput) => string | null;
}

export type AccountDeletionStage = "reauthenticate" | "firestore" | "auth";

export interface AccountDeletionError extends Error {
  code?: string;
  stage: AccountDeletionStage;
}

export interface DeleteAccountResult {
  deleted: true;
}

export interface UseAuthResult {
  handleSignUp: (userData: AuthCredentials) => Promise<void>;
  handleLogin: (userData: AuthCredentials) => Promise<void>;
  handleResetPassword: (email: string) => Promise<void>;
  handleLogout: () => Promise<void>;
  handleDeleteAccount: (password: string) => Promise<DeleteAccountResult>;
}

function getErrorCode(error: unknown): string | undefined {
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    return (error as { code: string }).code;
  }
  return undefined;
}

function createAccountDeletionError(
  message: string,
  stage: AccountDeletionStage,
  code?: string
): AccountDeletionError {
  return Object.assign(new Error(message), { code, stage });
}

function mapReauthErrorMessage(error: unknown): string {
  switch (getErrorCode(error)) {
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Incorrect password. Please try again.";
    case "auth/too-many-requests":
      return "Too many failed attempts. Please wait a moment and try again.";
    case "auth/network-request-failed":
      return "Network error. Please check your connection and try again.";
    case "auth/user-mismatch":
    case "auth/user-not-found":
      return "Unable to verify your account. Please log out and sign back in.";
    default:
      return getErrorMessage(
        error,
        "Failed to verify your password. Please try again."
      );
  }
}

export function useAuth({
  user,
  clearStorage,
  setShowAuth,
  deleteAll,
  showToast,
}: UseAuthOptions = {}): UseAuthResult {
  const handleSignUp = async (userData: AuthCredentials): Promise<void> => {
    try {
      await authService.signUp(userData.email, userData.password);
      showToast?.({
        message: "Account successfully created!",
        variant: TOAST_VARIANTS.SUCCESS,
      });
      setShowAuth?.(false);
    } catch (error) {
      console.error("Signup failed", error);
      throw new Error("Failed to Sign up. Try again.");
    }
  };

  const handleLogin = async (userData: AuthCredentials): Promise<void> => {
    try {
      await authService.signIn(userData.email, userData.password);
      setShowAuth?.(false);
    } catch (error) {
      console.error("Login failed", error);
      throw new Error("Failed to login. Try again or create an account.");
    }
  };

  const handleResetPassword = async (email: string): Promise<void> => {
    try {
      await authService.resetPassword(email);
    } catch (error) {
      console.error("Reset password failed", error);
    }
  };

  const handleDeleteAccount = async (
    password: string
  ): Promise<DeleteAccountResult> => {
    if (!user || !user.uid) {
      throw new Error("No authenticated user found.");
    }
    if (typeof password !== "string" || password.length === 0) {
      throw new Error("Please enter your password to confirm account deletion.");
    }
    if (typeof deleteAll !== "function") {
      throw new Error("Account deletion is unavailable. Please try again.");
    }

    try {
      await authService.reauthenticate(password);
    } catch (error) {
      console.error("Account deletion re-authentication failed:", error);
      throw createAccountDeletionError(
        mapReauthErrorMessage(error),
        "reauthenticate",
        getErrorCode(error)
      );
    }

    try {
      await deleteAll();
    } catch (error) {
      console.error("Failed to delete user data:", error);
      throw createAccountDeletionError(
        "Failed to delete your cloud data. Your account was not deleted. Please try again.",
        "firestore",
        getErrorCode(error)
      );
    }

    try {
      await authService.deleteAccount();
    } catch (error) {
      console.error("Failed to delete auth account:", error);
      const code = getErrorCode(error);
      const message =
        code === "auth/requires-recent-login"
          ? "Your session expired before account deletion completed. Please re-enter your password and try again."
          : "Your cloud data was deleted, but we could not remove your login account. Please try again.";
      throw createAccountDeletionError(message, "auth", code);
    }

    activeWorkoutStore.clear();
    if (typeof clearStorage === "function") {
      clearStorage();
    }
    return { deleted: true };
  };

  const handleLogout = async (): Promise<void> => {
    try {
      await authService.logout();
    } catch (error) {
      console.error("Logout failed", error);
      throw new Error("Failed to log out. Please try again.");
    }
    activeWorkoutStore.clear();
    if (typeof clearStorage === "function") {
      clearStorage();
    }
  };

  return {
    handleSignUp,
    handleLogin,
    handleResetPassword,
    handleLogout,
    handleDeleteAccount,
  };
}
