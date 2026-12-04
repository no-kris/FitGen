import type { ReactElement } from "react";
import { Dumbbell, Scale, Weight } from "lucide-react";
import type { UserProfile } from "../../types";
import normalizeProfileText from "../../utils/normalizeProfileText";

export interface ProfileDetailsCardProps {
  profile: UserProfile | null;
}

export default function ProfileDetailsCard({
  profile,
}: ProfileDetailsCardProps): ReactElement {
  const goal = profile?.goal ?? "";
  const level = profile?.level ?? "";
  const selectedDaysCount = Array.isArray(profile?.selectedDays)
    ? profile.selectedDays.length
    : 0;
  const equipment = profile?.equipment ?? "";

  const Icon =
    goal.toLowerCase() === "build muscle"
      ? Dumbbell
      : goal.toLowerCase() === "lose weight"
        ? Scale
        : Weight;

  const exclusions = normalizeProfileText(profile?.exclusions);
  const priorities = normalizeProfileText(profile?.priorities);

  const planDetails = [
    `Equipment: ${equipment}`,
    exclusions !== "None"
      ? `Exclusions: ${exclusions}`
      : "No exclusions requested",
    priorities !== "None"
      ? `Priorities: ${priorities}`
      : "No priorities requested",
  ];

  return (
    <div className="flex flex-col">
      <div className="text-center mt-6">
        <div className="card p-6 mb-8">
          <Icon size={46} className="mb-4 text-primary" aria-hidden="true" />
          <h2 className="text-2xl font-bold mb-2 uppercase">{goal}</h2>
          <p className="text-base text-muted uppercase">
            {level} // {selectedDaysCount} DAYS/WEEK
          </p>
          <div className="flex flex-col text-center gap-4 mt-4">
            <ul className="text-lg font-bold text-primary uppercase letter-spacing-2 line-height-2 list-none">
              {planDetails.map((detail, index) => (
                <li key={index} className="mb-2 text-left">
                  {detail}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
