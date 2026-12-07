export function getErrorMessage(error: unknown, fallback: string): string {
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof (error as { message?: unknown }).message === "string"
  ) {
    const message = (error as { message: string }).message;
    if (message.trim().length > 0) {
      return message;
    }
  }
  return fallback;
}

export default getErrorMessage;
