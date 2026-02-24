/**
 * Hiscox normalizer stub.
 * Will be fully implemented in Phase 7 (Comparison Engine).
 */

import type { NormalizedQuote } from "@/types";

export function normalizeHiscox(
  _raw: Record<string, unknown>
): NormalizedQuote {
  throw new Error(
    "Normalizer for Hiscox is not yet implemented. Implement in Phase 7/8."
  );
}
