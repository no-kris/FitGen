import { useState, type ChangeEvent, type ReactElement } from "react";
import { Loader2 } from "lucide-react";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import TextArea from "../../components/ui/TextArea";
import { MAX_TEXT_INPUT_LENGTH } from "../../shared/inputLimits";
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

  if (!isOpen) return null;

  const handleClose = (): void => {
    if (isLoading) return;
    onClose();
  };

  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>): void => {
    setFeedback(e.target.value);
  };

  const handleSubmit = (): void => {
    if (isLoading) return;
    void onCheckin(feedback);
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Check-in">
      <div className="feedback-modal-body">
        <p className="feedback-modal-intro">
          Week {weekNumber} status report. Share any injuries, fatigue, or
          feedback to tune next week.
        </p>
        <TextArea
          value={feedback}
          onChange={handleChange}
          label="Feedback"
          placeholder="e.g. Left shoulder felt tight on overhead press."
          rows={4}
          maxLength={MAX_TEXT_INPUT_LENGTH}
          showCounter
          disabled={isLoading}
        />
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={isLoading}
          aria-busy={isLoading}
          aria-label={isLoading ? "Submitting check-in" : undefined}
          className="btn-primary feedback-modal-submit"
          text={
            isLoading ? (
              <Loader2 className="animate-spin" size={20} aria-hidden="true" />
            ) : (
              "CHECK-IN"
            )
          }
        />
      </div>
    </Modal>
  );
}
