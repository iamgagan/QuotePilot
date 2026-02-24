/**
 * POST /api/quote — Core orchestration endpoint for the QuotePilot pipeline.
 *
 * Creates a QuoteRun document in MongoDB and dispatches the Hartford TinyFish
 * agent in the background via after(). Returns 201 with quoteRunId immediately
 * so the client can navigate to the results page without waiting for agent completion.
 *
 * CRITICAL: maxDuration=300 is required for after() to work on Vercel.
 * after() inherits the route's maxDuration. Without it, the background Hartford
 * agent (60-300s) is killed by the default 10s serverless timeout.
 *
 * Runtime: Node.js (NOT Edge) — MongoDB driver requires Node.js runtime.
 */

import { after, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getCollection } from "@/lib/db/mongodb";
import { TinyFishClient } from "@/lib/tinyfish/client";
import { buildGoal } from "@/lib/tinyfish/goals";
import { normalizeHartford } from "@/lib/carriers/normalizers/hartford";
import {
  logCredit,
  checkPreflightBudget,
  CREDITS_PER_CALL,
} from "@/lib/credits";
import type { QuoteRun, CarrierResult, BusinessProfile } from "@/types";

export const maxDuration = 300;

// Carrier display name lookup — Phase 6 switches to registry lookup
const CARRIER_NAMES: Record<string, string> = {
  hartford: "The Hartford",
};

export async function POST(request: Request) {
  // Parse request body
  let body: { business: Omit<BusinessProfile, "_id" | "userId" | "createdAt" | "updatedAt">; carriers: string[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { business, carriers } = body;

  // Phase 4: filter to only Hartford (other carriers unsupported until Phase 5/6)
  const selectedCarriers = (carriers ?? []).filter((c) => c === "hartford");

  if (selectedCarriers.length === 0) {
    // Fallback: if no supported carriers selected, default to Hartford
    selectedCarriers.push("hartford");
  }

  try {
    // Pre-flight budget gate — throws if insufficient credits
    await checkPreflightBudget(selectedCarriers.length);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Insufficient credits";
    return NextResponse.json({ error: message }, { status: 402 });
  }

  try {
    const now = new Date();

    // Build BusinessProfile with timestamps
    const businessProfile: Omit<BusinessProfile, "_id"> = {
      ...business,
      userId: null,
      createdAt: now,
      updatedAt: now,
    };

    // Insert business profile into MongoDB
    const businessProfiles = await getCollection<Omit<BusinessProfile, "_id">>("businessProfiles");
    const profileResult = await businessProfiles.insertOne(businessProfile);
    const businessProfileId = profileResult.insertedId;

    // Build carrier results array — all start as "queued"
    const carrierResults: CarrierResult[] = selectedCarriers.map((carrierId) => ({
      carrierId,
      carrierName: CARRIER_NAMES[carrierId] ?? carrierId,
      status: "queued",
      retryCount: 0,
      startedAt: now,
      creditsUsed: 0,
    }));

    // Create QuoteRun document
    const quoteRunDoc: Omit<QuoteRun, "_id"> = {
      userId: null,
      businessProfileId,
      business: { ...businessProfile, _id: businessProfileId },
      selectedCarriers,
      carrierResults,
      status: "pending",
      creditsCost: 0,
      createdAt: now,
      updatedAt: now,
    };

    const quoteRuns = await getCollection<Omit<QuoteRun, "_id">>("quoteRuns");
    const quoteRunResult = await quoteRuns.insertOne(quoteRunDoc);
    const quoteRunId = quoteRunResult.insertedId;

    // Dispatch Hartford agent in the background via after().
    // after() keeps the Vercel function alive past the HTTP response, up to maxDuration.
    // This lets us return 201 immediately while the 60-300s agent runs.
    after(async () => {
      await Promise.all(
        selectedCarriers.map(async (carrierId) => {
          const freshQuoteRuns = await getCollection<Omit<QuoteRun, "_id">>("quoteRuns");

          // Transition: queued -> running
          await freshQuoteRuns.updateOne(
            { _id: quoteRunId },
            {
              $set: {
                "carrierResults.$[elem].status": "running",
                updatedAt: new Date(),
              },
            },
            { arrayFilters: [{ "elem.carrierId": carrierId }] }
          );

          try {
            const isMockMode = process.env.TINYFISH_MOCK_MODE === "true";
            const client = new TinyFishClient(
              process.env.TINYFISH_API_KEY ?? "",
              isMockMode
            );

            const goal = buildGoal(carrierId, businessProfile as BusinessProfile);

            // Run the TinyFish agent (SSE streaming)
            const result = await client.runSSE({
              url: "https://www.thehartford.com/business-insurance",
              goal,
              carrierId,
            });

            // Brief delay to allow "extracting" state to be visible in the UI
            await new Promise((resolve) => setTimeout(resolve, 1000));

            // Transition: running -> extracting
            await freshQuoteRuns.updateOne(
              { _id: quoteRunId },
              {
                $set: {
                  "carrierResults.$[elem].status": "extracting",
                  updatedAt: new Date(),
                },
              },
              { arrayFilters: [{ "elem.carrierId": carrierId }] }
            );

            // Normalize the raw response
            const normalizedQuote = normalizeHartford(result.resultJson);

            // Log credit usage
            const creditsUsed = isMockMode ? 0 : CREDITS_PER_CALL;
            await logCredit(quoteRunId, carrierId, creditsUsed, "run-sse");

            // Transition: extracting -> completed, store quote
            await freshQuoteRuns.updateOne(
              { _id: quoteRunId },
              {
                $set: {
                  "carrierResults.$[elem].status": "completed",
                  "carrierResults.$[elem].quote": normalizedQuote,
                  "carrierResults.$[elem].rawResponse": result.resultJson,
                  "carrierResults.$[elem].completedAt": new Date(),
                  "carrierResults.$[elem].creditsUsed": creditsUsed,
                  status: "completed",
                  completedAt: new Date(),
                  updatedAt: new Date(),
                },
              },
              { arrayFilters: [{ "elem.carrierId": carrierId }] }
            );
          } catch (err) {
            // Carrier failed — mark as failed, update QuoteRun status
            const errorMessage =
              err instanceof Error ? err.message : "Unknown error";

            await freshQuoteRuns.updateOne(
              { _id: quoteRunId },
              {
                $set: {
                  "carrierResults.$[elem].status": "failed",
                  "carrierResults.$[elem].error": errorMessage,
                  "carrierResults.$[elem].completedAt": new Date(),
                  status: "failed",
                  updatedAt: new Date(),
                },
              },
              { arrayFilters: [{ "elem.carrierId": carrierId }] }
            );
          }
        })
      );
    });

    return NextResponse.json(
      {
        quoteRunId: quoteRunId.toString(),
        status: "pending",
        carrierCount: selectedCarriers.length,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
