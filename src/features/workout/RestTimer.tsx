import { ArrowRightCircle, Clock, PlusCircle } from "lucide-react";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { KeepAwake } from "@capacitor-community/keep-awake";
import formatTimer from "../../utils/formatTimer";
import parseRestSeconds from "../../utils/parseRestSeconds";
import Button from "../../components/ui/Button";

export interface RestTimerProps {
  restTime?: number | string | null;
  onRestComplete: () => void;
}

function safeKeepAwake(): void {
  try {
    void Promise.resolve(KeepAwake.keepAwake()).catch(() => {
      // Ignore KeepAwake errors on web environments
    });
  } catch {
    // Ignore KeepAwake errors on web environments
  }
}

function safeAllowSleep(): void {
  try {
    void Promise.resolve(KeepAwake.allowSleep()).catch(() => {
      // Ignore KeepAwake errors on web environments
    });
  } catch {
    // Ignore KeepAwake errors on web environments
  }
}

export default function RestTimer({
  restTime,
  onRestComplete,
}: RestTimerProps): ReactElement {
  const initialRestTime = parseRestSeconds(restTime);
  const [timeLeft, setTimeLeft] = useState<number>(initialRestTime);
  const endTimeRef = useRef<number | null>(null);
  const onRestCompleteRef = useRef<() => void>(onRestComplete);

  useEffect(() => {
    onRestCompleteRef.current = onRestComplete;
  }, [onRestComplete]);

  useEffect(() => {
    endTimeRef.current = Date.now() + initialRestTime * 1000;
    safeKeepAwake();

    const interval = setInterval(() => {
      const endTime = endTimeRef.current ?? Date.now();
      const difference = endTime - Date.now();
      const secondsRemaining = Math.max(0, Math.ceil(difference / 1000));

      setTimeLeft(secondsRemaining);

      if (secondsRemaining <= 0) {
        clearInterval(interval);
        onRestCompleteRef.current();
      }
    }, 100);

    return () => {
      clearInterval(interval);
      safeAllowSleep();
    };
  }, [initialRestTime]);

  const handleAddTime = (): void => {
    const now = Date.now();
    const baseEndTime = endTimeRef.current ?? now + timeLeft * 1000;
    endTimeRef.current = baseEndTime + 30_000;
    setTimeLeft(Math.max(0, Math.ceil((endTimeRef.current - now) / 1000)));
  };

  const handleSkipRest = (): void => {
    onRestCompleteRef.current();
  };

  return (
    <div
      className="rest-timer-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Rest timer"
    >
      <div className="flex flex-col justify-center items-center w-full max-w-md animate-enter">
        <Clock
          size={48}
          className="animate-spin mb-2 text-primary"
          aria-hidden="true"
        />
        <span className="timer-label">Resting</span>

        <div className="timer-hero">{formatTimer(timeLeft)}</div>

        <div className="flex flex-col gap-4 w-full px-8">
          <Button
            onClick={handleSkipRest}
            text="Skip Rest"
            Icon={ArrowRightCircle}
            iconSize={20}
            className="btn-primary w-full p-4 text-lg font-bold flex justify-center items-center gap-2"
          />

          <Button
            onClick={handleAddTime}
            text="+30 Seconds"
            Icon={PlusCircle}
            iconSize={20}
            className="btn-secondary w-full p-4 text-lg font-medium flex justify-center items-center gap-2"
          />
        </div>
      </div>
    </div>
  );
}
