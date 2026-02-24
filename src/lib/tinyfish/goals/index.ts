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
