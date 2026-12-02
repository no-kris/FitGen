const WEEKDAY_MAP = Object.freeze({
  mon: "Monday",
  monday: "Monday",
  tue: "Tuesday",
  tues: "Tuesday",
  tuesday: "Tuesday",
  wed: "Wednesday",
  weds: "Wednesday",
  wednesday: "Wednesday",
  thu: "Thursday",
  thur: "Thursday",
  thurs: "Thursday",
  thursday: "Thursday",
  fri: "Friday",
  friday: "Friday",
  sat: "Saturday",
  saturday: "Saturday",
  sun: "Sunday",
  sunday: "Sunday",
});

/**
 * Checks whether a value is a non-null, non-array object.
 *
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
export function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Normalizes a weekday name or common abbreviation into its canonical English name.
 *
 * @param {unknown} value
 * @returns {"Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday" | null}
 */
export function normalizeWeekday(value) {
  if (typeof value !== "string") {
    return null;
  }
  const key = value.trim().replace(/\.$/, "").toLowerCase();
  return Object.hasOwn(WEEKDAY_MAP, key) ? WEEKDAY_MAP[key] : null;
}
