import type { InputHTMLAttributes, ReactElement } from "react";

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export default function TextInput({
  label,
  value,
  onChange,
  type = "text",
  id,
  className,
  placeholder,
  ...rest
}: TextInputProps): ReactElement {
  return (
    <>
      {label && (
        <label htmlFor={id} className="field-label">
          {label}
        </label>
      )}
      <input
        type={type}
        id={id}
        value={value}
        onChange={onChange}
        className={className}
        placeholder={placeholder}
        {...rest}
      />
    </>
  );
}
