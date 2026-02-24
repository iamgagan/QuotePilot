// /quote/[id] — server component for the quote results page.
//
// Fetches the QuoteRun document from MongoDB by ID, serializes it to a plain
// JSON-safe object (Dates → ISO strings, ObjectIds → strings), and passes it
// to the QuoteResultsView client component for SSE subscription and rendering.
//
// force-dynamic prevents Next.js from caching or pre-rendering this page —
// it always needs a fresh database read for the current run state.

import { ObjectId } from "mongodb";
import { notFound } from "next/navigation";
import { getCollection } from "@/lib/db/mongodb";
import type { QuoteRun } from "@/types";
import { QuoteResultsView } from "@/components/dashboard/QuoteResultsView";
import type { SerializedQuoteRun } from "@/components/dashboard/QuoteResultsView";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return {
    title: `Quote ${id.slice(-6).toUpperCase()} | QuotePilot`,
    description: "Real-time commercial insurance quotes from top carriers.",
  };
}

export default async function QuoteResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Validate ObjectId format before querying MongoDB
  let objectId: ObjectId;
  try {
    objectId = new ObjectId(id);
  } catch {
    notFound();
  }

  // Fetch QuoteRun from MongoDB
  let run: QuoteRun | null = null;
  try {
    const quoteRuns = await getCollection<QuoteRun>("quoteRuns");
    run = await quoteRuns.findOne({ _id: objectId });
  } catch (err) {
    console.error("Failed to fetch QuoteRun:", err);
    notFound();
  }

  if (!run) {
    notFound();
  }

  // Serialize the MongoDB document to a plain JSON-safe object.
  // JSON.stringify → JSON.parse converts:
  //   ObjectId instances  → their hex string representation
  //   Date instances      → ISO 8601 strings
  // This is safe to pass across the Server→Client Component boundary.
  const serializedRun = JSON.parse(JSON.stringify(run)) as SerializedQuoteRun;

  return (
    <QuoteResultsView
      initialRun={serializedRun}
      quoteRunId={id}
    />
  );
}
