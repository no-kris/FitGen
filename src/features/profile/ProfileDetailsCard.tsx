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

  const daysLabel = `${selectedDaysCount} ${
    selectedDaysCount === 1 ? "day" : "days"
  }/week`;
  const exclusionsText =
    exclusions !== "None" ? exclusions : "No exclusions requested";
  const prioritiesText =
    priorities !== "None" ? priorities : "No priorities requested";

  return (
    <section className="card profile-hero-card" aria-label="Training profile">
      <div className="profile-hero-top">
        <div className="profile-emblem">
          <Icon size={28} className="text-primary" aria-hidden="true" />
        </div>
        {goal && <h2 className="profile-goal-title">{goal}</h2>}
        <div className="profile-meta-pills">
          {level && (
            <span className="badge badge-muted profile-meta-pill">{level}</span>
          )}
          <span className="badge badge-muted">{daysLabel}</span>
        </div>
      </div>

      <dl className="profile-details-list">
        <div className="profile-detail-row">
          <dt className="profile-detail-label">Equipment</dt>
          <dd
            className={
              equipment
                ? "profile-detail-value profile-detail-value-cap"
                : "profile-detail-value profile-detail-value-muted"
            }
          >
            {equipment || "Not specified"}
          </dd>
        </div>
        <div className="profile-detail-row">
          <dt className="profile-detail-label">Exclusions</dt>
          <dd
            className={
              exclusions !== "None"
                ? "profile-detail-value"
                : "profile-detail-value profile-detail-value-muted"
            }
          >
            {exclusionsText}
          </dd>
        </div>
        <div className="profile-detail-row">
          <dt className="profile-detail-label">Priorities</dt>
          <dd
            className={
              priorities !== "None"
                ? "profile-detail-value"
                : "profile-detail-value profile-detail-value-muted"
            }
          >
            {prioritiesText}
          </dd>
        </div>
      </dl>
    </section>
  );
}
