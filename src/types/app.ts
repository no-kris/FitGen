export type AppView = "welcome" | "plan" | "logs" | "profile" | "active";

export type SyncStatus = "loading" | "ready" | "error";

export type ToastVariant = "info" | "success" | "error";

export interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
  duration: number | null;
}

export interface ToastOptions {
  message: string;
  variant?: ToastVariant;
  duration?: number | null;
}

export type ShowToastInput = string | ToastOptions;

export interface ToastContextValue {
  showToast: (input: ShowToastInput) => string | null;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

export interface ModalBaseProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
}

export type ProfileModalType = "reset" | "report" | "delete-account";

export type WorkoutConfirmModalType = "exit" | "finish";
