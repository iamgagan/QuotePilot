/**
 * Configurable delay helper for mock mode.
 *
 * Simulates realistic TinyFish agent latency for development and testing.
 * P0 carriers use staggered, carrier-specific delays to demonstrate the
 * parallel fan-out effect in the dashboard (Hartford → Hiscox → biBerk).
 * Unknown/P1/P2 carriers fall back to a random 2-5s range.
 *
 * Failure simulation: Set TINYFISH_MOCK_FAIL=<carrierId> to make mock throw
 * for that specific carrier, enabling error path testing without a live API.
 */

const MOCK_DELAY_MIN_MS = 2000;
const MOCK_DELAY_MAX_MS = 5000;

/**
 * Carrier-specific staggered delays for the 3 P0 carriers.
 * Simulates Hartford completing first, Hiscox second, biBerk last —
 * giving the real-time dashboard a clear streaming effect.
 *
 * Phase 8 carriers (P1/P2) fall back to the random 2-5s range.
 */
export const MOCK_DELAYS: Record<string, number> = {
  hartford: 2000,        // 2s — completes first
  hiscox: 4000,          // 4s — completes second
  biberk: 6000,          // 6s — completes last
};

/**
 * Waits a carrier-specific or random delay to simulate TinyFish agent latency.
 *
 * - P0 carriers (Hartford/Hiscox/biBerk): fixed staggered delays per MOCK_DELAYS
 * - Unknown carriers (P1/P2): random 2-5s delay
 *
 * If TINYFISH_MOCK_FAIL env var equals the given carrierId, throws after
 * the delay to simulate an agent failure for that carrier.
 *
 * @throws {Error & { type: "AGENT_FAILED" }} if TINYFISH_MOCK_FAIL matches carrierId
 */
export async function getMockDelay(carrierId: string): Promise<void> {
  const specificDelay = MOCK_DELAYS[carrierId];
  const delayMs =
    specificDelay ??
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
