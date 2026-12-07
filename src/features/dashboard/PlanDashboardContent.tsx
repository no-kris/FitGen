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

  const scheduleDays = Array.isArray(currentWeek.schedule)
    ? currentWeek.schedule
    : [];
  const totalDays = scheduleDays.length;
  const completedDaysCount = scheduleDays.filter(checkDayCompleted).length;
  const progressMax = totalDays > 0 ? totalDays : 1;

  const isLastAvailableWeek = activeWeekIndex === weeksLength - 1;
  const isProgramCompleted = currentWeek.weekNumber >= plan.totalWeeks;
  const allWorkoutsCompleted = scheduleDays.every(checkDayCompleted);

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
    <div className="view-container dashboard-screen">
      <section className="card plan-hero" aria-label="Program overview">
        <div className="plan-hero-header">
          <h1 className="plan-hero-title">{plan.programName}</h1>
          <span className="badge badge-amber">
            WK {currentWeek.weekNumber} / {plan.totalWeeks}
          </span>
        </div>
        {plan.description && (
          <p className="plan-hero-description">{plan.description}</p>
        )}
        <div className="plan-hero-progress">
          <div className="plan-hero-progress-row">
            <span className="plan-hero-progress-label">
              {completedDaysCount} OF {totalDays} DONE
            </span>
          </div>
          <progress
            value={completedDaysCount}
            max={progressMax}
            aria-label={`Week ${currentWeek.weekNumber} progress: ${completedDaysCount} of ${totalDays} workouts completed`}
            className="progress-bar"
          />
        </div>
      </section>

      <SyncStatusBanner
        isSyncPending={isSyncPending}
        isSyncFailed={isSyncFailed}
        error={dataError}
        onRetrySync={retrySync}
      />

      <WeekSelector
        weeks={plan.weeks}
        activeWeekIndex={activeWeekIndex}
        onSelectWeek={handleSelectWeek}
      />

      {currentWeek.coachNotes && (
        <section className="card coach-logs-card">
          <div className="coach-logs-header">
            <Notebook className="text-primary shrink-0" size={20} aria-hidden="true" />
            <h2 className="coach-logs-title">Coach Logs</h2>
          </div>
          <p className="coach-logs-body">{currentWeek.coachNotes}</p>
        </section>
      )}

      <div className="schedule-list">
        <Schedule
          currentWeek={currentWeek}
          setDetails={handleSelectDay}
          onCompleted={checkDayCompleted}
          onStartWorkout={handleStartDayWorkout}
        />
      </div>

      {isProgramCompleted ? (
        <div className="card dashboard-complete-card">
          <CheckCircle2 size={36} className="text-success" aria-hidden="true" />
          <h3 className="dashboard-complete-title">PROGRAM COMPLETE</h3>
          <p className="dashboard-complete-subtitle">
            SYSTEM STANDBY. RESET TO BEGIN NEW CYCLE.
          </p>
        </div>
      ) : (
        isLastAvailableWeek && (
          <>
            {checkinError && (
              <div role="alert" className="alert-error">
                {checkinError}
              </div>
            )}
            <Button
              type="button"
              text={`Check-in & Generate Week ${currentWeek.weekNumber + 1}`}
              Icon={PlusCircle}
              iconSize={18}
              onClick={() => setShowCheckin(true)}
              className="btn-primary dashboard-checkin-cta"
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
