import type { ReactElement } from "react";
import { Check, PlusCircle, Trash } from "lucide-react";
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
        <div
          key={exerciseIndex}
          className="card flex flex-col justify-center items-center mb-4"
        >
          <div className="flex items-center mb-2">
            <div className="flex flex-col gap-1">
              <h4 className="font-bold text-lg uppercase letter-spacing-2">
                {exercise.name}
              </h4>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-base text-primary">
                  {exercise.sets} x {exercise.reps}
                </span>
                <span className="text-base text-muted">
                  / {exercise.rest} REST
                </span>
              </div>
              {exercise.notes && (
                <div className="mt-1 line-height-1">
                  <span className="text-primary">NOTES: </span>
                  {exercise.notes}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col mt-2">
            {logs[exerciseIndex]?.sets.map((set, setIndex) => (
              <div
                key={setIndex}
                className={`grid-cols-workout p-2 mb-2 ${
                  set.completed ? "bg-success opacity-50" : ""
                }`}
              >
                <div className="flex justify-center">
                  <span
                    className={`text-xl font-bold ${
                      set.completed ? "text-dark" : ""
                    }`}
                  >
                    {setIndex + 1}
                  </span>
                </div>
                <TextInput
                  id={`exercise-${exerciseIndex}-set-${setIndex}-weight`}
                  label={undefined}
                  type="text"
                  inputMode="decimal"
                  placeholder="WEIGHT"
                  aria-label={`Set ${setIndex + 1} weight for ${exercise.name}`}
                  value={set.weight}
                  className="input text-center placeholder-text m-0 w-full"
                  onChange={(e) =>
                    onUpdateSet(exerciseIndex, setIndex, "weight", e.target.value)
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
                  className="input text-center placeholder-text m-0 w-full"
                  onChange={(e) =>
                    onUpdateSet(exerciseIndex, setIndex, "reps", e.target.value)
                  }
                />
                <div className="flex justify-center gap-3">
                  <Button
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
                    className={`p-3 ${
                      set.completed
                        ? "bg-success opacity-80 text-dark"
                        : "bg-muted"
                    }`}
                  />
                  {!set.completed && (
                    <Button
                      text=""
                      onClick={() => onRemoveSet(exerciseIndex, setIndex)}
                      Icon={Trash}
                      iconSize={16}
                      aria-label={`Remove set ${setIndex + 1} for ${exercise.name}`}
                      className="p-3 bg-danger"
                    />
                  )}
                </div>
              </div>
            ))}
            <Button
              text="ADD SET"
              onClick={() => onAddSet(exerciseIndex)}
              Icon={PlusCircle}
              iconSize={16}
              className="flex justify-center items-center button btn-muted w-full font-bold text-lg p-2 mt-2 letter-spacing-2 gap-3"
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
        </div>
      ))}
    </>
  );
}
