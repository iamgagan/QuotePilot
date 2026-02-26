/**
 * Goal builder registry — dispatches to the correct carrier goal builder by carrierId.
 *
 * Usage:
 *   import { buildGoal } from "@/lib/tinyfish/goals";
 *   const goal = buildGoal("hartford", businessProfile);
 *
 * Currently implemented: hartford (Phase 2)
 * Stub (throws "not implemented"): all other 7 carriers — implement in Phase 6/8
 */

import type { BusinessProfile } from "@/types";
import { buildHartfordGoal } from "./hartford";
import { buildHiscoxGoal } from "./hiscox";
import { buildBiberkGoal } from "./biberk";
import { buildNextInsuranceGoal } from "./next-insurance";
import { buildThimbleGoal } from "./thimble";
import { buildSimplyBusinessGoal } from "./simply-business";
import { buildProgressiveGoal } from "./progressive";
import { buildCoverWalletGoal } from "./coverwallet";

type GoalBuilder = (business: BusinessProfile) => string;

const GOAL_BUILDERS: Record<string, GoalBuilder> = {
  hartford: buildHartfordGoal,
  hiscox: buildHiscoxGoal,
  biberk: buildBiberkGoal,
  "next-insurance": buildNextInsuranceGoal,
  thimble: buildThimbleGoal,
  "simply-business": buildSimplyBusinessGoal,
  progressive: buildProgressiveGoal,
  coverwallet: buildCoverWalletGoal,
};

/**
 * Direct start URLs for TinyFish agent — the specific page where the browser opens.
 * Using the direct quote page URL saves 10-30s of homepage navigation time.
 * Falls back to carrier registry portalUrl if not specified here.
 */
const CARRIER_START_URLS: Record<string, string> = {
  hartford: "https://www.thehartford.com/business-insurance",
  hiscox: "https://www.hiscox.com/small-business-insurance",
  biberk:
    "https://www.biberk.com/get-a-quote/general-liability-protection-coverage",
  "next-insurance":
    "https://www.nextinsurance.com/general-liability-insurance/",
  thimble: "https://www.thimble.com/general-liability-insurance/",
  "simply-business": "https://www.simplybusiness.com/get-a-quote",
};

/**
 * Returns the direct start URL for a carrier's quote page, or null if not mapped.
 * Used by the orchestration route to set the TinyFish `url` param for faster navigation.
 */
export function getStartUrl(carrierId: string): string | null {
  return CARRIER_START_URLS[carrierId] ?? null;
}

/**
 * Dispatches to the correct carrier goal builder by carrierId.
 *
 * @throws {Error} if carrierId is not in the registry
 * @throws {Error} if the carrier's goal is not yet implemented (stub carriers)
 */
export function buildGoal(carrierId: string, business: BusinessProfile): string {
  const builder = GOAL_BUILDERS[carrierId];
  if (!builder) {
    throw new Error(
      `No goal template for carrier: ${carrierId}. ` +
        `Available carriers: ${Object.keys(GOAL_BUILDERS).join(", ")}`
    );
  }
  return builder(business);
}
