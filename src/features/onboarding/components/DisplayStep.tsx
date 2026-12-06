import type { ReactElement } from "react";
import { Check } from "lucide-react";
import Button from "../../../components/ui/Button";
import type { ProfileFormData } from "../../../types";

export type DisplayStepField = "goal" | "level" | "selectedDays" | "equipment";

export interface DisplayStepProps {
  handleClick: (option: string) => void;
  formData: ProfileFormData;
  list: readonly string[];
  item: DisplayStepField;
}

function isOptionSelected(
  fieldValue: string | readonly string[] | undefined,
  option: string
): boolean {
  return Array.isArray(fieldValue)
    ? fieldValue.includes(option)
    : fieldValue === option;
}

export default function DisplayStep({
  handleClick,
  formData,
  list,
  item,
}: DisplayStepProps): ReactElement {
  const fieldValue = formData[item];

  return (
    <div className="option-list">
      {list.map((option) => {
        const selected = isOptionSelected(fieldValue, option);
        return (
          <Button
            key={option}
            type="button"
            onClick={() => handleClick(option)}
            aria-pressed={selected}
            className={selected ? "btn-toggle btn-selected" : "btn-toggle"}
            text={
              <>
                <span>{option.toUpperCase()}</span>
                <span className="btn-toggle-indicator" aria-hidden="true">
                  {selected && <Check size={14} />}
                </span>
              </>
            }
          />
        );
      })}
    </div>
  );
}
