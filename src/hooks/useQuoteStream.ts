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

import { useCallback, useEffect, useRef, useState } from "react";
import type { CarrierResult, NormalizedQuote, QuoteRun } from "@/types";

// ---- Local types ----

/** Serialized QuoteRun safe for passing from Server Component to Client Component.
 *  Dates become strings and ObjectIds become strings during JSON serialization. */
export interface QuoteRunClientData {
  status: string;
  carrierResults: Array<{
    carrierId: string;
    status: string;
    quote?: NormalizedQuote;
    error?: string;
    creditsUsed: number;
  }>;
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
}

// ---- Helper: build initial state from server-fetched QuoteRun ----

function buildInitialState(initialRun?: QuoteRunClientData | null): {
  carrierStatuses: Record<string, string>;
  quoteData: Record<string, NormalizedQuote>;
  isComplete: boolean;
  errors: Record<string, string>;
} {
  if (!initialRun) {
    return {
      carrierStatuses: {},
      quoteData: {},
      isComplete: false,
      errors: {},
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

  return { carrierStatuses, quoteData, isComplete, errors };
}

// ---- Hook ----

export function useQuoteStream(
  quoteRunId: string | null,
  initialRun?: QuoteRunClientData | null
): UseQuoteStreamResult {
  const initial = buildInitialState(initialRun);

  const [carrierStatuses, setCarrierStatuses] = useState<Record<string, string>>(
    initial.carrierStatuses
  );
  const [quoteData, setQuoteData] = useState<Record<string, NormalizedQuote>>(
    initial.quoteData
  );
  const [isComplete, setIsComplete] = useState<boolean>(initial.isComplete);
  const [errors, setErrors] = useState<Record<string, string>>(initial.errors);
  const [credits, setCredits] = useState<Record<string, number>>({});

  const esRef = useRef<EventSource | null>(null);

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
      }
    });

    // --- Named event: error ---
    // Two sources:
    //   1. Carrier failed — server emits `event: error` with a JSON data payload
    //   2. EventSource connection error — browser fires "error" with NO data
    // We guard by checking for the data property (MessageEvent) before parsing.
    es.addEventListener("error", (e: Event) => {
      const me = e as MessageEvent;
      if (!me.data) return; // Connection-level error — ignore (EventSource auto-retries)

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

  return { carrierStatuses, quoteData, isComplete, errors, credits };
}
