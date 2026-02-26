/**
 * POST /api/quote — Core orchestration endpoint for the QuotePilot pipeline.
 *
 * Creates a QuoteRun document in MongoDB and dispatches all selected carriers
 * in parallel via after() + Promise.allSettled. Returns 201 immediately with
 * quoteRunId so the client can navigate to /quote/[id] while agents run.
 *
 * Carrier execution pattern (per carrier):
 *   queued → running → [extracting] → completed | failed
 *
 * Retry policy: up to 3 retries with exponential backoff (2s, 4s, 8s ± 25% jitter).
 * Timeout: carriers exceeding maxDuration are terminated by Vercel.
 * Top-level QuoteRun status is computed ONCE after all carriers settle (not per-carrier
 * writes) to avoid last-write-wins race conditions with Promise.allSettled.
 *
 * CRITICAL: maxDuration=300 is required for after() to work on Vercel.
 * after() inherits the route's maxDuration. Without it, background agents
 * (60-300s) are killed by the default 10s serverless timeout.
 *
 * Runtime: Node.js (NOT Edge) — MongoDB driver requires Node.js runtime.
 */

import { after, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getCollection } from "@/lib/db/mongodb";
import { TinyFishClient } from "@/lib/tinyfish/client";
import { buildGoal, getStartUrl } from "@/lib/tinyfish/goals";
import { normalize } from "@/lib/carriers/normalizers";
import { getCarrierById } from "@/lib/carriers/registry";
import { withRetry } from "@/lib/retry";
import {
  logCredit,
  checkPreflightBudget,
  CREDITS_PER_CALL,
} from "@/lib/credits";
import type { QuoteRun, CarrierResult, BusinessProfile } from "@/types";

export const maxDuration = 300;

/**
 * Runs a single carrier agent with retry logic and updates MongoDB at each transition.
 *
 * Status lifecycle: queued → running → extracting → completed | failed
 * Retries up to maxRetries times on failure; each retry increments retryCount in DB.
 * On exhaustion, marks carrier as "failed" with the error message.
 *
 * @param carrierId - The carrier ID (e.g., "hartford", "hiscox", "biberk")
 * @param quoteRunId - MongoDB ObjectId of the parent QuoteRun document
 * @param business - BusinessProfile to pass to the goal template builder
 * @param client - Shared TinyFishClient instance (mock-mode flag set at run level)
 * @param isMockMode - Whether mock mode is active (determines credit logging amount)
 * @param maxRetries - Maximum retry attempts (default: 3)
 */
async function runCarrierWithRetry(
  carrierId: string,
  quoteRunId: ObjectId,
  business: BusinessProfile,
  client: TinyFishClient,
  isMockMode: boolean,
  maxRetries = 3
): Promise<void> {

  try {
    await withRetry(
      async () => {
        const freshQuoteRuns =
          await getCollection<Omit<QuoteRun, "_id">>("quoteRuns");

        // Resolve carrier metadata from registry for portalUrl
        const carrier = await getCarrierById(carrierId);

        // Build the natural-language goal for this carrier
        const goal = buildGoal(carrierId, business);

        // Use direct quote page URL if available (saves 10-30s of navigation)
        const startUrl =
          getStartUrl(carrierId) ?? carrier?.portalUrl ?? "";

        // biBerk/Thimble/Next Insurance have long forms (70+ fields) — need 11 min vs default 5 min
        const carrierTimeout =
          carrierId === "biberk" || carrierId === "thimble" || carrierId === "next-insurance"
            ? 11 * 60 * 1000 : undefined;

        // Track whether we've already saved the streamingUrl (only need once)
        let streamingUrlSaved = false;
        // Debounce purpose writes — avoid write storms from rapid PROGRESS events
        let lastPurposeWriteTime = 0;
        const PURPOSE_WRITE_INTERVAL_MS = 3000; // At most one purpose write per 3s

        // Run the TinyFish agent (SSE streaming, real or mock)
        const result = await client.runSSE(
          {
            url: startUrl,
            goal,
            carrierId,
            browser_profile: "stealth",
            timeout: carrierTimeout,
          },
          (event) => {
            // Capture streamingUrl from STREAMING_URL event (write once)
            if (event.streamingUrl && !streamingUrlSaved) {
              streamingUrlSaved = true;
              freshQuoteRuns.updateOne(
                { _id: quoteRunId },
                {
                  $set: {
                    "carrierResults.$[elem].streamingUrl": event.streamingUrl,
                    updatedAt: new Date(),
                  },
                },
                { arrayFilters: [{ "elem.carrierId": carrierId }] }
              );
            }

            // Capture purpose from PROGRESS events (debounced to avoid write storms)
            if (event.purpose) {
              const now = Date.now();
              if (now - lastPurposeWriteTime >= PURPOSE_WRITE_INTERVAL_MS) {
                lastPurposeWriteTime = now;
                freshQuoteRuns.updateOne(
                  { _id: quoteRunId },
                  {
                    $set: {
                      "carrierResults.$[elem].purpose": event.purpose,
                      updatedAt: new Date(),
                    },
                  },
                  { arrayFilters: [{ "elem.carrierId": carrierId }] }
                );
              }
            }
          }
        );

        // Brief delay so "extracting" state is visible in the UI
        await new Promise<void>((r) => setTimeout(r, 1000));

        // Transition: running → extracting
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

        // Normalize raw TinyFish JSON to canonical NormalizedQuote shape
        const normalizedQuote = normalize(carrierId, result.resultJson);

        // Log credit usage (0 in mock mode, CREDITS_PER_CALL in live mode)
        const creditsUsed = isMockMode ? 0 : CREDITS_PER_CALL;
        await logCredit(quoteRunId, carrierId, creditsUsed, "run-sse");

        // Transition: extracting → completed, store quote
        await freshQuoteRuns.updateOne(
          { _id: quoteRunId },
          {
            $set: {
              "carrierResults.$[elem].status": "completed",
              "carrierResults.$[elem].quote": normalizedQuote,
              "carrierResults.$[elem].rawResponse": result.resultJson,
              "carrierResults.$[elem].completedAt": new Date(),
              "carrierResults.$[elem].creditsUsed": creditsUsed,
              updatedAt: new Date(),
            },
          },
          { arrayFilters: [{ "elem.carrierId": carrierId }] }
        );
      },
      {
        maxRetries,
        onRetry: async (attempt) => {
          // Increment retryCount in DB and reset status to "running" for this attempt
          const freshQuoteRuns =
            await getCollection<Omit<QuoteRun, "_id">>("quoteRuns");
          await freshQuoteRuns.updateOne(
            { _id: quoteRunId },
            {
              $set: {
                "carrierResults.$[elem].status": "running",
                "carrierResults.$[elem].retryCount": attempt,
                updatedAt: new Date(),
              },
            },
            { arrayFilters: [{ "elem.carrierId": carrierId }] }
          );
        },
      }
    );
  } catch (err) {
    // All retries exhausted — mark carrier as failed
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    const freshQuoteRuns =
      await getCollection<Omit<QuoteRun, "_id">>("quoteRuns");
    await freshQuoteRuns.updateOne(
      { _id: quoteRunId },
      {
        $set: {
          "carrierResults.$[elem].status": "failed",
          "carrierResults.$[elem].error": errorMessage,
          "carrierResults.$[elem].completedAt": new Date(),
          updatedAt: new Date(),
        },
      },
      { arrayFilters: [{ "elem.carrierId": carrierId }] }
    );
  }
}

export async function POST(request: Request) {
  // Parse request body
  let body: {
    business: Omit<BusinessProfile, "_id" | "userId" | "createdAt" | "updatedAt">;
    carriers: string[];
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { business, carriers } = body;

  // Pass through all selected carriers (Phase 6+ supports all P0 carriers)
  const selectedCarriers = carriers ?? [];

  if (selectedCarriers.length === 0) {
    return NextResponse.json(
      { error: "At least one carrier must be selected" },
      { status: 400 }
    );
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
    const businessProfiles =
      await getCollection<Omit<BusinessProfile, "_id">>("businessProfiles");
    const profileResult = await businessProfiles.insertOne(businessProfile);
    const businessProfileId = profileResult.insertedId;

    // Build carrier results — all start as "queued", display names from registry
    const carrierResultsInit: CarrierResult[] = await Promise.all(
      selectedCarriers.map(async (carrierId) => {
        const carrier = await getCarrierById(carrierId);
        return {
          carrierId,
          carrierName: carrier?.name ?? carrierId,
          status: "queued" as const,
          retryCount: 0,
          startedAt: now,
          creditsUsed: 0,
        };
      })
    );

    // Create QuoteRun document
    const quoteRunDoc: Omit<QuoteRun, "_id"> = {
      userId: null,
      businessProfileId,
      business: { ...businessProfile, _id: businessProfileId },
      selectedCarriers,
      carrierResults: carrierResultsInit,
      status: "pending",
      creditsCost: 0,
      createdAt: now,
      updatedAt: now,
    };

    const quoteRuns = await getCollection<Omit<QuoteRun, "_id">>("quoteRuns");
    const quoteRunResult = await quoteRuns.insertOne(quoteRunDoc);
    const quoteRunId = quoteRunResult.insertedId;

    // Dispatch all carriers in parallel via after().
    // after() keeps the Vercel function alive past the HTTP response, up to maxDuration.
    // Promise.allSettled ensures ALL carriers complete (or fail) regardless of individual errors.
    after(async () => {
      // Single TinyFishClient instance shared across all carriers — consistent mock mode
      const isMockMode = process.env.TINYFISH_MOCK_MODE === "true";
      const client = new TinyFishClient(
        process.env.TINYFISH_API_KEY ?? "",
        isMockMode
      );

      // Fan out: transition each carrier queued → running, then execute in parallel
      await Promise.allSettled(
        selectedCarriers.map(async (carrierId) => {
          const freshQuoteRuns =
            await getCollection<Omit<QuoteRun, "_id">>("quoteRuns");

          // Transition: queued → running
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

          // Execute carrier agent with retry logic
          await runCarrierWithRetry(
            carrierId,
            quoteRunId,
            businessProfile as BusinessProfile,
            client,
            isMockMode
          );
        })
      );

      // Compute top-level QuoteRun status ONCE after all carriers settle.
      // This avoids the last-write-wins race condition where multiple concurrent
      // carrier completions overwrite each other's status field.
      const finalQuoteRuns =
        await getCollection<Omit<QuoteRun, "_id">>("quoteRuns");
      const finalRun = await finalQuoteRuns.findOne({ _id: quoteRunId });

      if (finalRun) {
        const results = finalRun.carrierResults;
        const anyCompleted = results.some((r) => r.status === "completed");
        const allFailed = results.every((r) => r.status === "failed");

        const finalStatus = allFailed ? "failed" : anyCompleted ? "completed" : "failed";

        await finalQuoteRuns.updateOne(
          { _id: quoteRunId },
          {
            $set: {
              status: finalStatus,
              completedAt: new Date(),
              updatedAt: new Date(),
            },
          }
        );
      }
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
