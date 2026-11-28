import Button from "../../components/ui/Button";

export default function AuthModeSwitch({ mode, onModeChange }) {
  if (mode === "login") {
    return (
      <>
        <Button
          type="button"
          onClick={() => onModeChange("signup")}
          text="CREATE ACCOUNT"
          className="text-primary"
        />
        <Button
          type="button"
          onClick={() => onModeChange("reset")}
          text="FORGOT PASS?"
          className="text-primary"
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
        className="text-primary"
      />
    );
  }

  if (mode === "reset") {
    return (
      <Button
        type="button"
        onClick={() => onModeChange("login")}
        text="BACK TO LOGIN"
        className="text-primary"
      />
    );
  }

  return null;
}
