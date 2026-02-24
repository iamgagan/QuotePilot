/**
 * Credit tracking and pre-flight budget gate.
 *
 * Logs every TinyFish API call's credit cost to MongoDB and blocks quote runs
 * when the budget is exhausted. Prevents accidental credit depletion during
 * development and production.
 *
 * Budget: 17,500 credits (TinyFish included plan credits — a real constraint).
 * Cost: 10 credits per carrier call (flat estimate).
 */

import type { ObjectId, Document } from "mongodb";
import { getCollection } from "@/lib/db/mongodb";
import type { CreditLogEntry } from "@/types";

/** Flat credit estimate per TinyFish agent call. */
export const CREDITS_PER_CALL = 10;

/** Returned by getCreditSummary() — snapshot of budget state. */
export interface CreditSummary {
  totalBudget: number;
  totalUsed: number;
  remaining: number;
}

/**
 * Log a TinyFish API call's credit cost to MongoDB.
 *
 * Always called — even for failed calls and mock-mode calls.
 * Credits are burned regardless of whether the agent succeeded.
 * Mock-mode calls log creditsUsed: 0 to exercise the pipeline without cost.
 */
export async function logCredit(
  quoteRunId: ObjectId,
  carrierId: string,
  creditsUsed: number,
  endpoint: "run" | "run-sse"
): Promise<void> {
  // getCollection<T> requires T extends Record<string, unknown>.
  // CreditLogEntry is a typed interface without an index signature, so we cast
  // via Document (the base MongoDB type) to preserve type safety at call sites.
  const collection = await getCollection<Document>("creditLog");
  const entry: Omit<CreditLogEntry, "_id"> = {
    quoteRunId,
    carrierId,
    creditsUsed,
    endpoint,
    timestamp: new Date(),
  };
  await collection.insertOne(entry);
}

/**
 * Get current credit budget status.
 *
 * Uses MongoDB $group aggregation (not a JS loop) to sum credits used.
 * Budget is read from TINYFISH_CREDIT_BUDGET env var with a 17500 fallback.
 * Does NOT use env.ts to avoid throwing on missing optional var.
 */
export async function getCreditSummary(): Promise<CreditSummary> {
  const totalBudget = parseInt(
    process.env.TINYFISH_CREDIT_BUDGET ?? "17500",
    10
  );

  const collection = await getCollection<Document>("creditLog");
  const results = await collection
    .aggregate<{ _id: null; totalUsed: number }>([
      {
        $group: {
          _id: null,
          totalUsed: { $sum: "$creditsUsed" },
        },
      },
    ])
    .toArray();

  const totalUsed = results[0]?.totalUsed ?? 0;
  const remaining = totalBudget - totalUsed;

  return { totalBudget, totalUsed, remaining };
}

/**
 * Pre-flight budget gate — throws before starting a quote run if insufficient credits.
 *
 * Call before dispatching TinyFish agents. Throws with a descriptive error message
 * so the caller can surface it to the user.
 *
 * @param carrierCount - Number of carriers about to be queried.
 * @throws Error if remaining credits < carrierCount * CREDITS_PER_CALL
 */
export async function checkPreflightBudget(
  carrierCount: number
): Promise<void> {
  const summary = await getCreditSummary();
  const needed = carrierCount * CREDITS_PER_CALL;

  if (summary.remaining < needed) {
    throw new Error(
      `Insufficient credits: need ${needed}, have ${summary.remaining} remaining`
    );
  }
}
