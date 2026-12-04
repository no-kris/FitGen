import { useId, type ReactElement } from "react";
import Slider, { type InputValueChangeEvent } from "./Slider";

export interface SliderStepOptions {
  min: number;
  max: number;
  step: number;
  unit: string;
}

export interface SliderStepProps {
  value: number;
  handleChange: (event: InputValueChangeEvent) => void;
  label: string;
  options: SliderStepOptions;
}

export default function SliderStep({
  value,
  handleChange,
  label,
  options,
}: SliderStepProps): ReactElement {
  const sliderId = useId();

  return (
    <>
      <div className="flex justify-between">
        <label htmlFor={sliderId} className="text-lg font-bold text-muted">
          {label}
        </label>
        <span className="text-lg font-bold text-primary">
          {value} {options.unit}
        </span>
      </div>
      <Slider
        id={sliderId}
        min={options.min}
        max={options.max}
        step={options.step}
        value={value}
        handleChange={handleChange}
      />
    </>
  );
}
