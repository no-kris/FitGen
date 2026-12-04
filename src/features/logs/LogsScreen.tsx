import { useState, type ReactElement } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import Button from "../../components/ui/Button";
import { useDataContext } from "../../context/DataContext";
import type { SetLog, WorkoutLogEntry } from "../../types";

interface LegacyWorkoutMeta {
  weekNumber?: number;
  dayName?: string;
  focus?: string;
  date?: string;
}

interface WorkoutExerciseLogItem {
  name?: string;
  exercise?: string;
  sets: SetLog[] | number | string;
  reps?: string | number;
  weight?: string | number;
}

type LogsScreenEntry = Partial<Omit<WorkoutLogEntry, "logs">> & {
  workout?: LegacyWorkoutMeta;
  logs?: WorkoutExerciseLogItem[];
};

export default function LogsScreen(): ReactElement {
  const { workouts = [] } = useDataContext();
  const [expandedKey, setExpandedKey] = useState<string | number | null>(null);

  return (
    <>
      <h2 className="text-2xl font-bold mb-2 uppercase pb-2 text-center">
        DATA LOGS
      </h2>
      {workouts.length === 0 ? (
        <div className="text-center mt-6 text-muted text-base uppercase py-10">
          NO ENTRIES RECORDED
        </div>
      ) : (
        (workouts as LogsScreenEntry[])
          .slice()
          .reverse()
          .map((entry, index) => {
            const entryKey = entry?.id ?? index;
            const dayName = entry?.dayName ?? entry?.workout?.dayName;
            const focus = entry?.focus ?? entry?.workout?.focus;
            const completedAt = entry?.completedAt ?? entry?.workout?.date;
            const isExpanded = expandedKey === entryKey;

            return (
              <div key={entryKey} className="card p-6 mb-4">
                <div className="flex flex-col gap-3 mb-2 border-b">
                  <div className="flex gap-2">
                    <span className="text-lg font-bold text-primary uppercase">
                      {dayName}
                    </span>
                    <span>::</span>
                    <span className="text-lg font-bold text-primary uppercase">
                      {focus}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <div className="text-base uppercase">
                      {Math.floor((entry?.duration || 0) / 60)} MINUTES /{" "}
                      {entry?.logs?.length || 0} EXERCISES
                    </div>
                    <span className="text-base text-muted uppercase">
                      {completedAt
                        ? new Date(completedAt).toLocaleDateString()
                        : ""}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-2">
                  {isExpanded ? (
                    <Button
                      type="button"
                      text={undefined}
                      onClick={() => setExpandedKey(null)}
                      Icon={ArrowUp}
                      iconSize={16}
                      aria-label="Hide details"
                      aria-expanded={true}
                    />
                  ) : (
                    <Button
                      type="button"
                      onClick={() => setExpandedKey(entryKey)}
                      Icon={ArrowDown}
                      iconSize={16}
                      text="View Details"
                      aria-expanded={false}
                      className="flex flex-col items-center gap-2"
                    />
                  )}
                  {isExpanded &&
                    entry?.logs?.map((log, logIndex) => {
                      const completedSets = Array.isArray(log.sets)
                        ? log.sets.filter((s) => s.completed)
                        : [];

                      return (
                        <div key={logIndex} className="flex flex-col gap-1 mb-2">
                          <div className="text-lg font-bold text-primary uppercase">
                            {log.name || log.exercise}
                          </div>
                          <div className="text-base text-muted uppercase">
                            {Array.isArray(log.sets) ? (
                              <div className="flex flex-col">
                                {completedSets.map((s, i) => (
                                  <span key={i}>
                                    SET {i + 1}: {s.weight || 0}LBS x{" "}
                                    {s.reps || 0} REPS
                                  </span>
                                ))}
                                {completedSets.length === 0 && (
                                  <span>NO COMPLETED SETS</span>
                                )}
                              </div>
                            ) : (
                              <span>
                                {log.sets} SETS / {log.reps} REPS / {log.weight}{" "}
                                LBS
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            );
          })
      )}
    </>
  );
}
