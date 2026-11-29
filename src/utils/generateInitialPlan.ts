import { requestInitialPlan } from "../services/api/callModel";
import type { GeneratePlanRequest, InitialPlanInput, WorkoutPlan } from "../types";
import getUserToken from "./getUserToken";
import normalizeProfileText from "./normalizeProfileText";

const generateInitialPlan = async (
  formData: InitialPlanInput
): Promise<WorkoutPlan> => {
  const payload: GeneratePlanRequest = {
    goal: formData?.goal,
    level: formData?.level,
    selectedDays: formData?.selectedDays,
    equipment: formData?.equipment,
    duration: formData?.duration,
    weeks: formData?.weeks,
    exclusions: normalizeProfileText(formData?.exclusions),
    priorities: normalizeProfileText(formData?.priorities),
  };

  const token = await getUserToken();
  return requestInitialPlan(payload, token);
};

export default generateInitialPlan;
