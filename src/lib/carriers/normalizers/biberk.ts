/**
 * biBerk normalizer — maps raw TinyFish JSON response to NormalizedQuote.
 *
 * biBerk is a Phase 6 carrier (P0). The goal template forces the same JSON schema
 * output from TinyFish for all carriers, so the normalizer logic mirrors Hartford's
 * exactly — only the coverageType constant and comments differ.
 *
 * Defensive extraction: all financial fields use extractNumber() which returns
 * null (not 0 or NaN) when the field is missing or unparseable. This prevents
 * silent ranking corruption: a quote with monthlyPremium: 0 would rank #1 (cheapest)
 * when it should be marked as partial/invalid.
 */

import type { NormalizedQuote } from "@/types";

/**
 * Defensively extracts a number from an unknown value.
 *
 * - If value is already a finite number, returns it directly
 * - If value is a string, attempts parseFloat after stripping currency symbols,
 *   commas, and whitespace — returns the number if valid
 * - Otherwise returns null
 *
 * Never returns NaN, 0, or undefined for missing/invalid data.
 */
function extractNumber(val: unknown): number | null {
  if (typeof val === "number" && !isNaN(val) && isFinite(val)) {
    return val;
  }
  if (typeof val === "string") {
    // Strip currency symbols, commas, whitespace before parsing
    const cleaned = val.replace(/[$,\s]/g, "");
    const parsed = parseFloat(cleaned);
    return !isNaN(parsed) && isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Maps raw TinyFish JSON (from biBerk) to a NormalizedQuote.
 *
 * isPartial is set to true when monthlyPremium or annualPremium is null —
 * these are the must-extract fields per the biBerk goal template.
 *
 * @param raw - Raw resultJson from TinyFish COMPLETE event
 */
export function normalizeBiberk(
  raw: Record<string, unknown>
): NormalizedQuote {
  const monthlyPremium = extractNumber(raw.monthlyPremium);
  const annualPremium = extractNumber(raw.annualPremium);

  // Safely extract string arrays — only keep actual string elements
  const includedCoverages = Array.isArray(raw.includedCoverages)
    ? (raw.includedCoverages as unknown[]).filter(
        (item): item is string => typeof item === "string"
      )
    : [];

  const exclusions = Array.isArray(raw.exclusions)
    ? (raw.exclusions as unknown[]).filter(
        (item): item is string => typeof item === "string"
      )
    : [];

  // Parse validUntil as Date — only accept valid ISO date strings
  let validUntil: Date | undefined;
  if (typeof raw.validUntil === "string" && raw.validUntil.length > 0) {
    const parsed = new Date(raw.validUntil);
    if (!isNaN(parsed.getTime())) {
      validUntil = parsed;
    }
  }

  const quoteId =
    typeof raw.quoteId === "string" && raw.quoteId.length > 0
      ? raw.quoteId
      : undefined;

  // isPartial: true when the must-extract fields (monthlyPremium, annualPremium) are null
  const isPartial = monthlyPremium === null || annualPremium === null;

  return {
    monthlyPremium,
    annualPremium,
    coverageType: "gl", // biBerk Phase 6 is General Liability only
    perOccurrenceLimit: extractNumber(raw.perOccurrenceLimit),
    aggregateLimit: extractNumber(raw.aggregateLimit),
    deductible: extractNumber(raw.deductible),
    includedCoverages,
    exclusions,
    quoteId,
    validUntil,
    isPartial,
  };
}
