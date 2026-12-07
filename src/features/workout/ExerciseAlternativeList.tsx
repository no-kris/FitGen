import type { ReactElement } from "react";
import { Loader2 } from "lucide-react";
import Button from "../../components/ui/Button";

export interface ExerciseAlternativeListProps {
  alternatives?: string[] | null;
  pendingAlternative?: string | null;
  isDisabled?: boolean;
  onSelect: (alternativeName: string) => void;
}

export default function ExerciseAlternativeList({
  alternatives,
  pendingAlternative = null,
  isDisabled = false,
  onSelect,
}: ExerciseAlternativeListProps): ReactElement | null {
  if (!Array.isArray(alternatives) || alternatives.length === 0) {
    return null;
  }

  return (
    <div className="mt-4">
      <p className="text-base text-muted uppercase letter-spacing-2 mb-4">
        Select Alternative
      </p>
      <div className="flex flex-col gap-5 scrollable-list">
        {alternatives.map((alt, altIndex) => {
          const isPending = pendingAlternative === alt;

          return (
            <div key={`${alt}-${altIndex}`}>
              <Button
                type="button"
                text={
                  isPending ? (
                    <span className="alternative-option-pending">
                      <Loader2
                        className="animate-spin shrink-0"
                        size={16}
                        aria-hidden="true"
                      />
                      Swapping...
                    </span>
                  ) : (
                    alt
                  )
                }
                disabled={isDisabled}
                aria-busy={isPending}
                className="btn-primary alternative-option-btn"
                onClick={() => {
                  if (isDisabled) return;
                  onSelect(alt);
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
