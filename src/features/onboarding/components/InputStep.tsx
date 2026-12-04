import type { ReactElement } from "react";
import TextInput from "../../../components/ui/TextInput";
import Button from "../../../components/ui/Button";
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
    <>
      <TextInput
        id={label}
        label={label}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        className="mb-4 w-full input"
      />
      <Button
        type="button"
        onClick={() => {
          handleChange({ target: { value: "None" } });
        }}
        className="text-xl font-bold w-full p-4 text-primary"
        text={`No ${label}`}
      />
    </>
  );
}
