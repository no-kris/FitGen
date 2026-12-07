import type { ReactElement } from "react";

export interface InputValueChangeEvent {
  target: {
    value: string;
  };
}

export interface SliderProps {
  min: number;
  max: number;
  step: number;
  value: number;
  handleChange: (event: InputValueChangeEvent) => void;
  id?: string;
  ariaLabel?: string;
}

export default function Slider({
  min,
  max,
  step,
  value,
  handleChange,
  id,
  ariaLabel,
}: SliderProps): ReactElement {
  return (
    <input
      type="range"
      id={id}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={handleChange}
      aria-label={ariaLabel}
      className="slider"
    />
  );
}
