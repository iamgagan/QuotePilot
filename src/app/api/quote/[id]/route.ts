/**
 * GET /api/quote/[id] — Fetch a QuoteRun document by MongoDB ObjectId.
 *
 * Used by the results page to load initial state on mount and refresh.
 * Returns the full QuoteRun including carrierResults with status and quote data.
 *
 * Runtime: Node.js (NOT Edge) — MongoDB driver requires Node.js runtime.
 */

import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getCollection } from "@/lib/db/mongodb";
import type { QuoteRun } from "@/types";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // CRITICAL: params is a Promise in Next.js 15/16 — must await to get id
  const { id } = await params;

  try {
    // Validate ObjectId format — ObjectId constructor throws on invalid input
    const objectId = new ObjectId(id);

    const quoteRuns = await getCollection<QuoteRun>("quoteRuns");
    const quoteRun = await quoteRuns.findOne({ _id: objectId });

    if (!quoteRun) {
      return NextResponse.json(
        { error: "Quote run not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(quoteRun);
  } catch (err) {
    // ObjectId constructor throws BSONError for invalid IDs
    // Also catches unexpected DB errors
    const message = err instanceof Error ? err.message : "Invalid quote run ID";

    // Distinguish between invalid ID format vs unexpected errors
    if (message.includes("24 hex") || message.includes("BSONError") || message.includes("input must be")) {
      return NextResponse.json(
        { error: "Invalid quote run ID" },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: message }, { status: 400 });
  }
}
