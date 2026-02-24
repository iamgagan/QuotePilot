/**
 * Normalizer registry — dispatches raw TinyFish JSON to the correct carrier normalizer.
 *
 * Usage:
 *   import { normalize } from "@/lib/carriers/normalizers";
 *   const quote = normalize("hartford", resultJson);
 *
 * Currently implemented: hartford (Phase 2)
 * Stub (throws "not implemented"): all other 7 carriers — implement in Phase 7/8
 */

import type { NormalizedQuote } from "@/types";
import { normalizeHartford } from "./hartford";
import { normalizeHiscox } from "./hiscox";
import { normalizeBiberk } from "./biberk";
import { normalizeNextInsurance } from "./next-insurance";
import { normalizeThimble } from "./thimble";
import { normalizeSimplyBusiness } from "./simply-business";
import { normalizeProgressive } from "./progressive";
import { normalizeCoverWallet } from "./coverwallet";

type Normalizer = (raw: Record<string, unknown>) => NormalizedQuote;

const NORMALIZERS: Record<string, Normalizer> = {
  hartford: normalizeHartford,
  hiscox: normalizeHiscox,
  biberk: normalizeBiberk,
  "next-insurance": normalizeNextInsurance,
  thimble: normalizeThimble,
  "simply-business": normalizeSimplyBusiness,
  progressive: normalizeProgressive,
  coverwallet: normalizeCoverWallet,
};

/**
 * Dispatches raw TinyFish response JSON to the correct carrier normalizer.
 *
 * @throws {Error} if carrierId is not in the registry
 * @throws {Error} if the carrier's normalizer is not yet implemented (stub carriers)
 */
export function normalize(
  carrierId: string,
  raw: Record<string, unknown>
): NormalizedQuote {
  const normalizer = NORMALIZERS[carrierId];
  if (!normalizer) {
    throw new Error(
      `No normalizer for carrier: ${carrierId}. ` +
        `Available carriers: ${Object.keys(NORMALIZERS).join(", ")}`
    );
  }
  return normalizer(raw);
}
