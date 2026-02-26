import type { ObjectId } from "mongodb";

// ---- Type Unions ----

export type EntityType =
  | "llc"
  | "corporation"
  | "sole_proprietorship"
  | "partnership";

export type CoverageType =
  | "gl"
  | "bop"
  | "workers_comp"
  | "professional_liability"
  | "cyber";

export type QuoteRunStatus =
  | "pending"
  | "running"
  | "completed"
  | "partial"
  | "failed";

export type CarrierResultStatus =
  | "queued"
  | "running"
  | "extracting"
  | "completed"
  | "failed";

// ---- Core Interfaces ----

export interface BusinessProfile {
  _id?: ObjectId;
  userId?: ObjectId | null; // null in v1 (no auth)

  // Step 1: Business basics
  name: string; // "Mario's Pizza LLC"
  industry: string; // "Restaurant / Food Service"
  entityType: EntityType;
  zip: string; // "10001"
  state: string; // "NY" (derived from ZIP)
  city?: string; // "New York" (optional, used in goal templates)

  // Step 2: Business details
  annualRevenue: number; // 500000
  employeeCount: number; // 8
  yearsInBusiness: number; // 3
  hasClaimsHistory: boolean; // false

  // Step 3: Coverage selection
  coverageTypes: CoverageType[]; // ["gl", "bop"]

  createdAt: Date;
  updatedAt: Date;
}

export interface NormalizedQuote {
  // All financial/limit fields are nullable — carriers may omit them.
  // Returning null instead of 0 prevents silent ranking corruption:
  // a quote with monthlyPremium: 0 would rank #1 (cheapest), which is wrong.
  // The Phase 7 ranker skips null fields in scoring and marks the quote isPartial.
  monthlyPremium: number | null;
  annualPremium: number | null;
  coverageType: CoverageType;

  perOccurrenceLimit: number | null;
  aggregateLimit: number | null;
  deductible: number | null;

  includedCoverages: string[];
  exclusions: string[];

  quoteId?: string;
  validUntil?: Date;

  isPartial: boolean; // true when some fields could not be extracted
  score?: number; // Computed by ranker (0-100)
  rank?: number; // Position after ranking (1 = best)
}

export interface CarrierResult {
  carrierId: string; // "hartford"
  carrierName: string; // "The Hartford"
  status: CarrierResultStatus;

  quote?: NormalizedQuote; // Present when status is "completed"
  rawResponse?: Record<string, unknown>; // Raw JSON from TinyFish extraction
  error?: string; // Error message when status is "failed"
  retryCount: number;

  /** Live browser view URL from TinyFish STREAMING_URL event */
  streamingUrl?: string;
  /** Human-readable step description from TinyFish PROGRESS events */
  purpose?: string;

  startedAt: Date;
  completedAt?: Date;
  creditsUsed: number;
}

export interface QuoteRun {
  _id?: ObjectId;
  userId?: ObjectId | null;

  businessProfileId: ObjectId;
  business: BusinessProfile; // Denormalized snapshot at time of quote

  selectedCarriers: string[];
  carrierResults: CarrierResult[];

  status: QuoteRunStatus;
  creditsCost: number;

  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

export interface CreditLogEntry {
  _id?: ObjectId;
  quoteRunId: ObjectId;
  carrierId: string;
  creditsUsed: number;
  endpoint: "run" | "run-sse";
  timestamp: Date;
}
