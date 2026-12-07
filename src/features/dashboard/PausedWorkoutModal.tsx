import type { ReactElement } from "react";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import type { ActiveWorkoutDraft, ActiveWorkoutSession } from "../../types";

export interface PausedWorkoutConflict {
  pausedWorkout: ActiveWorkoutDraft;
  requestedDay: ActiveWorkoutSession;
}

export interface PausedWorkoutModalProps {
  conflict: PausedWorkoutConflict | null;
  onResume: (pausedWorkout: ActiveWorkoutDraft) => void;
  onDiscardAndStart: (requestedDay: ActiveWorkoutSession) => void;
  onClose: () => void;
}

export default function PausedWorkoutModal({
  conflict,
  onResume,
  onDiscardAndStart,
  onClose,
}: PausedWorkoutModalProps): ReactElement {
  return (
    <Modal
      isOpen={Boolean(conflict)}
      onClose={onClose}
      title="Workout In Progress"
    >
      {conflict && (
        <div className="flex flex-col gap-3">
          <p className="text-lg">
            You have a paused workout (Week {conflict.pausedWorkout.weekNumber}{" "}
            - {conflict.pausedWorkout.dayName}). Would you like to resume it or
            discard it and start {conflict.requestedDay.dayName}?
          </p>
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              text="Resume Paused"
              onClick={() => onResume(conflict.pausedWorkout)}
              className="button btn-primary w-full font-bold text-lg uppercase p-4 letter-spacing-2"
            />
            <Button
              type="button"
              text="Discard & Start"
              onClick={() => onDiscardAndStart(conflict.requestedDay)}
              className="button btn-danger w-full font-bold text-lg uppercase p-4 letter-spacing-2"
            />
            <Button
              type="button"
              text="Cancel"
              onClick={onClose}
              className="button btn-muted w-full font-bold text-lg uppercase p-4 letter-spacing-2"
            />
          </div>
        </div>
      )}
    </Modal>
  );
}
