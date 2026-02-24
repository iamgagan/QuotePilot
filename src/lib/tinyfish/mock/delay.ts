/**
 * Configurable delay helper for mock mode.
 *
 * Simulates the 2-5 second latency of real TinyFish agent calls so that
 * SSE streaming and loading states can be tested realistically in development.
 *
 * Failure simulation: Set TINYFISH_MOCK_FAIL=<carrierId> to make mock throw
 * for that specific carrier, enabling error path testing without a live API.
 */

const MOCK_DELAY_MIN_MS = 2000;
const MOCK_DELAY_MAX_MS = 5000;

/**
 * Waits a random delay between 2000-5000ms.
 *
 * If TINYFISH_MOCK_FAIL env var equals the given carrierId, throws after
 * the delay to simulate an agent failure for that carrier.
 *
 * @throws {Error & { type: "AGENT_FAILED" }} if TINYFISH_MOCK_FAIL matches carrierId
 */
export async function getMockDelay(carrierId: string): Promise<void> {
  const delayMs =
    Math.floor(Math.random() * (MOCK_DELAY_MAX_MS - MOCK_DELAY_MIN_MS + 1)) +
    MOCK_DELAY_MIN_MS;

  await new Promise<void>((resolve) => setTimeout(resolve, delayMs));

  const failTarget = process.env.TINYFISH_MOCK_FAIL;
  if (failTarget && failTarget === carrierId) {
    throw Object.assign(
      new Error(`Mock failure for carrier: ${carrierId}`),
      { type: "AGENT_FAILED" }
    );
  }
}
