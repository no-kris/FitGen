import type { Dispatch, SetStateAction } from "react";
import type { ProfileFormData, Weekday } from "../../../types";

const toggleDay = (
  day: Weekday,
  setFormData: Dispatch<SetStateAction<ProfileFormData>>,
  formData: ProfileFormData
): void => {
  const updatedDays: Weekday[] = formData.selectedDays.includes(day)
    ? formData.selectedDays.filter((d) => d !== day)
    : [...formData.selectedDays, day];
  setFormData({ ...formData, selectedDays: updatedDays });
};

export default toggleDay;
