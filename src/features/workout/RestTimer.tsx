import { ArrowRightCircle, PlusCircle } from "lucide-react";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { KeepAwake } from "@capacitor-community/keep-awake";
import formatTimer from "../../utils/formatTimer";
import parseRestSeconds from "../../utils/parseRestSeconds";
import Button from "../../components/ui/Button";

const RING_SIZE = 220;
const RING_STROKE_WIDTH = 6;
const RING_CENTER = RING_SIZE / 2;
const RING_RADIUS = (RING_SIZE - RING_STROKE_WIDTH) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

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

  const rawProgress = initialRestTime > 0 ? timeLeft / initialRestTime : 0;
  const progress = Number.isFinite(rawProgress)
    ? Math.min(1, Math.max(0, rawProgress))
    : 0;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);

  return (
    <div
      className="rest-timer-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Rest timer"
    >
      <div className="rest-timer-panel">
        <span className="rest-timer-label">Resting</span>

        <div className="rest-timer-ring">
          <svg
            className="rest-timer-ring-svg"
            viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            aria-hidden="true"
          >
            <circle
              className="rest-timer-ring-track"
              cx={RING_CENTER}
              cy={RING_CENTER}
              r={RING_RADIUS}
              strokeWidth={RING_STROKE_WIDTH}
            />
            <circle
              className="rest-timer-ring-progress"
              cx={RING_CENTER}
              cy={RING_CENTER}
              r={RING_RADIUS}
              strokeWidth={RING_STROKE_WIDTH}
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>

          <div className="rest-timer-readout">
            <span className="rest-timer-countdown">
              {formatTimer(timeLeft)}
            </span>
            <span className="rest-timer-total">
              of {formatTimer(initialRestTime)}
            </span>
          </div>
        </div>

        <div className="rest-timer-actions">
          <Button
            type="button"
            onClick={handleSkipRest}
            text="Skip Rest"
            Icon={ArrowRightCircle}
            iconSize={18}
            className="btn-primary rest-timer-action-btn"
          />
          <Button
            type="button"
            onClick={handleAddTime}
            text="+30 Seconds"
            Icon={PlusCircle}
            iconSize={18}
            className="btn-secondary rest-timer-action-btn"
          />
        </div>
      </div>
    </div>
  );
}
