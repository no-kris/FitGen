import {
  useRef,
  useState,
  type Dispatch,
  type ReactElement,
  type SetStateAction,
} from "react";
import { Loader2, Settings } from "lucide-react";
import Button from "../../components/ui/Button";
import SyncStatusBanner from "../../components/ui/SyncStatusBanner";
import {
  INITIAL_PROFILE_FORM_DATA,
  TOTAL_STEPS,
  getStepConfig,
  validateStep,
  advanceStep,
  type OnboardingStepConfig,
  type OnboardingStepErrors,
} from "./helpers/onboardingSteps";
import generateInitialPlan from "../../utils/generateInitialPlan";
import getErrorMessage from "../../utils/getErrorMessage";
import { useAuthContext } from "../../context/AuthContext";
import { useDataContext } from "../../context/DataContext";
import type { ProfileFormData } from "../../types";

function renderActiveStep(
  activeStep: OnboardingStepConfig,
  formData: ProfileFormData,
  setFormData: Dispatch<SetStateAction<ProfileFormData>>
): ReactElement {
  switch (activeStep.id) {
    case "goal":
    case "level":
    case "selectedDays":
    case "equipment": {
      const StepComponent = activeStep.component;
      return (
        <StepComponent
          key={activeStep.id}
          {...activeStep.getProps(formData, setFormData)}
        />
      );
    }
    case "duration":
    case "weeks": {
      const StepComponent = activeStep.component;
      return (
        <StepComponent
          key={activeStep.id}
          {...activeStep.getProps(formData, setFormData)}
        />
      );
    }
    case "exclusions":
    case "priorities": {
      const StepComponent = activeStep.component;
      return (
        <StepComponent
          key={activeStep.id}
          {...activeStep.getProps(formData, setFormData)}
        />
      );
    }
  }
}

export default function ProfileSetupForm(): ReactElement {
  const { user = null } = useAuthContext();
  const {
    handleSavePlan: onSavePlan,
    status = "ready",
    error = null,
    retrySync,
  } = useDataContext();
  const [step, setStep] = useState<number>(1);
  const [formData, setFormData] = useState<ProfileFormData>(() => ({
    ...INITIAL_PROFILE_FORM_DATA,
    selectedDays: [...INITIAL_PROFILE_FORM_DATA.selectedDays],
  }));
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errors, setErrors] = useState<OnboardingStepErrors>({});
  const isGeneratingRef = useRef<boolean>(false);

  const isSyncFailed = Boolean(user && status === "error");
  const isSyncPending = Boolean(user && status === "loading");
  const errorEntries = Object.entries(errors).filter(([, value]) =>
    Boolean(value)
  );
  const activeStep = getStepConfig(step);

  const handleGenerate = async (): Promise<void> => {
    if (isGeneratingRef.current || isSyncPending || isSyncFailed) {
      return;
    }
    isGeneratingRef.current = true;
    setIsGenerating(true);
    setErrors({});
    try {
      const plan = await generateInitialPlan(formData);
      await onSavePlan(plan, formData);
    } catch (err: unknown) {
      setErrors({
        error: getErrorMessage(
          err,
          "Failed to generate plan. Please try again."
        ),
      });
    } finally {
      isGeneratingRef.current = false;
      setIsGenerating(false);
    }
  };

  const handleClickNext = (): void => {
    if (step === TOTAL_STEPS) {
      const stepErrors = validateStep(step, formData);
      if (Object.values(stepErrors).some(Boolean)) {
        setErrors(stepErrors);
        return;
      }
      void handleGenerate();
    } else {
      advanceStep(step, formData, setStep, setErrors);
    }
  };

  const handleBack = (): void => {
    if (isGeneratingRef.current || isGenerating) {
      return;
    }
    setErrors({});
    setStep((prevStep) => Math.max(1, prevStep - 1));
  };

  return (
    <div className="onboarding-screen">
      <div className="onboarding-header">
        <div className="onboarding-header-row">
          <div className="flex items-center gap-2">
            <Settings size={20} className="text-primary" aria-hidden="true" />
            <h1 className="onboarding-title">Setup</h1>
          </div>
          <p className="badge badge-amber onboarding-step-counter">
            STEP {step}/{TOTAL_STEPS}
          </p>
        </div>
        <progress
          value={step}
          max={TOTAL_STEPS}
          aria-label={`Onboarding progress: step ${step} of ${TOTAL_STEPS}`}
          className="progress-bar"
        />
      </div>
      <SyncStatusBanner
        isSyncPending={isSyncPending}
        isSyncFailed={isSyncFailed}
        error={error}
        onRetrySync={retrySync}
      />
      {errorEntries.length > 0 && (
        <div role="alert" className="alert-error flex flex-col gap-1">
          {errorEntries.map(([key, value]) => (
            <p key={key} className="onboarding-error-text">
              {value}
            </p>
          ))}
        </div>
      )}
      <div className="card onboarding-card">
        <h3 className="onboarding-step-title">{activeStep.title}</h3>
        {renderActiveStep(activeStep, formData, setFormData)}
      </div>
      <div className="onboarding-actions">
        <Button
          type="button"
          onClick={handleBack}
          disabled={step === 1 || isGenerating}
          className="btn-secondary onboarding-nav-btn"
          text="Back"
        />
        <Button
          type="button"
          onClick={handleClickNext}
          disabled={
            isGenerating ||
            (step === TOTAL_STEPS && (isSyncPending || isSyncFailed))
          }
          aria-busy={isGenerating}
          className="btn-primary onboarding-nav-btn"
          text={
            isGenerating ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2
                  className="animate-spin"
                  size={16}
                  aria-hidden="true"
                />
                Generating...
              </span>
            ) : step === TOTAL_STEPS ? (
              errors.error ? (
                "Retry"
              ) : (
                "INITIATE PLAN"
              )
            ) : (
              "Next"
            )
          }
        />
      </div>
    </div>
  );
}
