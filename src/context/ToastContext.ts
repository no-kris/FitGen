import { createContext, useContext } from "react";
import type {
  ShowToastInput,
  ToastContextValue,
  ToastItem,
  ToastOptions,
  ToastVariant,
} from "../types";

export type {
  ShowToastInput,
  ToastContextValue,
  ToastItem,
  ToastOptions,
  ToastVariant,
};

export const TOAST_VARIANTS = Object.freeze({
  INFO: "info",
  SUCCESS: "success",
  ERROR: "error",
} as const);

export const DEFAULT_TOAST_DURATION = 4000;
export const MAX_VISIBLE_TOASTS = 3;

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToastContext(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error(
      "useToastContext must be used within a ToastContext.Provider"
    );
  }
  return context;
}
