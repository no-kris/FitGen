import {
  useId,
  type ReactElement,
  type TextareaHTMLAttributes,
} from "react";
import { MAX_TEXT_INPUT_LENGTH } from "../../shared/inputLimits";

export interface TextAreaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  showCounter?: boolean;
}

/**
 * Multi-line text input primitive with optional label association,
 * default character cap, and accessible character counter.
 */
export default function TextArea({
  label,
  showCounter = false,
  id,
  value,
  onChange,
  rows = 4,
  maxLength = MAX_TEXT_INPUT_LENGTH,
  className,
  "aria-describedby": ariaDescribedBy,
  ...rest
}: TextAreaProps): ReactElement {
  const generatedId = useId();
  const resolvedId = id ?? generatedId;

  const currentLength =
    typeof value === "string"
      ? value.length
      : typeof value === "number"
        ? String(value).length
        : Array.isArray(value)
          ? value.join(",").length
          : 0;

  const hasFiniteLimit =
    typeof maxLength === "number" &&
    Number.isFinite(maxLength) &&
    maxLength > 0;
  const shouldShowCounter = Boolean(showCounter && hasFiniteLimit);
  const isNearLimit = hasFiniteLimit && currentLength >= maxLength * 0.9;

  const counterId = shouldShowCounter ? `${resolvedId}-counter` : undefined;
  const describedBy =
    [ariaDescribedBy, counterId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="textarea-field">
      {label && (
        <label htmlFor={resolvedId} className="field-label">
          {label}
        </label>
      )}
      <textarea
        id={resolvedId}
        value={value}
        onChange={onChange}
        rows={rows}
        maxLength={maxLength}
        aria-describedby={describedBy}
        className={className ? `input textarea ${className}` : "input textarea"}
        {...rest}
      />
      {shouldShowCounter && (
        <span
          id={counterId}
          className="char-counter"
          data-near-limit={isNearLimit ? "true" : undefined}
        >
          {currentLength} / {maxLength}
        </span>
      )}
    </div>
  );
}
