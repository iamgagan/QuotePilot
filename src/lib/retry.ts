/**
 * Generic retry utility with exponential backoff and jitter.
 *
 * Wraps an async function and retries it on failure, applying exponential
 * backoff delays between attempts. The onRetry callback allows callers to
 * perform side effects between retries (e.g., updating MongoDB retryCount).
 *
 * Backoff schedule (default baseDelayMs=2000):
 *   Attempt 1 failure → wait 2s ± jitter → Attempt 2
 *   Attempt 2 failure → wait 4s ± jitter → Attempt 3
 *   Attempt 3 failure → wait 8s ± jitter → Attempt 4
 *   Attempt 4 failure → throw (maxRetries=3 exhausted)
 */

export interface WithRetryOptions {
  /** Maximum number of retries after the initial attempt. Default: 3 */
  maxRetries?: number;
  /** Base delay in milliseconds for exponential backoff. Default: 2000 (2s) */
  baseDelayMs?: number;
  /** Jitter fraction applied to the delay (±fraction). Default: 0.25 (±25%) */
  jitterFraction?: number;
  /**
   * Called between attempts with the retry attempt number (1-based) and the
   * error that caused the retry. Allows callers to update DB state, log, etc.
   * Awaited before the backoff delay.
   */
  onRetry?: (attempt: number, error: unknown) => void | Promise<void>;
}

/**
 * Retries the given async function up to maxRetries times with exponential backoff.
 *
 * @param fn - The async function to execute and retry on failure
 * @param options - Retry configuration (maxRetries, baseDelayMs, jitterFraction, onRetry)
 * @returns The resolved value of fn on success
 * @throws The last error thrown by fn after all retries are exhausted
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: WithRetryOptions = {}
): Promise<T> {
  const {
    maxRetries = 3,
    baseDelayMs = 2000,
    jitterFraction = 0.25,
    onRetry,
  } = options;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const isLastAttempt = attempt === maxRetries;
      if (isLastAttempt) throw err;

      // Notify caller of the retry attempt (e.g., to update DB retryCount)
      if (onRetry) await onRetry(attempt + 1, err);

      // Exponential backoff: baseDelayMs * 2^attempt → 2s, 4s, 8s
      const delay = baseDelayMs * Math.pow(2, attempt);
      // ±25% jitter to prevent thundering herd
      const jitter = delay * jitterFraction * (Math.random() * 2 - 1);
      await new Promise<void>((r) => setTimeout(r, delay + jitter));
    }
  }

  // Unreachable — TypeScript requires this for exhaustive return analysis
  throw new Error("withRetry: unreachable");
}
