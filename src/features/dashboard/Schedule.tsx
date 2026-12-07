import type { ReactElement } from "react";
import { CheckCircle2, Play, Settings } from "lucide-react";
import Button from "../../components/ui/Button";
import type { ActiveWorkoutSession, PlanDay, PlanWeek } from "../../types";

export interface ScheduleProps {
  currentWeek: PlanWeek;
  setDetails: (dayIndex: number) => void;
  onCompleted: (day: PlanDay) => boolean;
  onStartWorkout: (day: ActiveWorkoutSession) => void;
}

export default function Schedule({
  currentWeek,
  setDetails,
  onCompleted,
  onStartWorkout,
}: ScheduleProps): ReactElement {
  return (
    <>
      {currentWeek.schedule.map((day, index) => {
        const done = onCompleted(day);
        return (
          <article
            key={`${day.dayName}-${index}`}
            className={
              done ? "card schedule-card schedule-card-done" : "card schedule-card"
            }
          >
            <div className="schedule-card-header">
              <div className="schedule-card-heading">
                <div className="schedule-card-title-row">
                  <h3 className="schedule-day-name">{day.dayName}</h3>
                  {done && (
                    <span className="badge badge-success">Done</span>
                  )}
                </div>
                <span className="schedule-day-focus">{day.focus}</span>
              </div>
              <div className="schedule-card-actions">
                {!done ? (
                  <>
                    <Button
                      type="button"
                      onClick={() => setDetails(index)}
                      Icon={Settings}
                      iconSize={18}
                      className="btn-icon"
                      aria-label={`View ${day.dayName} workout details`}
                    />
                    <Button
                      type="button"
                      onClick={() =>
                        onStartWorkout({
                          ...day,
                          weekNumber: currentWeek.weekNumber,
                        })
                      }
                      Icon={Play}
                      iconSize={18}
                      className="btn-icon btn-primary"
                      aria-label={`Start ${day.dayName} workout`}
                    />
                  </>
                ) : (
                  <CheckCircle2
                    className="schedule-done-icon"
                    size={22}
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>
            <ul className="schedule-exercise-list">
              {day.exercises.map((exercise, exerciseIndex) => (
                <li key={exerciseIndex} className="schedule-exercise-row">
                  <span className="schedule-exercise-index">
                    E{exerciseIndex + 1}
                  </span>
                  <span className="schedule-exercise-name">
                    {exercise.name}
                  </span>
                  <span className="schedule-exercise-prescription">
                    {exercise.sets}×{exercise.reps}
                  </span>
                </li>
              ))}
            </ul>
          </article>
        );
      })}
    </>
  );
}
