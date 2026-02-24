// Carrier auto-seed for MongoDB carriers collection.
// On first boot (empty collection), inserts 8 default carriers.
// Race-condition safe: unique index on `id` + duplicate-key error catch (code 11000).

import { getCollection } from "@/lib/db/mongodb";

export interface Carrier {
  id: string;
  name: string;
  slug: string;
  priority: "P0" | "P1" | "P2";
  portalUrl: string;
  enabled: boolean;
  coverageTypes: string[];
}

// Carrier data per RESEARCH.md Pattern 4 (exact values)
export const DEFAULT_CARRIERS: Carrier[] = [
  {
    id: "hartford",
    name: "The Hartford",
    slug: "hartford",
    priority: "P0",
    portalUrl: "https://www.thehartford.com/business-insurance",
    enabled: true,
    coverageTypes: ["gl", "bop"],
  },
  {
    id: "hiscox",
    name: "Hiscox",
    slug: "hiscox",
    priority: "P0",
    portalUrl: "https://www.hiscox.com/small-business-insurance",
    enabled: true,
    coverageTypes: ["gl", "bop", "professional_liability"],
  },
  {
    id: "biberk",
    name: "biBerk",
    slug: "biberk",
    priority: "P0",
    portalUrl: "https://www.biberk.com",
    enabled: true,
    coverageTypes: ["gl", "bop", "workers_comp"],
  },
  {
    id: "next-insurance",
    name: "Next Insurance",
    slug: "next-insurance",
    priority: "P1",
    portalUrl: "https://www.nextinsurance.com",
    enabled: true,
    coverageTypes: ["gl", "bop", "workers_comp"],
  },
  {
    id: "thimble",
    name: "Thimble",
    slug: "thimble",
    priority: "P1",
    portalUrl: "https://www.thimble.com",
    enabled: true,
    coverageTypes: ["gl"],
  },
  {
    id: "simply-business",
    name: "Simply Business",
    slug: "simply-business",
    priority: "P1",
    portalUrl: "https://www.simplybusiness.com",
    enabled: true,
    coverageTypes: ["gl", "bop"],
  },
  {
    id: "progressive",
    name: "Progressive Commercial",
    slug: "progressive",
    priority: "P2",
    portalUrl: "https://www.progressivecommercial.com",
    enabled: true,
    coverageTypes: ["gl", "bop"],
  },
  {
    id: "coverwallet",
    name: "CoverWallet",
    slug: "coverwallet",
    priority: "P2",
    portalUrl: "https://www.coverwallet.com",
    enabled: true,
    coverageTypes: ["gl", "bop", "workers_comp"],
  },
];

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
