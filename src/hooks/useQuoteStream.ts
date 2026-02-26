"use client";

// useQuoteStream — React hook for real-time carrier quote streaming.
//
// Opens an EventSource to /api/quote/[id]/stream and listens for named SSE
// events (status, quote, error, complete). State is initialized from an
// optional server-fetched QuoteRun so page refreshes render existing quotes
// immediately before SSE catches up.
//
// IMPORTANT: Named SSE events MUST use addEventListener — they are never
// delivered to onmessage. The "error" event from EventSource also fires for
// connection errors (no data), so we guard against that before parsing.
//
// Phase 5 additions:
//   - timelineEvents: TimelineEvent[] — accumulates status changes with dedup
//   - runStartedAt / carrierNameMap — props for elapsed calculation and display names
//   - Pre-populates timeline from initialRun.carrierResults on page refresh
//   - Reconnect re-sync: on SSE connection error, fetches fresh state from GET /api/quote/[id]

import { useEffect, useRef, useState } from "react";
import type { NormalizedQuote } from "@/types";

// ---- Local types ----

/** Serialized QuoteRun safe for passing from Server Component to Client Component.
 *  Dates become strings and ObjectIds become strings during JSON serialization. */
export interface QuoteRunClientData {
  status: string;
  carrierResults: Array<{
    carrierId: string;
    carrierName?: string;    // display name for timeline entries
    status: string;
    quote?: NormalizedQuote;
    error?: string;
    creditsUsed: number;
    completedAt?: string;   // ISO string — used for timeline elapsed on page refresh
  }>;
}

/** A single entry in the streaming timeline — one status transition per carrier.
 *  Keyed by `${carrierId}-${status}` to enable deduplication on SSE reconnect. */
export interface TimelineEvent {
  /** Dedup key: `${carrierId}-${status}` */
  id: string;
  carrierId: string;
  carrierName: string;
  /** Status label: "queued" | "running" | "extracting" | "completed" | "failed" */
  status: string;
  /** Seconds elapsed since run start when this event was emitted */
  elapsedSeconds: number;
  /** Present on "completed" events */
  quote?: NormalizedQuote;
}

/** Payload shape for each SSE event emitted by /api/quote/[id]/stream */
interface StreamEvent {
  carrierId?: string;
  status?: string;
  quote?: NormalizedQuote;
  error?: string;
  creditsUsed?: number;
  completed?: number;
  failed?: number;
  totalCarriers?: number;
  message?: string;
  retryCount?: number;
}

/** Return type of useQuoteStream */
export interface UseQuoteStreamResult {
  /** Latest known status for each carrier, keyed by carrierId */
  carrierStatuses: Record<string, string>;
  /** Received quotes keyed by carrierId */
  quoteData: Record<string, NormalizedQuote>;
  /** True once "complete" event received or initialRun is already terminal */
  isComplete: boolean;
  /** Error messages keyed by carrierId (connection errors not included) */
  errors: Record<string, string>;
  /** Credits consumed keyed by carrierId */
  credits: Record<string, number>;
  /** Accumulated timeline events (one per carrier status transition, deduped) */
  timelineEvents: TimelineEvent[];
  /** Current retry attempt number for each carrier (present only while retrying) */
  retryCounts: Record<string, number>;
  /** Live browser streaming URLs keyed by carrierId (from TinyFish streaming_url events) */
  streamingUrls: Record<string, string>;
  /** Latest agent purpose/action text keyed by carrierId (from progress events) */
  purposes: Record<string, string>;
}

// ---- Helper: build initial state from server-fetched QuoteRun ----

function buildInitialState(
  initialRun?: QuoteRunClientData | null,
  runStartedAt?: string,
  carrierNameMap?: Record<string, string>
): {
  carrierStatuses: Record<string, string>;
  quoteData: Record<string, NormalizedQuote>;
  isComplete: boolean;
  errors: Record<string, string>;
  timelineEvents: TimelineEvent[];
} {
  if (!initialRun) {
    return {
      carrierStatuses: {},
      quoteData: {},
      isComplete: false,
      errors: {},
      timelineEvents: [],
    };
  }

  const carrierStatuses: Record<string, string> = {};
  const quoteData: Record<string, NormalizedQuote> = {};
  const errors: Record<string, string> = {};

  for (const r of initialRun.carrierResults) {
    carrierStatuses[r.carrierId] = r.status;
    if (r.quote) {
      quoteData[r.carrierId] = r.quote;
    }
    if (r.status === "failed" && r.error) {
      errors[r.carrierId] = r.error;
    }
  }

  const isComplete =
    initialRun.status === "completed" || initialRun.status === "failed";

  // Pre-populate timeline from carrierResults for completed runs (page refresh)
  const timelineEvents: TimelineEvent[] = [];
  if (isComplete && initialRun.carrierResults) {
    const runStart = runStartedAt ? new Date(runStartedAt).getTime() : 0;
    for (const r of initialRun.carrierResults) {
      // Only add events for terminal states
      if (r.status === "completed" || r.status === "failed") {
        timelineEvents.push({
          id: `${r.carrierId}-${r.status}`,
          carrierId: r.carrierId,
          carrierName:
            carrierNameMap?.[r.carrierId] ?? r.carrierName ?? r.carrierId,
          status: r.status,
          elapsedSeconds:
            runStart && r.completedAt
              ? Math.floor(
                  (new Date(r.completedAt).getTime() - runStart) / 1000
                )
              : 0,
          quote: r.quote,
        });
      }
    }
  }

  return { carrierStatuses, quoteData, isComplete, errors, timelineEvents };
}

// ---- Hook ----

export function useQuoteStream(
  quoteRunId: string | null,
  initialRun?: QuoteRunClientData | null,
  runStartedAt?: string,
  carrierNameMap?: Record<string, string>
): UseQuoteStreamResult {
  const initial = buildInitialState(initialRun, runStartedAt, carrierNameMap);

  const [carrierStatuses, setCarrierStatuses] = useState<Record<string, string>>(
    initial.carrierStatuses
  );
  const [quoteData, setQuoteData] = useState<Record<string, NormalizedQuote>>(
    initial.quoteData
  );
  const [isComplete, setIsComplete] = useState<boolean>(initial.isComplete);
  const [errors, setErrors] = useState<Record<string, string>>(initial.errors);
  const [credits, setCredits] = useState<Record<string, number>>({});
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>(
    initial.timelineEvents
  );
  const [retryCounts, setRetryCounts] = useState<Record<string, number>>({});
  const [streamingUrls, setStreamingUrls] = useState<Record<string, string>>({});
  const [purposes, setPurposes] = useState<Record<string, string>>({});

  const esRef = useRef<EventSource | null>(null);

  // ---- Timeline event accumulation with dedup ----
  // Called from each SSE event handler. Deduplication prevents duplicate entries
  // when the EventSource reconnects and replays events we already processed.
  function addTimelineEvent(
    carrierId: string,
    status: string,
    quote?: NormalizedQuote
  ) {
    const key = `${carrierId}-${status}`;
    const elapsedSeconds = runStartedAt
      ? Math.floor((Date.now() - new Date(runStartedAt).getTime()) / 1000)
      : 0;
    setTimelineEvents((prev) => {
      if (prev.some((e) => e.id === key)) return prev; // dedup on reconnect
      return [
        ...prev,
        {
          id: key,
          carrierId,
          carrierName: carrierNameMap?.[carrierId] ?? carrierId,
          status,
          elapsedSeconds,
          quote,
        },
      ];
    });
  }

  useEffect(() => {
    // Skip SSE if no run ID or the run is already complete
    if (!quoteRunId || isComplete) return;

    const es = new EventSource(`/api/quote/${quoteRunId}/stream`);
    esRef.current = es;

    // --- Named event: status ---
    // Carrier transitioned to a non-terminal status (queued → running → extracting)
    es.addEventListener("status", (e: MessageEvent) => {
      const data = JSON.parse(e.data) as StreamEvent;
      if (data.carrierId) {
        setCarrierStatuses((prev) => ({
          ...prev,
          [data.carrierId!]: data.status ?? "running",
        }));
        if (data.retryCount !== undefined && data.retryCount > 0) {
          setRetryCounts((prev) => ({
            ...prev,
            [data.carrierId!]: data.retryCount!,
          }));
        }
        addTimelineEvent(data.carrierId, data.status ?? "running");
      }
    });

    // --- Named event: quote ---
    // Carrier completed successfully; quote payload attached
    es.addEventListener("quote", (e: MessageEvent) => {
      const data = JSON.parse(e.data) as StreamEvent;
      if (data.carrierId) {
        setCarrierStatuses((prev) => ({
          ...prev,
          [data.carrierId!]: "completed",
        }));
        if (data.quote) {
          setQuoteData((prev) => ({
            ...prev,
            [data.carrierId!]: data.quote!,
          }));
        }
        if (data.creditsUsed !== undefined) {
          setCredits((prev) => ({
            ...prev,
            [data.carrierId!]: data.creditsUsed!,
          }));
        }
        addTimelineEvent(data.carrierId, "completed", data.quote);
      }
    });

    // --- Named event: error ---
    // Two sources:
    //   1. Carrier failed — server emits `event: error` with a JSON data payload
    //   2. EventSource connection error — browser fires "error" with NO data
    // We guard by checking for the data property (MessageEvent) before parsing.
    es.addEventListener("error", (e: Event) => {
      const me = e as MessageEvent;

      // Connection-level error — EventSource auto-retries. Re-sync from MongoDB.
      if (!me.data) {
        (async () => {
          try {
            const res = await fetch(`/api/quote/${quoteRunId}`);
            if (res.ok) {
              const fresh = await res.json();
              // Re-derive state from fresh data
              const freshStatuses: Record<string, string> = {};
              const freshQuoteData: Record<string, NormalizedQuote> = {};
              const freshErrors: Record<string, string> = {};
              for (const r of fresh.carrierResults ?? []) {
                freshStatuses[r.carrierId] = r.status;
                if (r.quote) freshQuoteData[r.carrierId] = r.quote;
                if (r.status === "failed" && r.error)
                  freshErrors[r.carrierId] = r.error;
              }
              setCarrierStatuses(freshStatuses);
              setQuoteData(freshQuoteData);
              setErrors(freshErrors);
              if (
                fresh.status === "completed" ||
                fresh.status === "failed"
              ) {
                setIsComplete(true);
              }
            }
          } catch {
            /* swallow — EventSource will auto-reconnect */
          }
        })();
        return;
      }

      const data = JSON.parse(me.data) as StreamEvent;
      if (data.carrierId) {
        setCarrierStatuses((prev) => ({
          ...prev,
          [data.carrierId!]: "failed",
        }));
        if (data.error) {
          setErrors((prev) => ({
            ...prev,
            [data.carrierId!]: data.error!,
          }));
        }
        addTimelineEvent(data.carrierId, "failed");
      }
    });

    // --- Named event: streaming_url ---
    // TinyFish agent started; live browser view URL available for iframe embedding
    es.addEventListener("streaming_url", (e: MessageEvent) => {
      const data = JSON.parse(e.data) as { carrierId?: string; streamingUrl?: string };
      if (data.carrierId && data.streamingUrl) {
        setStreamingUrls((prev) => ({
          ...prev,
          [data.carrierId!]: data.streamingUrl!,
        }));
      }
    });

    // --- Named event: progress ---
    // Agent progress update — describes what the agent is currently doing
    es.addEventListener("progress", (e: MessageEvent) => {
      const data = JSON.parse(e.data) as { carrierId?: string; purpose?: string };
      if (data.carrierId && data.purpose) {
        setPurposes((prev) => ({
          ...prev,
          [data.carrierId!]: data.purpose!,
        }));
      }
    });

    // --- Named event: complete ---
    // All carriers reached terminal state; close the connection
    es.addEventListener("complete", () => {
      setIsComplete(true);
      es.close();
    });

    return () => {
      es.close();
      esRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteRunId, isComplete]);

  return { carrierStatuses, quoteData, isComplete, errors, credits, timelineEvents, retryCounts, streamingUrls, purposes };
}
