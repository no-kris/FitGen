import type { MouseEventHandler, ReactElement } from "react";
import Button, { type ButtonIconComponent } from "./Button";

export interface NavIconProps {
  icon: ButtonIconComponent;
  onClick: MouseEventHandler<HTMLButtonElement>;
  label: string;
  active?: boolean;
}

export default function NavIcon({
  icon: Icon,
  onClick,
  label,
  active,
}: NavIconProps): ReactElement {
  return (
    <Button
      type="button"
      onClick={onClick}
      className={`btn-nav flex flex-col items-center gap-2 ${
        active ? "active" : ""
      }`}
      text={label}
      Icon={Icon}
      aria-current={active ? "page" : undefined}
    />
  );
}
