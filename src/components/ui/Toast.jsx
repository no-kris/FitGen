import { useEffect, useRef } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import {
  DEFAULT_TOAST_DURATION,
  TOAST_VARIANTS,
} from "../../context/ToastContext";

const VALID_VARIANTS = new Set(Object.values(TOAST_VARIANTS));

export default function Toast({
  message,
  variant = TOAST_VARIANTS.INFO,
  onDismiss,
  duration = DEFAULT_TOAST_DURATION,
}) {
  const isValidMessage =
    typeof message === "string" && message.trim().length > 0;
  const normalizedVariant = VALID_VARIANTS.has(variant)
    ? variant
    : TOAST_VARIANTS.INFO;
  const hasDismiss = typeof onDismiss === "function";
  const isError = normalizedVariant === TOAST_VARIANTS.ERROR;

  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (
      !isValidMessage ||
      !hasDismiss ||
      typeof duration !== "number" ||
      !Number.isFinite(duration) ||
      duration <= 0
    ) {
      return undefined;
    }

    const timerId = setTimeout(() => {
      onDismissRef.current?.();
    }, duration);

    return () => clearTimeout(timerId);
  }, [isValidMessage, hasDismiss, duration, message, normalizedVariant]);

  if (!isValidMessage) {
    return null;
  }

  const iconElement =
    normalizedVariant === TOAST_VARIANTS.SUCCESS ? (
      <CheckCircle2
        size={18}
        className="toast-icon shrink-0"
        aria-hidden="true"
      />
    ) : normalizedVariant === TOAST_VARIANTS.ERROR ? (
      <AlertCircle
        size={18}
        className="toast-icon shrink-0"
        aria-hidden="true"
      />
    ) : (
      <Info size={18} className="toast-icon shrink-0" aria-hidden="true" />
    );

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      aria-atomic="true"
      className={`toast toast-${normalizedVariant}`}
    >
      {iconElement}
      <span className="toast-message">{message}</span>
      {hasDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="toast-dismiss shrink-0"
          aria-label="Dismiss notification"
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
