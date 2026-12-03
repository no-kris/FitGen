import { useId, useState, type ChangeEvent, type ReactElement } from "react";
import { Loader2 } from "lucide-react";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import TextInput from "../../components/ui/TextInput";
import type { ModalBaseProps } from "../../types";

export interface FeedbackModalProps
  extends Pick<ModalBaseProps, "isOpen" | "onClose"> {
  isLoading?: boolean;
  weekNumber: number;
  onCheckin: (feedback: string) => void | Promise<unknown>;
}

export default function FeedbackModal({
  isOpen,
  onClose,
  isLoading = false,
  weekNumber,
  onCheckin,
}: FeedbackModalProps): ReactElement | null {
  const [feedback, setFeedback] = useState<string>("");
  const feedbackInputId = useId();

  if (!isOpen) return null;

  const handleClose = (): void => {
    if (isLoading) return;
    onClose();
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>): void => {
    setFeedback(e.target.value);
  };

  const handleSubmit = (): void => {
    if (isLoading) return;
    void onCheckin(feedback);
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Check-in">
      <div className="flex flex-col gap-2">
        <p className="text-muted mb-4 text-lg line-height-2 letter-spacing-2">
          WEEK {weekNumber} STATUS REPORT. PLEASE LOG INJURIES OR FEEDBACK FOR
          OPTIMIZATION.
        </p>
        <TextInput
          id={feedbackInputId}
          value={feedback}
          onChange={handleChange}
          label="Feedback"
          placeholder="(e.g. I had aches in my shoulder.)"
          className="mb-4 w-full input"
        />
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={isLoading}
          aria-busy={isLoading}
          aria-label={isLoading ? "Submitting check-in" : undefined}
          className="button btn-primary w-full p-4 font-bold text-xl uppercase letter-spacing-2"
          text={
            isLoading ? (
              <Loader2 className="animate-spin" size={24} aria-hidden="true" />
            ) : (
              "CHECK-IN"
            )
          }
        />
      </div>
    </Modal>
  );
}
