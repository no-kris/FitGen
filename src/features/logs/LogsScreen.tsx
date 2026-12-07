import { useState, type ReactElement } from "react";
import { ChevronDown, ClipboardList } from "lucide-react";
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
    <div className="logs-screen">
      <header className="screen-header">
        <h1 className="screen-title">Data Logs</h1>
      </header>

      {workouts.length === 0 ? (
        <section
          className="card logs-empty-card"
          aria-label="Empty workout history"
        >
          <div className="logs-empty-emblem">
            <ClipboardList
              size={24}
              className="text-muted"
              aria-hidden="true"
            />
          </div>
          <p className="logs-empty-title">No entries recorded</p>
          <p className="logs-empty-subtitle">
            Completed workouts will appear here once you finish a session.
          </p>
        </section>
      ) : (
        <div className="logs-list">
          {(workouts as LogsScreenEntry[])
            .slice()
            .reverse()
            .map((entry, index) => {
              const entryKey = entry?.id ?? index;
              const dayName = entry?.dayName ?? entry?.workout?.dayName;
              const focus = entry?.focus ?? entry?.workout?.focus;
              const completedAt = entry?.completedAt ?? entry?.workout?.date;
              const durationMinutes = Math.floor((entry?.duration || 0) / 60);
              const exerciseCount = entry?.logs?.length || 0;
              const exerciseLabel = `${exerciseCount} ${
                exerciseCount === 1 ? "exercise" : "exercises"
              }`;
              const formattedDate = completedAt
                ? new Date(completedAt).toLocaleDateString()
                : "";
              const detailsId = `log-details-${String(entryKey)}`;
              const isExpanded = expandedKey === entryKey;

              return (
                <article key={entryKey} className="card logs-card">
                  <div className="logs-card-header">
                    <div className="logs-card-heading">
                      {dayName && <h2 className="logs-day-name">{dayName}</h2>}
                      {focus && <p className="logs-day-focus">{focus}</p>}
                    </div>
                    <div className="logs-meta-row">
                      <span className="badge badge-muted">
                        {durationMinutes} min
                      </span>
                      <span className="badge badge-muted">{exerciseLabel}</span>
                      {formattedDate && (
                        <span className="badge badge-muted">
                          {formattedDate}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedKey(isExpanded ? null : entryKey)}
                    aria-expanded={isExpanded}
                    aria-controls={detailsId}
                    className="logs-toggle-btn"
                  >
                    <span>{isExpanded ? "Hide details" : "View details"}</span>
                    <ChevronDown
                      size={16}
                      aria-hidden="true"
                      className={
                        isExpanded
                          ? "logs-toggle-chevron logs-toggle-chevron-expanded"
                          : "logs-toggle-chevron"
                      }
                    />
                  </button>

                  {isExpanded && (
                    <div id={detailsId} className="logs-details">
                      {entry?.logs && entry.logs.length > 0 ? (
                        entry.logs.map((log, logIndex) => {
                          const completedSets = Array.isArray(log.sets)
                            ? log.sets.filter((s) => s.completed)
                            : [];

                          return (
                            <div key={logIndex} className="logs-exercise">
                              <h3 className="logs-exercise-name">
                                {log.name || log.exercise}
                              </h3>
                              {Array.isArray(log.sets) ? (
                                completedSets.length > 0 ? (
                                  <ul className="logs-set-list">
                                    {completedSets.map((s, i) => (
                                      <li key={i} className="logs-set-row">
                                        SET {i + 1} · {s.weight || 0} lbs ×{" "}
                                        {s.reps || 0}
                                      </li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="logs-empty-sets">
                                    No completed sets
                                  </p>
                                )
                              ) : (
                                <p className="logs-set-row">
                                  {log.sets} sets · {log.reps} reps ·{" "}
                                  {log.weight} lbs
                                </p>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <p className="logs-empty-sets">No exercises recorded</p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
        </div>
      )}
    </div>
  );
}
