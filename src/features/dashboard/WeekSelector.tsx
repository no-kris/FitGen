import type { ReactElement } from "react";
import Button from "../../components/ui/Button";
import type { PlanWeek } from "../../types";

export interface WeekSelectorProps {
  weeks: readonly PlanWeek[];
  activeWeekIndex: number;
  onSelectWeek: (weekIndex: number) => void;
}

export default function WeekSelector({
  weeks,
  activeWeekIndex,
  onSelectWeek,
}: WeekSelectorProps): ReactElement {
  return (
    <div className="flex gap-4 mt-4 overflow-x-auto">
      {weeks.map((week, index) => {
        const isActive = activeWeekIndex === index;
        return (
          <div
            key={`${week.weekNumber}-${index}`}
            className={`p-2 shrink-0 ${isActive ? "bg-primary" : "bg-muted"}`}
          >
            <Button
              type="button"
              onClick={() => onSelectWeek(index)}
              aria-pressed={isActive}
              className={`letter-spacing-2 font-semibold ${
                isActive ? "text-dark" : "text-primary"
              }`}
              text={`Week ${week.weekNumber}`}
            />
          </div>
        );
      })}
    </div>
  );
}
