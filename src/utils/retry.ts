import { logger } from './logger.js';

/**
 * Executes an async function with exponential backoff retries.
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  initialDelayMs: number = 1000,
  backoffFactor: number = 2
): Promise<T> {
  let attempt = 0;
  let delay = initialDelayMs;

  while (true) {
    try {
      return await fn();
    } catch (error: any) {
      attempt++;
      if (attempt >= maxRetries) {
        logger.error({
          message: `Operation failed after max retry attempts.`,
          attempts: attempt,
          error: error.message || error
        });
        throw error;
      }

      logger.warn({
        message: `Operation failed. Retrying...`,
        attempt,
        nextRetryDelayMs: delay,
        error: error.message || error
      });

      await new Promise(resolve => setTimeout(resolve, delay));
      delay *= backoffFactor;
    }
  }
}
