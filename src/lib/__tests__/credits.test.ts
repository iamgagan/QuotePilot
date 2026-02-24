import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ObjectId } from "mongodb";

// --- Mock MongoDB getCollection ---
// Mock is hoisted before imports, so `credits.ts` receives the mock on load.
vi.mock("@/lib/db/mongodb", () => ({
  getCollection: vi.fn(),
}));

import { getCollection } from "@/lib/db/mongodb";
import {
  logCredit,
  getCreditSummary,
  checkPreflightBudget,
  CREDITS_PER_CALL,
} from "@/lib/credits";

const mockedGetCollection = vi.mocked(getCollection);

// Factory: returns a mock Collection with overridable methods
function makeMockCollection(overrides: Record<string, unknown> = {}) {
  return {
    insertOne: vi.fn().mockResolvedValue({ acknowledged: true, insertedId: "abc" }),
    aggregate: vi.fn().mockReturnValue({
      toArray: vi.fn().mockResolvedValue([]),
    }),
    ...overrides,
  };
}

describe("CREDITS_PER_CALL constant", () => {
  it("equals 10", () => {
    expect(CREDITS_PER_CALL).toBe(10);
  });
});

describe("logCredit()", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("inserts a CreditLogEntry into the creditLog collection", async () => {
    const mockCollection = makeMockCollection();
    mockedGetCollection.mockResolvedValue(mockCollection as never);

    const quoteRunId = { toString: () => "run-abc-123" } as unknown as ObjectId;
    await logCredit(quoteRunId, "hartford", 10, "run-sse");

    expect(mockedGetCollection).toHaveBeenCalledWith("creditLog");
    expect(mockCollection.insertOne).toHaveBeenCalledOnce();

    const insertedDoc = mockCollection.insertOne.mock.calls[0][0];
    expect(insertedDoc.quoteRunId).toBe(quoteRunId);
    expect(insertedDoc.carrierId).toBe("hartford");
    expect(insertedDoc.creditsUsed).toBe(10);
    expect(insertedDoc.endpoint).toBe("run-sse");
    expect(insertedDoc.timestamp).toBeInstanceOf(Date);
  });

  it("inserts a 0-credit entry for mock mode calls", async () => {
    const mockCollection = makeMockCollection();
    mockedGetCollection.mockResolvedValue(mockCollection as never);

    const quoteRunId = { toString: () => "run-mock-001" } as unknown as ObjectId;
    await logCredit(quoteRunId, "hartford", 0, "run");

    const insertedDoc = mockCollection.insertOne.mock.calls[0][0];
    expect(insertedDoc.creditsUsed).toBe(0);
    expect(insertedDoc.endpoint).toBe("run");
  });

  it("inserts with 'run' endpoint", async () => {
    const mockCollection = makeMockCollection();
    mockedGetCollection.mockResolvedValue(mockCollection as never);

    const quoteRunId = { toString: () => "run-xyz" } as unknown as ObjectId;
    await logCredit(quoteRunId, "hiscox", 10, "run");

    const insertedDoc = mockCollection.insertOne.mock.calls[0][0];
    expect(insertedDoc.endpoint).toBe("run");
    expect(insertedDoc.carrierId).toBe("hiscox");
  });
});

describe("getCreditSummary()", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset env var to default
    delete process.env.TINYFISH_CREDIT_BUDGET;
  });

  it("returns totalBudget=17500 and totalUsed=0 when log is empty", async () => {
    const mockCollection = makeMockCollection({
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([]),
      }),
    });
    mockedGetCollection.mockResolvedValue(mockCollection as never);

    const summary = await getCreditSummary();

    expect(summary.totalBudget).toBe(17500);
    expect(summary.totalUsed).toBe(0);
    expect(summary.remaining).toBe(17500);
  });

  it("sums credits correctly with multiple log entries", async () => {
    // Simulates $group result: 3 entries of 10 credits each = totalUsed: 30
    const mockCollection = makeMockCollection({
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([{ _id: null, totalUsed: 30 }]),
      }),
    });
    mockedGetCollection.mockResolvedValue(mockCollection as never);

    const summary = await getCreditSummary();

    expect(summary.totalBudget).toBe(17500);
    expect(summary.totalUsed).toBe(30);
    expect(summary.remaining).toBe(17470);
  });

  it("respects TINYFISH_CREDIT_BUDGET env override", async () => {
    process.env.TINYFISH_CREDIT_BUDGET = "500";

    const mockCollection = makeMockCollection({
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([{ _id: null, totalUsed: 50 }]),
      }),
    });
    mockedGetCollection.mockResolvedValue(mockCollection as never);

    const summary = await getCreditSummary();

    expect(summary.totalBudget).toBe(500);
    expect(summary.totalUsed).toBe(50);
    expect(summary.remaining).toBe(450);
  });

  it("uses $group aggregation pipeline (not a JS loop)", async () => {
    const mockToArray = vi.fn().mockResolvedValue([]);
    const mockAggregate = vi.fn().mockReturnValue({ toArray: mockToArray });
    const mockCollection = makeMockCollection({ aggregate: mockAggregate });
    mockedGetCollection.mockResolvedValue(mockCollection as never);

    await getCreditSummary();

    expect(mockAggregate).toHaveBeenCalledOnce();
    const pipeline = mockAggregate.mock.calls[0][0];
    // Expect a $group stage with $sum on creditsUsed
    expect(pipeline).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          $group: expect.objectContaining({
            totalUsed: expect.objectContaining({ $sum: "$creditsUsed" }),
          }),
        }),
      ])
    );
  });
});

describe("checkPreflightBudget()", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.TINYFISH_CREDIT_BUDGET;
  });

  it("resolves silently when budget is sufficient (17500 remaining, need 30)", async () => {
    const mockCollection = makeMockCollection({
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([]),
      }),
    });
    mockedGetCollection.mockResolvedValue(mockCollection as never);

    await expect(checkPreflightBudget(3)).resolves.toBeUndefined();
  });

  it("throws when remaining credits < needed (20 remaining, need 30)", async () => {
    // remaining = 17500 - 17480 = 20, need 3 * 10 = 30
    const mockCollection = makeMockCollection({
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([{ _id: null, totalUsed: 17480 }]),
      }),
    });
    mockedGetCollection.mockResolvedValue(mockCollection as never);

    await expect(checkPreflightBudget(3)).rejects.toThrow(
      "Insufficient credits: need 30, have 20 remaining"
    );
  });

  it("resolves when remaining equals needed exactly (10 remaining, need 10)", async () => {
    // remaining = 17500 - 17490 = 10, need 1 * 10 = 10
    const mockCollection = makeMockCollection({
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([{ _id: null, totalUsed: 17490 }]),
      }),
    });
    mockedGetCollection.mockResolvedValue(mockCollection as never);

    await expect(checkPreflightBudget(1)).resolves.toBeUndefined();
  });

  it("throws when remaining is 5 and need 10 (1 carrier)", async () => {
    // remaining = 17500 - 17495 = 5, need 1 * 10 = 10
    const mockCollection = makeMockCollection({
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([{ _id: null, totalUsed: 17495 }]),
      }),
    });
    mockedGetCollection.mockResolvedValue(mockCollection as never);

    await expect(checkPreflightBudget(1)).rejects.toThrow(
      "Insufficient credits: need 10, have 5 remaining"
    );
  });

  it("error message contains exact credits needed and remaining", async () => {
    const mockCollection = makeMockCollection({
      aggregate: vi.fn().mockReturnValue({
        toArray: vi.fn().mockResolvedValue([{ _id: null, totalUsed: 17450 }]),
      }),
    });
    mockedGetCollection.mockResolvedValue(mockCollection as never);

    // 17500 - 17450 = 50 remaining, 8 * 10 = 80 needed
    let thrownError: Error | null = null;
    try {
      await checkPreflightBudget(8);
    } catch (e) {
      thrownError = e as Error;
    }

    expect(thrownError).not.toBeNull();
    expect(thrownError!.message).toBe(
      "Insufficient credits: need 80, have 50 remaining"
    );
  });
});
