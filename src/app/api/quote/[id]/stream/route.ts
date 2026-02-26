// SSE streaming route for real-time carrier quote updates.
// Polls MongoDB every 1.5s, detects carrier status changes, and pushes
// named SSE events to the client until all carriers reach a terminal state.
//
// IMPORTANT runtime config:
//   - Node.js runtime: MongoDB driver is incompatible with Edge Runtime
//   - maxDuration=300: Agent execution can take up to 5 minutes
//   - force-dynamic: Prevents Next.js from caching the GET response
//   - X-Accel-Buffering: no: Prevents Nginx/Vercel proxy from buffering events

import { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { getCollection } from "@/lib/db/mongodb";
import type { QuoteRun } from "@/types";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // Validate ObjectId format before hitting MongoDB
  let quoteRunId: ObjectId;
  try {
    quoteRunId = new ObjectId(id);
  } catch {
    return new Response(JSON.stringify({ error: "Invalid quote run ID" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  let closed = false;

  // Detect client disconnect to stop polling promptly
  request.signal.addEventListener("abort", () => {
    closed = true;
  });

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();

      // Helper: enqueue a named SSE event as UTF-8 bytes
      const enqueue = (event: string, data: unknown) => {
        if (closed) return;
        controller.enqueue(
          encoder.encode(
            `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
          )
        );
      };

      // Keepalive: push an SSE comment every 15s to prevent proxy/load-balancer
      // from closing idle connections before carriers complete.
      const keepaliveInterval = setInterval(() => {
        if (closed) {
          clearInterval(keepaliveInterval);
          return;
        }
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          // Controller may be closed; swallow the error
        }
      }, 15_000);

      // Track last known carrier statuses and purposes to detect changes between polls
      const lastKnownStatuses: Record<string, string> = {};
      const lastKnownPurposes: Record<string, string> = {};
      const lastKnownStreamingUrls: Record<string, string> = {};

      try {
        const quoteRuns = await getCollection<QuoteRun>("quoteRuns");

        while (!closed) {
          const run = await quoteRuns.findOne({ _id: quoteRunId });

          if (!run) {
            enqueue("error", { message: "Quote run not found" });
            break;
          }

          // Diff carrier statuses and push events only on changes
          for (const result of run.carrierResults) {
            // Push streamingUrl as soon as it appears (once per carrier)
            if (
              result.streamingUrl &&
              result.streamingUrl !== lastKnownStreamingUrls[result.carrierId]
            ) {
              lastKnownStreamingUrls[result.carrierId] = result.streamingUrl;
              enqueue("streaming_url", {
                carrierId: result.carrierId,
                streamingUrl: result.streamingUrl,
              });
            }

            // Push purpose updates when they change
            if (
              result.purpose &&
              result.purpose !== lastKnownPurposes[result.carrierId]
            ) {
              lastKnownPurposes[result.carrierId] = result.purpose;
              enqueue("progress", {
                carrierId: result.carrierId,
                purpose: result.purpose,
              });
            }

            const prev = lastKnownStatuses[result.carrierId];
            if (result.status === prev) continue;

            lastKnownStatuses[result.carrierId] = result.status;

            if (result.status === "completed" && result.quote) {
              enqueue("quote", {
                carrierId: result.carrierId,
                status: "completed",
                quote: result.quote,
                creditsUsed: result.creditsUsed,
              });
            } else if (result.status === "failed") {
              enqueue("error", {
                carrierId: result.carrierId,
                status: "failed",
                error: result.error,
                retryCount: result.retryCount,
              });
            } else {
              enqueue("status", {
                carrierId: result.carrierId,
                status: result.status,
                retryCount: result.retryCount,
              });
            }
          }

          // Check if all carriers have reached a terminal state
          const allTerminal = run.carrierResults.every(
            (r) => r.status === "completed" || r.status === "failed"
          );
          const runDone =
            run.status === "completed" || run.status === "failed";

          if (allTerminal || runDone) {
            const completed = run.carrierResults.filter(
              (r) => r.status === "completed"
            ).length;
            const failed = run.carrierResults.filter(
              (r) => r.status === "failed"
            ).length;

            enqueue("complete", {
              quoteRunId: id,
              completed,
              failed,
              totalCarriers: run.carrierResults.length,
            });
            break;
          }

          // Wait 1.5s before next poll
          await new Promise<void>((resolve) => setTimeout(resolve, 1500));
        }
      } finally {
        clearInterval(keepaliveInterval);
        if (!closed) {
          try {
            controller.close();
          } catch {
            // Already closed; swallow
          }
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
