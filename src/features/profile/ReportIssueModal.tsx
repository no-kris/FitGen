import { useState, type ChangeEvent, type ReactElement } from "react";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import TextInput from "../../components/ui/TextInput";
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
      <div className="flex flex-col gap-4">
        <p className="text-base text-muted line-height-2 letter-spacing-2">
          Describe the issue you are experiencing. This will open your default
          email client.
        </p>
        <TextInput
          id={undefined}
          label={undefined}
          aria-label="Reason for report"
          placeholder="Reason for report..."
          value={reportReason}
          onChange={(e: ChangeEvent<HTMLInputElement>) =>
            setReportReason(e.target.value)
          }
          className="input input-bordered w-full text-primary"
        />
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            text="Cancel"
            onClick={handleClose}
            className="button btn-muted font-bold text-lg uppercase p-3"
          />
          <Button
            type="button"
            text="Submit"
            onClick={handleSubmit}
            disabled={!reportReason.trim()}
            className="button btn-primary font-bold text-lg uppercase p-3"
          />
        </div>
      </div>
    </Modal>
  );
}
