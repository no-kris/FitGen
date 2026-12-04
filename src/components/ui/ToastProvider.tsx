import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  DEFAULT_TOAST_DURATION,
  MAX_VISIBLE_TOASTS,
  TOAST_VARIANTS,
  ToastContext,
  type ShowToastInput,
  type ToastContextValue,
  type ToastItem,
  type ToastVariant,
} from "../../context/ToastContext";
import Toast from "./Toast";

export interface ToastProviderProps {
  children: ReactNode;
}

const VALID_VARIANTS = new Set<string>(Object.values(TOAST_VARIANTS));

function normalizeVariant(variant: unknown): ToastVariant {
  return typeof variant === "string" && VALID_VARIANTS.has(variant)
    ? (variant as ToastVariant)
    : TOAST_VARIANTS.INFO;
}

export default function ToastProvider({
  children,
}: ToastProviderProps): ReactElement {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef<number>(0);

  const showToast = useCallback((input: ShowToastInput): string | null => {
    let message: unknown;
    let variant: unknown;
    let duration: number | null | undefined;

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

    const normalizedVariant = normalizeVariant(variant);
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

  const dismissToast = useCallback((id: string): void => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearToasts = useCallback((): void => {
    setToasts([]);
  }, []);

  const contextValue = useMemo<ToastContextValue>(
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
