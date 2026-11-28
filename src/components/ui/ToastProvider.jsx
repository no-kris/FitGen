import { useCallback, useMemo, useRef, useState } from "react";
import {
  DEFAULT_TOAST_DURATION,
  MAX_VISIBLE_TOASTS,
  TOAST_VARIANTS,
  ToastContext,
} from "../../context/ToastContext";
import Toast from "./Toast";

const VALID_VARIANTS = new Set(Object.values(TOAST_VARIANTS));

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextIdRef = useRef(0);

  const showToast = useCallback((input) => {
    let message;
    let variant;
    let duration;

    if (typeof input === "string") {
      message = input;
    } else if (input && typeof input === "object") {
      ({ message, variant, duration } = input);
    } else {
      return null;
    }

    if (typeof message !== "string" || message.trim().length === 0) {
      return null;
    }

    const normalizedVariant = VALID_VARIANTS.has(variant)
      ? variant
      : TOAST_VARIANTS.INFO;
    const resolvedDuration =
      duration === undefined ? DEFAULT_TOAST_DURATION : duration;
    const id = `toast-${++nextIdRef.current}`;

    setToasts((prev) => {
      const trimmed =
        prev.length >= MAX_VISIBLE_TOASTS
          ? prev.slice(prev.length - (MAX_VISIBLE_TOASTS - 1))
          : prev;
      return [
        ...trimmed,
        {
          id,
          message: message.trim(),
          variant: normalizedVariant,
          duration: resolvedDuration,
        },
      ];
    });

    return id;
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearToasts = useCallback(() => {
    setToasts([]);
  }, []);

  const contextValue = useMemo(
    () => ({ showToast, dismissToast, clearToasts }),
    [showToast, dismissToast, clearToasts]
  );

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      {toasts.length > 0 && (
        <div className="toast-container" aria-label="Notifications">
          {toasts.map((toast) => (
            <Toast
              key={toast.id}
              message={toast.message}
              variant={toast.variant}
              duration={toast.duration}
              onDismiss={() => dismissToast(toast.id)}
            />
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}
