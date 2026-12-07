import { useState, type ChangeEvent, type ReactElement } from "react";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import TextArea from "../../components/ui/TextArea";
import { MAX_TEXT_INPUT_LENGTH } from "../../shared/inputLimits";
import type { ModalBaseProps } from "../../types";

export interface ReportIssueModalProps
  extends Pick<ModalBaseProps, "isOpen" | "onClose"> {
  onSubmitReport?: (mailtoHref: string) => void;
}

export default function ReportIssueModal({
  isOpen,
  onClose,
  onSubmitReport,
}: ReportIssueModalProps): ReactElement {
  const [reportReason, setReportReason] = useState<string>("");

  const handleClose = (): void => {
    setReportReason("");
    onClose();
  };

  const handleSubmit = (): void => {
    if (!reportReason.trim()) {
      return;
    }

    const subject = encodeURIComponent("FitGen App Report");
    const body = encodeURIComponent(reportReason);
    const email = import.meta.env.VITE_DEV_EMAIL ?? "";
    const mailtoHref = `mailto:${email}?subject=${subject}&body=${body}`;

    if (onSubmitReport) {
      onSubmitReport(mailtoHref);
    } else {
      window.location.href = mailtoHref;
    }

    setReportReason("");
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="File Report">
      <div className="report-modal-body">
        <p className="report-modal-intro">
          Describe the issue you are experiencing. This will open your default
          email client.
        </p>
        <TextArea
          label="Reason for report"
          placeholder="Describe what happened..."
          value={reportReason}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
            setReportReason(e.target.value)
          }
          rows={4}
          maxLength={MAX_TEXT_INPUT_LENGTH}
          showCounter
        />
        <div className="report-modal-actions">
          <Button
            type="button"
            text="Cancel"
            onClick={handleClose}
            className="btn-secondary report-modal-btn"
          />
          <Button
            type="button"
            text="Submit"
            onClick={handleSubmit}
            disabled={!reportReason.trim()}
            className="btn-primary report-modal-btn"
          />
        </div>
      </div>
    </Modal>
  );
}
