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
    <div className="week-selector" role="group" aria-label="Program weeks">
      {weeks.map((week, index) => {
        const isActive = activeWeekIndex === index;
        return (
          <Button
            key={`${week.weekNumber}-${index}`}
            type="button"
            onClick={() => onSelectWeek(index)}
            aria-pressed={isActive}
            className={isActive ? "week-tab week-tab-active" : "week-tab"}
            text={`Week ${week.weekNumber}`}
          />
        );
      })}
    </div>
  );
}
