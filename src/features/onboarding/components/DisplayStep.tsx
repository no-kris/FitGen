import type { ReactElement } from "react";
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
    <div className="flex flex-col items-center justify-center gap-4">
      {list.map((option) => {
        const selected = isOptionSelected(fieldValue, option);
        return (
          <div key={option} className="flex items-center w-full">
            <Button
              type="button"
              onClick={() => handleClick(option)}
              aria-pressed={selected}
              className={`button btn-toggle p-4 ${
                selected ? "btn-selected" : ""
              }`}
              text={option.toUpperCase()}
            />
          </div>
        );
      })}
    </div>
  );
}
