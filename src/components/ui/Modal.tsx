import { useEffect, useRef, type ReactElement, type ReactNode } from "react";
import { Terminal, X } from "lucide-react";
import type { ModalBaseProps } from "../../types";

export interface ModalProps extends ModalBaseProps {
  children?: ReactNode;
}

export default function Modal({
  children,
  onClose,
  isOpen,
  title,
}: ModalProps): ReactElement | null {
  const onCloseRef = useRef<() => void>(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        onCloseRef.current();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-2 text-xl text-primary font-bold uppercase">
            <Terminal size={20} aria-hidden="true" />
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-muted"
            aria-label="Close modal"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
