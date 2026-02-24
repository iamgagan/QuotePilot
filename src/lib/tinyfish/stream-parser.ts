/**
 * SSE stream parser for TinyFish API responses.
 *
 * Reads a fetch() response body as a ReadableStream, buffers chunks into lines,
 * parses `data: ` prefixed JSON, and extracts the COMPLETE event.
 *
 * Critical: Do NOT JSON.parse raw chunks directly — chunks can split mid-line.
 * Always buffer across chunks and split on `\n` to prevent chunk-boundary bugs.
 */

import type { TinyFishEvent, TinyFishResult } from "./client";

/**
 * Parses an SSE response stream from TinyFish, calling onEvent for each event,
 * and resolving with the final TinyFishResult when a COMPLETE event arrives.
 *
 * @throws {Error & { type: "AGENT_FAILED" }} if stream ends without a COMPLETE event
 */
export async function parseSSEStream(
  response: Response,
  onEvent?: (event: TinyFishEvent) => void
): Promise<TinyFishResult> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  const rawEvents: TinyFishEvent[] = [];
  let buffer = "";
  let result: TinyFishResult | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    // Buffer and split on newlines — prevents chunk-boundary parsing bugs
    // where a single SSE line is split across two TCP chunks.
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    // Keep the last (potentially incomplete) line in the buffer
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;

      try {
        const event = JSON.parse(line.slice(6)) as TinyFishEvent;
        rawEvents.push(event);
        onEvent?.(event);

        if (event.type === "COMPLETE" && event.status === "COMPLETED") {
          result = {
            resultJson: event.resultJson ?? {},
            rawEvents,
          };
        }
      } catch {
        // Non-JSON SSE lines (comments, keep-alives, empty data) — skip silently
      }
    }
  }

  if (!result) {
    throw Object.assign(
      new Error("TinyFish agent completed but no COMPLETE event received"),
      { type: "AGENT_FAILED" }
    );
  }

  return result;
}
