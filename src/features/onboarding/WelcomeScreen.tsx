import type { ReactElement } from "react";
import { Activity } from "lucide-react";
import Button from "../../components/ui/Button";
import { useAuthContext } from "../../context/AuthContext";

export default function WelcomeScreen(): ReactElement {
  const { setShowAuth } = useAuthContext();

  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-6">
      <Activity
        size={80}
        className="text-primary mb-6 logo-icon"
        aria-hidden="true"
      />
      <h1 className="text-4xl font-bold mb-2 uppercase">
        FitGen<span className="text-primary">.AI</span>
      </h1>
      <p className="text-lg mb-6 text-muted">
        ADVANCED HYPERTROPHY ALGORITHMS. PERSONALIZED PLANS. ADAPTIVE TRAINING.
      </p>
      <div className="flex flex-col gap-4 max-w-xs">
        <Button
          type="button"
          text="Initialize Account"
          onClick={() => setShowAuth(true)}
          className="button btn-primary w-full font-bold text-lg uppercase p-4 letter-spacing-2"
        />
      </div>
    </div>
  );
}
