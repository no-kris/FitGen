export type Weekday =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

const WEEKDAY_MAP: Readonly<Record<string, Weekday>> = Object.freeze({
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
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Normalizes a weekday name or common abbreviation into its canonical English name.
 */
export function normalizeWeekday(value: unknown): Weekday | null {
  if (typeof value !== "string") {
    return null;
  }
  const key = value.trim().replace(/\.$/, "").toLowerCase();
  return Object.hasOwn(WEEKDAY_MAP, key) ? WEEKDAY_MAP[key] : null;
}
