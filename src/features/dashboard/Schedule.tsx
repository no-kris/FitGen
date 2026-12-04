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
          <div key={index} className={`card ${done ? "opacity-50" : ""}`}>
            <div className="flex justify-between items-start mb-4">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-bold letter-spacing-2">
                    {day.dayName}
                  </h3>
                  {done && (
                    <span className="text-success text-lg font-bold uppercase">
                      [DONE]
                    </span>
                  )}
                </div>
                <span className="text-lg text-muted uppercase">
                  {day.focus}
                </span>
              </div>
              <div className="flex gap-4">
                {!done && (
                  <>
                    <Button
                      type="button"
                      onClick={() => setDetails(index)}
                      Icon={Settings}
                      iconSize={20}
                      className="px-2 py-1 btn-muted"
                      text=""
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
                      iconSize={20}
                      className="px-2 py-1 btn-primary"
                      text=""
                      aria-label={`Start ${day.dayName} workout`}
                    />
                  </>
                )}
                {done && (
                  <CheckCircle2
                    className="text-success"
                    size={24}
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>
            <div>
              {day.exercises.map((exercise, exerciseIndex) => (
                <div
                  key={exerciseIndex}
                  className="flex items-start justify-between gap-2 mb-2"
                >
                  <div className="flex gap-2 text-lg flex-1">
                    <span className="text-primary text-lg">
                      E{exerciseIndex + 1}
                    </span>
                    <span>{exercise.name}</span>
                  </div>
                  <span className="text-base letter-spacing-2 text-muted text-right flex-1">
                    {exercise.sets}x{exercise.reps}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}
