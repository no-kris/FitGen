import type { ReactElement } from "react";
import TextArea from "../../../components/ui/TextArea";
import Button from "../../../components/ui/Button";
import { MAX_TEXT_INPUT_LENGTH } from "../../../shared/inputLimits";
import type { InputValueChangeEvent } from "./Slider";

export interface InputStepProps {
  value: string;
  handleChange: (event: InputValueChangeEvent) => void;
  label: string;
  placeholder: string;
}

export default function InputStep({
  value,
  handleChange,
  label,
  placeholder,
}: InputStepProps): ReactElement {
  return (
    <div className="input-step">
      <TextArea
        label={label}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        rows={4}
        maxLength={MAX_TEXT_INPUT_LENGTH}
        showCounter
      />
      <Button
        type="button"
        onClick={() => {
          handleChange({ target: { value: "None" } });
        }}
        className="btn-secondary input-step-skip"
        text={`No ${label}`}
      />
    </div>
  );
}
