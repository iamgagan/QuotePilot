import { describe, it, expect } from "vitest";
import { normalizeHiscox } from "@/lib/carriers/normalizers/hiscox";
import { normalizeBiberk } from "@/lib/carriers/normalizers/biberk";

// ---------------------------------------------------------------------------
// Hiscox fixture shapes (based on mock fixture from fixtures.ts)
// ---------------------------------------------------------------------------

const hiscoxFixture = {
  carrier: "hiscox",
  monthlyPremium: 380.0,
  annualPremium: 4560.0,
  perOccurrenceLimit: 1000000,
  aggregateLimit: 2000000,
  deductible: 1000,
  includedCoverages: ["General Liability", "Products Liability"],
  exclusions: ["Professional Services"],
  quoteId: "HIS-MOCK-2024-001",
  validUntil: "2025-12-31",
};

// ---------------------------------------------------------------------------
// biBerk fixture shapes (based on mock fixture from fixtures.ts)
// ---------------------------------------------------------------------------

const biberkFixture = {
  carrier: "biberk",
  monthlyPremium: 520.0,
  annualPremium: 6240.0,
  perOccurrenceLimit: 1000000,
  aggregateLimit: 2000000,
  deductible: 500,
  includedCoverages: ["Bodily Injury Liability", "Property Damage Liability"],
  exclusions: ["Liquor Liability"],
  quoteId: "BIB-MOCK-2024-001",
  validUntil: "2025-12-31",
};

// ---------------------------------------------------------------------------
// normalizeHiscox tests
// ---------------------------------------------------------------------------

describe("normalizeHiscox", () => {
  it("extracts monthlyPremium and annualPremium from valid fixture", () => {
    const result = normalizeHiscox(hiscoxFixture);
    expect(result.monthlyPremium).toBe(380.0);
    expect(result.annualPremium).toBe(4560.0);
    expect(result.isPartial).toBe(false);
  });

  it("returns isPartial: true when monthlyPremium is null", () => {
    const result = normalizeHiscox({ annualPremium: 1000 });
    expect(result.monthlyPremium).toBeNull();
    expect(result.isPartial).toBe(true);
  });

  it("returns isPartial: true when annualPremium is null", () => {
    const result = normalizeHiscox({ monthlyPremium: 100 });
    expect(result.annualPremium).toBeNull();
    expect(result.isPartial).toBe(true);
  });

  it("handles string currency values", () => {
    const result = normalizeHiscox({
      monthlyPremium: "$380.00",
      annualPremium: "$4,560",
    });
    expect(result.monthlyPremium).toBe(380.0);
    expect(result.annualPremium).toBe(4560);
    expect(result.isPartial).toBe(false);
  });

  it("extracts includedCoverages as string array", () => {
    const result = normalizeHiscox({
      ...hiscoxFixture,
      includedCoverages: ["General Liability", "Products Liability"],
    });
    expect(result.includedCoverages).toEqual([
      "General Liability",
      "Products Liability",
    ]);
  });

  it("returns empty arrays for missing coverages", () => {
    const result = normalizeHiscox({});
    expect(result.includedCoverages).toEqual([]);
    expect(result.exclusions).toEqual([]);
  });

  it("sets coverageType to gl", () => {
    const result = normalizeHiscox(hiscoxFixture);
    expect(result.coverageType).toBe("gl");
  });

  it("extracts deductible and limits from fixture", () => {
    const result = normalizeHiscox(hiscoxFixture);
    expect(result.perOccurrenceLimit).toBe(1000000);
    expect(result.aggregateLimit).toBe(2000000);
    expect(result.deductible).toBe(1000);
  });

  it("parses validUntil as a Date from ISO string", () => {
    const result = normalizeHiscox(hiscoxFixture);
    expect(result.validUntil).toBeInstanceOf(Date);
  });

  it("returns undefined validUntil for missing or invalid date", () => {
    const result = normalizeHiscox({ ...hiscoxFixture, validUntil: "not-a-date" });
    expect(result.validUntil).toBeUndefined();
  });

  it("extracts quoteId when present", () => {
    const result = normalizeHiscox(hiscoxFixture);
    expect(result.quoteId).toBe("HIS-MOCK-2024-001");
  });

  it("returns undefined quoteId when missing", () => {
    const result = normalizeHiscox({});
    expect(result.quoteId).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// normalizeBiberk tests
// ---------------------------------------------------------------------------

describe("normalizeBiberk", () => {
  it("extracts monthlyPremium and annualPremium from valid fixture", () => {
    const result = normalizeBiberk(biberkFixture);
    expect(result.monthlyPremium).toBe(520.0);
    expect(result.annualPremium).toBe(6240.0);
    expect(result.isPartial).toBe(false);
  });

  it("returns isPartial: true when monthlyPremium is null", () => {
    const result = normalizeBiberk({ annualPremium: 1000 });
    expect(result.monthlyPremium).toBeNull();
    expect(result.isPartial).toBe(true);
  });

  it("handles string currency values", () => {
    const result = normalizeBiberk({
      monthlyPremium: "$520.00",
      annualPremium: "$6,240",
    });
    expect(result.monthlyPremium).toBe(520.0);
    expect(result.annualPremium).toBe(6240);
    expect(result.isPartial).toBe(false);
  });

  it("extracts deductible and limits from fixture", () => {
    const result = normalizeBiberk(biberkFixture);
    expect(result.perOccurrenceLimit).toBe(1000000);
    expect(result.aggregateLimit).toBe(2000000);
    expect(result.deductible).toBe(500);
  });

  it("sets coverageType to gl", () => {
    const result = normalizeBiberk(biberkFixture);
    expect(result.coverageType).toBe("gl");
  });

  it("returns empty arrays for missing coverages", () => {
    const result = normalizeBiberk({});
    expect(result.includedCoverages).toEqual([]);
    expect(result.exclusions).toEqual([]);
  });

  it("extracts includedCoverages as string array, filtering non-strings", () => {
    const result = normalizeBiberk({
      ...biberkFixture,
      includedCoverages: ["Bodily Injury Liability", 42, null, "Property Damage Liability"],
    });
    expect(result.includedCoverages).toEqual([
      "Bodily Injury Liability",
      "Property Damage Liability",
    ]);
  });

  it("parses validUntil as a Date from ISO string", () => {
    const result = normalizeBiberk(biberkFixture);
    expect(result.validUntil).toBeInstanceOf(Date);
  });

  it("extracts quoteId when present", () => {
    const result = normalizeBiberk(biberkFixture);
    expect(result.quoteId).toBe("BIB-MOCK-2024-001");
  });

  it("returns isPartial: true when both premiums are null (empty input)", () => {
    const result = normalizeBiberk({});
    expect(result.monthlyPremium).toBeNull();
    expect(result.annualPremium).toBeNull();
    expect(result.isPartial).toBe(true);
  });
});
