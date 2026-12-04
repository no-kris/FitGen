const DEFAULT_EMPTY_VALUE = "None";

function isEmptyOrNone(text: string): boolean {
  const trimmed = text.trim();
  return trimmed === "" || trimmed.toLowerCase() === "none";
}

/**
 * Normalizes optional profile text fields (exclusions, priorities).
 * Supports trimmed strings and legacy string arrays without mutating input.
 */
export function normalizeProfileText(value: unknown): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return isEmptyOrNone(trimmed) ? DEFAULT_EMPTY_VALUE : trimmed;
  }

  if (Array.isArray(value)) {
    const items = value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter((item) => !isEmptyOrNone(item));
    return items.length > 0 ? items.join(", ") : DEFAULT_EMPTY_VALUE;
  }

  return DEFAULT_EMPTY_VALUE;
}

export default normalizeProfileText;
