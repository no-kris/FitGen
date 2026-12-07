import type { ReactElement } from "react";
import { Check, Plus, Trash } from "lucide-react";
import { Haptics } from "@capacitor/haptics";
import TextInput from "../../components/ui/TextInput";
import Button from "../../components/ui/Button";
import type { ActiveWorkoutSession, ExerciseLog } from "../../types";
import type {
  ActiveRestState,
  SetLogEditableField,
} from "./workoutSessionReducer";
import RestTimer from "./RestTimer";

export interface WorkoutCardProps {
  workout: Pick<ActiveWorkoutSession, "exercises">;
  logs: ExerciseLog[];
  activeRest: ActiveRestState | null;
  onUpdateSet: (
    exerciseIndex: number,
    setIndex: number,
    field: SetLogEditableField,
    value: string
  ) => void;
  onToggleSet: (exerciseIndex: number, setIndex: number) => void;
  onAddSet: (exerciseIndex: number) => void;
  onRemoveSet: (exerciseIndex: number, setIndex: number) => void;
  onStartRest: (exerciseIndex: number) => void;
  onDismissRest: () => void;
}

function triggerHaptic(): void {
  try {
    void Promise.resolve(Haptics.vibrate({ duration: 1000 })).catch(() => {
      // Ignore errors if haptics not available
    });
  } catch {
    // Ignore errors if haptics not available
  }
}

export default function WorkoutCard({
  workout,
  logs,
  activeRest,
  onUpdateSet,
  onToggleSet,
  onAddSet,
  onRemoveSet,
  onStartRest,
  onDismissRest,
}: WorkoutCardProps): ReactElement {
  return (
    <>
      {workout.exercises.map((exercise, exerciseIndex) => (
        <article key={exerciseIndex} className="card workout-card">
          <div className="workout-card-header">
            <div className="workout-card-title-row">
              <span className="workout-exercise-index">
                E{exerciseIndex + 1}
              </span>
              <h2 className="workout-exercise-name">{exercise.name}</h2>
            </div>
            <div className="workout-card-meta">
              <span className="badge badge-amber">
                {exercise.sets} × {exercise.reps}
              </span>
              <span className="badge badge-muted">{exercise.rest} REST</span>
            </div>
            {exercise.notes && (
              <p className="workout-exercise-notes">
                <span className="workout-exercise-notes-label">Notes:</span>{" "}
                {exercise.notes}
              </p>
            )}
          </div>

          <div className="workout-sets">
            <div
              className="grid-cols-workout workout-sets-header"
              aria-hidden="true"
            >
              <span className="workout-col-header">SET</span>
              <span className="workout-col-header">LBS</span>
              <span className="workout-col-header">REPS</span>
              <span className="set-row-actions" />
            </div>

            {logs[exerciseIndex]?.sets.map((set, setIndex) => (
              <div
                key={setIndex}
                className={`grid-cols-workout set-row ${
                  set.completed ? "set-row-completed" : ""
                }`}
              >
                <span className="set-number">{setIndex + 1}</span>
                <TextInput
                  id={`exercise-${exerciseIndex}-set-${setIndex}-weight`}
                  label={undefined}
                  type="text"
                  inputMode="decimal"
                  placeholder="WEIGHT"
                  aria-label={`Set ${setIndex + 1} weight for ${exercise.name}`}
                  value={set.weight}
                  className="input set-input"
                  onChange={(e) =>
                    onUpdateSet(
                      exerciseIndex,
                      setIndex,
                      "weight",
                      e.target.value
                    )
                  }
                />
                <TextInput
                  id={`exercise-${exerciseIndex}-set-${setIndex}-reps`}
                  label={undefined}
                  type="text"
                  inputMode="numeric"
                  placeholder="REPS"
                  aria-label={`Set ${setIndex + 1} reps for ${exercise.name}`}
                  value={set.reps}
                  className="input set-input"
                  onChange={(e) =>
                    onUpdateSet(exerciseIndex, setIndex, "reps", e.target.value)
                  }
                />
                <div className="set-row-actions">
                  <Button
                    type="button"
                    text=""
                    onClick={() => {
                      onToggleSet(exerciseIndex, setIndex);
                      if (!set.completed) {
                        onStartRest(exerciseIndex);
                      }
                    }}
                    Icon={Check}
                    iconSize={16}
                    aria-label={
                      set.completed
                        ? `Mark set ${setIndex + 1} incomplete for ${exercise.name}`
                        : `Complete set ${setIndex + 1} for ${exercise.name}`
                    }
                    aria-pressed={set.completed}
                    className={
                      set.completed
                        ? "btn-icon btn-icon-compact set-check-btn set-check-btn-completed"
                        : "btn-icon btn-icon-compact set-check-btn"
                    }
                  />
                  {!set.completed && (
                    <Button
                      type="button"
                      text=""
                      onClick={() => onRemoveSet(exerciseIndex, setIndex)}
                      Icon={Trash}
                      iconSize={16}
                      aria-label={`Remove set ${setIndex + 1} for ${exercise.name}`}
                      className="btn-icon btn-icon-compact btn-danger-subtle"
                    />
                  )}
                </div>
              </div>
            ))}

            <Button
              type="button"
              text="Add Set"
              onClick={() => onAddSet(exerciseIndex)}
              Icon={Plus}
              iconSize={16}
              className="btn-secondary workout-add-set-btn"
            />
          </div>

          {activeRest?.exerciseIndex === exerciseIndex && (
            <RestTimer
              restTime={activeRest.durationSeconds}
              onRestComplete={() => {
                triggerHaptic();
                onDismissRest();
              }}
            />
          )}
        </article>
      ))}
    </>
  );
}
