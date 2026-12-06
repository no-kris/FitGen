import type { ReactElement } from "react";
import { Activity } from "lucide-react";
import Button from "../../components/ui/Button";
import { useAuthContext } from "../../context/AuthContext";

export default function WelcomeScreen(): ReactElement {
  const { setShowAuth } = useAuthContext();

  return (
    <div className="welcome-screen animate-fade-in">
      <div className="welcome-hero">
        <div className="welcome-emblem">
          <Activity size={36} className="logo-icon" aria-hidden="true" />
        </div>
        <h1 className="welcome-title">
          FitGen<span className="text-primary">.AI</span>
        </h1>
        <p className="welcome-subtitle">
          Advanced hypertrophy algorithms. Personalized plans. Adaptive training.
        </p>
      </div>
      <div className="welcome-actions">
        <Button
          type="button"
          text="Initialize Account"
          onClick={() => setShowAuth(true)}
          className="btn-primary welcome-cta"
        />
      </div>
    </div>
  );
}
