import { describe, expect, it } from "vitest";
import getErrorMessage, {
  getErrorMessage as namedGetErrorMessage,
} from "./getErrorMessage";

describe("getErrorMessage", () => {
  const FALLBACK = "Something went wrong.";

  it("exports the same function as default and named export", () => {
    expect(getErrorMessage).toBe(namedGetErrorMessage);
  });

  it("returns the message from an Error instance", () => {
    expect(getErrorMessage(new Error("Network failure"), FALLBACK)).toBe(
      "Network failure"
    );
  });

  it("returns the message from a plain object with a non-blank string message", () => {
    expect(getErrorMessage({ message: "Permission denied" }, FALLBACK)).toBe(
      "Permission denied"
    );
  });

  it("preserves untrimmed text when the message has non-whitespace content", () => {
    expect(getErrorMessage({ message: "  Timed out  " }, FALLBACK)).toBe(
      "  Timed out  "
    );
  });

  it("returns fallback when message is empty or whitespace-only", () => {
    expect(getErrorMessage(new Error(""), FALLBACK)).toBe(FALLBACK);
    expect(getErrorMessage({ message: "   \t\n" }, FALLBACK)).toBe(FALLBACK);
  });

  it("returns fallback for non-string message, bare strings, primitives, null, and undefined", () => {
    expect(getErrorMessage({ message: 404 }, FALLBACK)).toBe(FALLBACK);
    expect(getErrorMessage("raw error string", FALLBACK)).toBe(FALLBACK);
    expect(getErrorMessage(null, FALLBACK)).toBe(FALLBACK);
    expect(getErrorMessage(undefined, FALLBACK)).toBe(FALLBACK);
    expect(getErrorMessage(42, FALLBACK)).toBe(FALLBACK);
  });
});
