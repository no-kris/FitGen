import type { ReactElement } from "react";
import { Loader2, RotateCcw } from "lucide-react";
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
                    <span className="flex items-center justify-center gap-2">
                      <Loader2
                        className="animate-spin"
                        size={16}
                        aria-hidden="true"
                      />
                      Swapping...
                    </span>
                  ) : (
                    alt
                  )
                }
                Icon={isPending ? null : RotateCcw}
                iconSize={16}
                disabled={isDisabled}
                aria-busy={isPending}
                className="button btn-primary text-lg letter-spacing-2 font-bold w-full flex items-center gap-2 p-2"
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
