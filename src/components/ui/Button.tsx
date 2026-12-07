import type {
  ButtonHTMLAttributes,
  ComponentType,
  ReactElement,
  ReactNode,
} from "react";

export type ButtonIconComponent = ComponentType<{ size?: number }>;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  text?: ReactNode;
  Icon?: ButtonIconComponent | null;
  iconSize?: number;
}

export default function Button({
  text,
  onClick,
  Icon = null,
  iconSize = 20,
  className = "button",
  disabled = false,
  ...rest
}: ButtonProps): ReactElement {
  return (
    <button
      onClick={onClick}
      className={className}
      disabled={disabled}
      {...rest}
    >
      {Icon && <Icon size={iconSize} />}
      {text}
    </button>
  );
}
