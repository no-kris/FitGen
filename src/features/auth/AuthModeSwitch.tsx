import type { ReactElement } from "react";
import Button from "../../components/ui/Button";

export type AuthMode = "login" | "signup" | "reset";

export interface AuthModeSwitchProps {
  mode: AuthMode;
  onModeChange: (nextMode: AuthMode) => void;
  disabled?: boolean;
}

export default function AuthModeSwitch({
  mode,
  onModeChange,
  disabled = false,
}: AuthModeSwitchProps): ReactElement | null {
  if (mode === "login") {
    return (
      <>
        <Button
          type="button"
          onClick={() => onModeChange("signup")}
          text="CREATE ACCOUNT"
          className="auth-mode-link"
          disabled={disabled}
        />
        <Button
          type="button"
          onClick={() => onModeChange("reset")}
          text="FORGOT PASS?"
          className="auth-mode-link"
          disabled={disabled}
        />
      </>
    );
  }

  if (mode === "signup") {
    return (
      <Button
        type="button"
        onClick={() => onModeChange("login")}
        text="ALREADY HAVE AN ACCOUNT?"
        className="auth-mode-link"
        disabled={disabled}
      />
    );
  }

  if (mode === "reset") {
    return (
      <Button
        type="button"
        onClick={() => onModeChange("login")}
        text="BACK TO LOGIN"
        className="auth-mode-link"
        disabled={disabled}
      />
    );
  }

  return null;
}
