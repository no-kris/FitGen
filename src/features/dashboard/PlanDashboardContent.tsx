import { useState, type ReactElement } from "react";
import { CheckCircle2, Notebook, PlusCircle } from "lucide-react";
import Button from "../../components/ui/Button";
import SyncStatusBanner from "../../components/ui/SyncStatusBanner";
import { useAuthContext } from "../../context/AuthContext";
import { useDataContext } from "../../context/DataContext";
import { useWorkout } from "../../hooks/useWorkout";
import type {
  ActiveWorkoutDraft,
  ActiveWorkoutSession,
  PlanDay,
  WorkoutPlan,
} from "../../types";
import DayDetailModal from "../workout/DayDetailModal";
import FeedbackModal from "../workout/FeedbackModal";
import {
  isDayCompleted,
  resolveDashboardSelection,
  type DashboardSelection,
} from "./dashboardHelpers";
import PausedWorkoutModal, {
  type PausedWorkoutConflict,
} from "./PausedWorkoutModal";
import Schedule from "./Schedule";
import WeekSelector from "./WeekSelector";

export interface PlanDashboardContentProps {
  plan: WorkoutPlan;
}

export default function PlanDashboardContent({
  plan,
}: PlanDashboardContentProps): ReactElement {
  const { user } = useAuthContext();
  const {
    workouts = [],
    status = "ready",
    error: dataError = null,
    retrySync,
  } = useDataContext();
  const {
    handleGenerateNextWeek,
    handleReplaceExercise,
    handleStartWorkout,
    handleResumePausedWorkout,
    handleDiscardAndStartWorkout,
  } = useWorkout();

  const [selection, setSelection] = useState<DashboardSelection | null>(null);
  const [showCheckin, setShowCheckin] = useState<boolean>(false);
  const [pausedConflict, setPausedConflict] =
    useState<PausedWorkoutConflict | null>(null);
  const [isGeneratingWeek, setIsGeneratingWeek] = useState<boolean>(false);
  const [checkinError, setCheckinError] = useState<string | null>(null);

  const isSyncFailed = Boolean(user && status === "error");
  const isSyncPending = Boolean(user && status === "loading");
  const weeksLength = plan.weeks.length;
  const { activeWeekIndex, activeDayIndex } = resolveDashboardSelection(
    selection,
    weeksLength
  );
  const currentWeek = plan.weeks[activeWeekIndex] ?? plan.weeks[0];
  const activeDayDetails =
    activeDayIndex !== null && Array.isArray(currentWeek.schedule)
      ? (currentWeek.schedule[activeDayIndex] ?? null)
      : null;

  const checkDayCompleted = (day: PlanDay): boolean =>
    isDayCompleted(workouts, currentWeek.weekNumber, day);

  const isLastAvailableWeek = activeWeekIndex === weeksLength - 1;
  const isProgramCompleted = currentWeek.weekNumber >= plan.totalWeeks;
  const allWorkoutsCompleted = currentWeek.schedule.every(checkDayCompleted);

  const handleSelectWeek = (index: number): void =>
    setSelection({ weekIndex: index, dayIndex: null, forWeeksLength: weeksLength });
  const handleSelectDay = (dayIndex: number): void =>
    setSelection({ weekIndex: activeWeekIndex, dayIndex, forWeeksLength: weeksLength });
  const handleCloseDayDetail = (): void =>
    setSelection({ weekIndex: activeWeekIndex, dayIndex: null, forWeeksLength: weeksLength });

  const handleStartDayWorkout = (day: ActiveWorkoutSession): void => {
    const res = handleStartWorkout(day);
    if (res.status === "conflict") setPausedConflict(res);
  };

  const handleResumeConflict = (paused: ActiveWorkoutDraft): void => {
    setPausedConflict(null);
    handleResumePausedWorkout(paused);
  };

  const handleDiscardConflict = (requested: ActiveWorkoutSession): void => {
    setPausedConflict(null);
    handleDiscardAndStartWorkout(requested);
  };

  const handleCheckin = async (feedback: string): Promise<void> => {
    setIsGeneratingWeek(true);
    setCheckinError(null);
    try {
      await handleGenerateNextWeek(feedback);
      setSelection(null);
      setShowCheckin(false);
    } catch (error: unknown) {
      setCheckinError(
        error instanceof Error && error.message
          ? error.message
          : "Failed to generate next week."
      );
    } finally {
      setIsGeneratingWeek(false);
    }
  };

  return (
    <div className="view-container p-2">
      <div className="flex flex-col gap-3 justify-between border-b pb-2">
        <h1 className="text-3xl font-bold">{plan.programName}</h1>
        <span className="text-primary text-lg">
          WK {currentWeek.weekNumber}/{plan.totalWeeks}
        </span>
        <div className="flex gap-2 mt-2 text-lg text-muted letter-spacing-2 line-height-1">
          <span>{plan.description}</span>
        </div>
      </div>

      <SyncStatusBanner
        isSyncPending={isSyncPending}
        isSyncFailed={isSyncFailed}
        error={dataError}
        onRetrySync={retrySync}
        className="mt-4"
      />

      <WeekSelector
        weeks={plan.weeks}
        activeWeekIndex={activeWeekIndex}
        onSelectWeek={handleSelectWeek}
      />

      {currentWeek.coachNotes && (
        <div className="card flex flex-col gap-3 mt-4">
          <div className="flex gap-4 border-b pb-2 items-center">
            <Notebook className="text-primary" size={24} />
            <h2 className="text-2xl font-bold text-primary">Coach Logs</h2>
          </div>
          <p className="mt-2 text-lg text-muted letter-spacing-2 line-height-1">
            {currentWeek.coachNotes}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-3 mt-4">
        <Schedule
          currentWeek={currentWeek}
          setDetails={handleSelectDay}
          onCompleted={checkDayCompleted}
          onStartWorkout={handleStartDayWorkout}
        />
      </div>

      {isProgramCompleted ? (
        <div className="card flex flex-col text-center border-primary mt-4">
          <div>
            <CheckCircle2 size={40} className="text-success mx-auto mb-2" />
            <h3 className="text-success text-xl font-bold">PROGRAM COMPLETE</h3>
          </div>
          <p className="text-muted text-base mt-2">
            SYSTEM STANDBY. RESET TO BEGIN NEW CYCLE.
          </p>
        </div>
      ) : (
        isLastAvailableWeek && (
          <>
            {checkinError && (
              <div className="text-center text-error">{checkinError}</div>
            )}
            <Button
              type="button"
              text={`CHECK-IN & GENERATE WEEK ${currentWeek.weekNumber + 1}`}
              Icon={PlusCircle}
              iconSize={20}
              onClick={() => setShowCheckin(true)}
              className="flex items-center justify-center gap-4 button btn-primary w-full font-bold text-lg uppercase p-4 letter-spacing-2 mt-4"
              disabled={!allWorkoutsCompleted}
            />
          </>
        )
      )}

      <FeedbackModal
        isOpen={showCheckin}
        onClose={() => setShowCheckin(false)}
        isLoading={isGeneratingWeek}
        weekNumber={currentWeek.weekNumber}
        onCheckin={handleCheckin}
      />

      {activeDayDetails && activeDayIndex !== null && (
        <DayDetailModal
          isOpen
          onClose={handleCloseDayDetail}
          details={activeDayDetails}
          isSyncPending={isSyncPending}
          isSyncFailed={isSyncFailed}
          syncError={dataError}
          onRetrySync={retrySync}
          onReplaceExercise={(exIndex, newEx) =>
            handleReplaceExercise(activeWeekIndex, activeDayIndex, exIndex, newEx)
          }
        />
      )}

      <PausedWorkoutModal
        conflict={pausedConflict}
        onResume={handleResumeConflict}
        onDiscardAndStart={handleDiscardConflict}
        onClose={() => setPausedConflict(null)}
      />
    </div>
  );
}
