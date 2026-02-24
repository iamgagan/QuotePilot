/**
 * Mock fixture data for all 8 carriers.
 *
 * Realistic quote data for Mario's Pizza LLC test business:
 *   - Restaurant / Food Service, NYC (10001)
 *   - $500K annual revenue, 8 employees
 *   - 3 years in business, no claims history
 *
 * Used exclusively in TINYFISH_MOCK_MODE to return plausible quote data
 * without making real TinyFish API calls (and burning API credits).
 *
 * Note: Premium values are synthetic estimates for testing purposes.
 * Real quotes from carriers will differ based on actual underwriting.
 */

// Calculate validUntil 30 days from now at runtime
function validUntilDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().split("T")[0]; // "YYYY-MM-DD"
}

export const CARRIER_FIXTURES: Record<string, Record<string, unknown>> = {
  hartford: {
    carrier: "hartford",
    monthlyPremium: 124.5,
    annualPremium: 1494.0,
    perOccurrenceLimit: 1000000,
    aggregateLimit: 2000000,
    deductible: 500,
    includedCoverages: [
      "Bodily Injury and Property Damage",
      "Personal and Advertising Injury",
      "Medical Payments",
      "Products-Completed Operations",
    ],
    exclusions: [
      "Intentional Acts",
      "Professional Liability",
      "Workers Compensation",
    ],
    quoteId: "HIG-MOCK-2024-001",
    validUntil: validUntilDate(),
  },

  hiscox: {
    carrier: "hiscox",
    monthlyPremium: 98.0,
    annualPremium: 1176.0,
    perOccurrenceLimit: 1000000,
    aggregateLimit: 2000000,
    deductible: 1000,
    includedCoverages: [
      "General Liability",
      "Products Liability",
      "Completed Operations",
      "Advertising Injury",
    ],
    exclusions: [
      "Professional Services",
      "Cyber Liability",
      "Employment Practices",
    ],
    quoteId: "HIS-MOCK-2024-001",
    validUntil: validUntilDate(),
  },

  biberk: {
    carrier: "biberk",
    monthlyPremium: 87.0,
    annualPremium: 1044.0,
    perOccurrenceLimit: 1000000,
    aggregateLimit: 2000000,
    deductible: 500,
    includedCoverages: [
      "Bodily Injury Liability",
      "Property Damage Liability",
      "Personal Injury",
      "Products and Completed Operations",
    ],
    exclusions: ["Liquor Liability", "Workers Compensation", "Auto Liability"],
    quoteId: "BIB-MOCK-2024-001",
    validUntil: validUntilDate(),
  },

  "next-insurance": {
    carrier: "next-insurance",
    monthlyPremium: 112.0,
    annualPremium: 1344.0,
    perOccurrenceLimit: 1000000,
    aggregateLimit: 2000000,
    deductible: 500,
    includedCoverages: [
      "General Liability",
      "Damage to Rented Premises",
      "Medical Expenses",
      "Products-Completed Operations",
    ],
    exclusions: [
      "Pollution Liability",
      "Aircraft/Auto/Watercraft",
      "Professional Services",
    ],
    quoteId: "NXT-MOCK-2024-001",
    validUntil: validUntilDate(),
  },

  thimble: {
    carrier: "thimble",
    monthlyPremium: 95.0,
    annualPremium: 1140.0,
    perOccurrenceLimit: 1000000,
    aggregateLimit: 1000000,
    deductible: 250,
    includedCoverages: [
      "Bodily Injury",
      "Property Damage",
      "Personal and Advertising Injury",
    ],
    exclusions: [
      "Liquor Liability",
      "Employment-Related Practices",
      "Workers Compensation",
      "Professional Liability",
    ],
    quoteId: "THM-MOCK-2024-001",
    validUntil: validUntilDate(),
  },

  "simply-business": {
    carrier: "simply-business",
    monthlyPremium: 105.0,
    annualPremium: 1260.0,
    perOccurrenceLimit: 1000000,
    aggregateLimit: 2000000,
    deductible: 500,
    includedCoverages: [
      "General Liability",
      "Products Liability",
      "Personal Injury",
      "Medical Payments to Others",
    ],
    exclusions: [
      "Professional Advice",
      "Intentional Damage",
      "Contractual Liability",
    ],
    quoteId: "SB-MOCK-2024-001",
    validUntil: validUntilDate(),
  },

  progressive: {
    carrier: "progressive",
    monthlyPremium: 132.0,
    annualPremium: 1584.0,
    perOccurrenceLimit: 1000000,
    aggregateLimit: 2000000,
    deductible: 1000,
    includedCoverages: [
      "Bodily Injury and Property Damage",
      "Personal and Advertising Injury",
      "Products-Completed Operations",
      "Fire Legal Liability",
    ],
    exclusions: [
      "Workers Compensation",
      "Professional Services",
      "Liquor Liability",
    ],
    quoteId: "PRG-MOCK-2024-001",
    validUntil: validUntilDate(),
  },

  coverwallet: {
    carrier: "coverwallet",
    monthlyPremium: 119.0,
    annualPremium: 1428.0,
    perOccurrenceLimit: 1000000,
    aggregateLimit: 2000000,
    deductible: 500,
    includedCoverages: [
      "General Liability",
      "Products and Completed Operations",
      "Personal and Advertising Injury",
      "Medical Expenses",
    ],
    exclusions: [
      "Cyber Liability",
      "Employment Practices",
      "Auto Liability",
    ],
    quoteId: "CW-MOCK-2024-001",
    validUntil: validUntilDate(),
  },
};

/**
 * Returns mock fixture data for the given carrier ID.
 *
 * @throws {Error} if no fixture exists for the carrier ID
 */
export function getMockFixture(carrierId: string): Record<string, unknown> {
  const fixture = CARRIER_FIXTURES[carrierId];
  if (!fixture) {
    throw new Error(
      `No mock fixture for carrier: "${carrierId}". ` +
        `Available carriers: ${Object.keys(CARRIER_FIXTURES).join(", ")}`
    );
  }
  return fixture;
}
