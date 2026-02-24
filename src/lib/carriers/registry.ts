// Carrier registry — reads from MongoDB carriers collection with lazy auto-seed.
// On first call, seeds 8 default carriers if the collection is empty.

import { getCollection } from "@/lib/db/mongodb";
import { seedCarriersIfEmpty } from "./seed";
import type { Carrier } from "./seed";

export type { Carrier };

/**
 * Returns all enabled carriers sorted by priority then name.
 * Lazily seeds the collection on first access if empty.
 */
export async function getCarriers(): Promise<Carrier[]> {
  await seedCarriersIfEmpty();
  const collection = await getCollection<Record<string, unknown>>("carriers");
  const docs = await collection
    .find({ enabled: true })
    .sort({ priority: 1, name: 1 })
    .toArray();
  // Strip MongoDB _id from returned objects for a cleaner Carrier shape
  return docs.map(({ _id: _omit, ...rest }) => rest as unknown as Carrier);
}

/**
 * Returns a single carrier by its `id` field, or null if not found.
 * Lazily seeds the collection on first access if empty.
 */
export async function getCarrierById(id: string): Promise<Carrier | null> {
  await seedCarriersIfEmpty();
  const collection = await getCollection<Record<string, unknown>>("carriers");
  const doc = await collection.findOne({ id });
  if (!doc) return null;
  const { _id: _omit, ...rest } = doc;
  return rest as unknown as Carrier;
}
