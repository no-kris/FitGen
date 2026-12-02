const DEFAULT_EMPTY_VALUE = "None";

function isEmptyOrNone(text) {
  const trimmed = text.trim();
  return trimmed === "" || trimmed.toLowerCase() === "none";
}

/**
 * Normalizes optional profile text fields (exclusions, priorities).
 * Supports trimmed strings and legacy string arrays without mutating input.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeProfileText(value) {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return isEmptyOrNone(trimmed) ? DEFAULT_EMPTY_VALUE : trimmed;
  }

  if (Array.isArray(value)) {
    const items = value
      .filter((item) => typeof item === "string")
      .map((item) => item.trim())
      .filter((item) => !isEmptyOrNone(item));
    return items.length > 0 ? items.join(", ") : DEFAULT_EMPTY_VALUE;
  }

  return DEFAULT_EMPTY_VALUE;
}

export default normalizeProfileText;
