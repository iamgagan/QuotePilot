// Carrier auto-seed for MongoDB carriers collection.
// On first boot (empty collection), inserts 8 default carriers.
// Race-condition safe: unique index on `id` + duplicate-key error catch (code 11000).

import { getCollection } from "@/lib/db/mongodb";
import { DEFAULT_CARRIERS } from "./constants";

// Re-export for backwards compatibility with existing server-side imports
export { DEFAULT_CARRIERS };
export type { Carrier } from "./constants";

/**
 * Seeds the carriers collection with 8 default carriers if the collection is empty.
 * Idempotent: safe to call on every server boot.
 *
 * - Creates a unique index on `id` to prevent duplicates (race-condition safety).
 * - Ignores MongoDB error code 11000 (duplicate key) if two concurrent requests
 *   both call this simultaneously on first boot (Pitfall 4 from RESEARCH.md).
 */
export async function seedCarriersIfEmpty(): Promise<void> {
  // Cast to Record to satisfy getCollection generic constraint
  const collection = await getCollection<Record<string, unknown>>("carriers");

  // Ensure unique index on `id` — idempotent, safe to call repeatedly
  await collection.createIndex({ id: 1 }, { unique: true });

  const count = await collection.countDocuments();
  if (count === 0) {
    try {
      await collection.insertMany(DEFAULT_CARRIERS as unknown as Record<string, unknown>[]);
      console.log("Seeded 8 default carriers");
    } catch (err) {
      // Ignore duplicate key errors — another concurrent request seeded first
      if ((err as { code?: number }).code !== 11000) {
        throw err;
      }
    }
  }
}
