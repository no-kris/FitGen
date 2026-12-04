import { useRef, useState, type ChangeEvent, type ReactElement } from "react";
import { Eye, EyeOff } from "lucide-react";
import Button from "../../components/ui/Button";
import TextInput from "../../components/ui/TextInput";
import AuthModeSwitch, { type AuthMode } from "./AuthModeSwitch";
import { useAuth } from "../../hooks/useAuth";
import { useToastContext } from "../../context/ToastContext";
import getErrorMessage from "../../utils/getErrorMessage";

export interface AuthModalProps {
  onClose: () => void;
}

const PENDING_LABELS: Record<AuthMode, string> = {
  login: "AUTHENTICATING...",
  signup: "REGISTERING...",
  reset: "SENDING RESET LINK...",
};

const SUBMIT_LABELS: Record<AuthMode, string> = {
  login: "AUTHENTICATE",
  signup: "REGISTER IDENTITY",
  reset: "SEND RESET LINK",
};

export default function AuthModal({ onClose }: AuthModalProps): ReactElement {
  const { showToast } = useToastContext();
  const { handleSignUp, handleLogin, handleResetPassword } = useAuth({
    setShowAuth: onClose,
    showToast,
  });
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isSubmittingRef = useRef<boolean>(false);

  const handleModeChange = (nextMode: AuthMode): void => {
    if (isSubmittingRef.current) {
      return;
    }
    setMode(nextMode);
    setErrorMessage(null);
  };

  const handleSubmit = async (): Promise<void> => {
    if (isSubmittingRef.current) {
      return;
    }

    if (mode === "reset") {
      if (!email) {
        setErrorMessage("EMAIL REQUIRED");
        return;
      }
      isSubmittingRef.current = true;
      setIsSubmitting(true);
      setErrorMessage(null);
      try {
        await handleResetPassword(email);
        onClose();
      } catch (err: unknown) {
        setErrorMessage(
          getErrorMessage(err, "Failed to reset password. Please try again.")
        );
      } finally {
        isSubmittingRef.current = false;
        setIsSubmitting(false);
      }
      return;
    }

    if (!email || !password) {
      setErrorMessage("CREDENTIALS REQUIRED");
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      if (mode === "login") {
        await handleLogin({ email, password });
      } else {
        await handleSignUp({ email, password });
      }
    } catch (err: unknown) {
      const fallback =
        mode === "login"
          ? "Failed to login. Try again or create an account."
          : "Failed to Sign up. Try again.";
      setErrorMessage(getErrorMessage(err, fallback));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {isSubmitting && (
        <div
          role="status"
          aria-live="polite"
          className="card p-3 text-muted text-lg font-bold text-center"
        >
          {PENDING_LABELS[mode]}
        </div>
      )}
      {!isSubmitting && errorMessage && (
        <div role="alert" className="alert-error text-lg font-bold text-center">
          {errorMessage}
        </div>
      )}
      <div className="flex flex-col">
        <TextInput
          label="EMAIL"
          type="email"
          id="email"
          value={email}
          onChange={(e: ChangeEvent<HTMLInputElement>) =>
            setEmail(e.target.value)
          }
          disabled={isSubmitting}
          className="input input-bordered w-full text-primary"
          placeholder="USER@MAIL.COM"
        />
        {mode !== "reset" && (
          <div className="relative">
            <TextInput
              label="PASSWORD"
              type={showPassword ? "text" : "password"}
              id="password"
              value={password}
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                setPassword(e.target.value)
              }
              disabled={isSubmitting}
              className="input input-bordered w-full text-primary"
              placeholder="********"
            />
            <Button
              type="button"
              text=""
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={isSubmitting}
              className="btn-show-password"
              Icon={showPassword ? EyeOff : Eye}
              aria-label={showPassword ? "Hide password" : "Show password"}
            />
          </div>
        )}
      </div>
      <div className="flex items-center justify-between mt-2 text-xs font-bold">
        <AuthModeSwitch
          mode={mode}
          onModeChange={handleModeChange}
          disabled={isSubmitting}
        />
      </div>
      <Button
        type="button"
        onClick={handleSubmit}
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        className="button btn-primary w-full font-bold text-lg uppercase p-4"
        text={SUBMIT_LABELS[mode]}
      />
    </div>
  );
}
