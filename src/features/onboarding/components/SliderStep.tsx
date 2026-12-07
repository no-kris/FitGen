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
    <div className="slider-step">
      <div className="slider-step-header">
        <label htmlFor={sliderId} className="field-label">
          {label}
        </label>
        <span className="slider-value">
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
      <div className="slider-bounds" aria-hidden="true">
        <span>{options.min}</span>
        <span>{options.max}</span>
      </div>
    </div>
  );
}
