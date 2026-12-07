/**
 * Formats retry wait seconds into human-readable seconds or minutes.
 */
export function formatRetryWait(retryAfterSeconds: number): string {
  if (retryAfterSeconds < 60) {
    return retryAfterSeconds === 1
      ? "1 second"
      : `${retryAfterSeconds} seconds`;
  }
  const mins = Math.ceil(retryAfterSeconds / 60);
  return mins === 1 ? "1 minute" : `${mins} minutes`;
}

export default formatRetryWait;
