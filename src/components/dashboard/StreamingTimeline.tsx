"use client";

// StreamingTimeline — real-time event log for carrier quote streaming.
//
// Renders TimelineEvent[] in "M:SS -- CarrierName: Status" format with
// smart auto-scroll behavior:
//   - Auto-scrolls to the bottom on new events
//   - Pauses auto-scroll when user hovers over the container
//   - Pauses auto-scroll when user manually scrolls up (away from bottom)
//   - Resumes auto-scroll when user scrolls back to the bottom and moves mouse out
//
// Uses useRef (NOT useState) for autoScrollRef and hoverRef to avoid
// re-renders on every scroll/hover event.

import { useEffect, useRef } from "react";
import { Clock } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatElapsed } from "@/lib/utils/elapsed";
import type { TimelineEvent } from "@/hooks/useQuoteStream";

// ---- Types ----

export interface StreamingTimelineProps {
  events: TimelineEvent[];
  isComplete: boolean;
}

// ---- Helpers ----

/** Check if the scrollable element is at (or near) the bottom. */
function isAtBottom(el: HTMLDivElement, threshold = 8): boolean {
  return el.scrollTop + el.clientHeight >= el.scrollHeight - threshold;
}

/** Format a timeline entry as "M:SS -- CarrierName: Status (premium/mo)" */
function formatTimelineEntry(event: TimelineEvent): string {
  const time = formatElapsed(event.elapsedSeconds);
  const label = event.status.charAt(0).toUpperCase() + event.status.slice(1);
  if (event.status === "completed" && event.quote?.monthlyPremium != null) {
    const premium = event.quote.monthlyPremium.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    });
    return `${time} \u2014 ${event.carrierName}: ${label} (${premium}/mo)`;
  }
  return `${time} \u2014 ${event.carrierName}: ${label}`;
}

/** Dot color class for the status indicator next to each entry. */
function statusDotClass(status: string): string {
  switch (status) {
    case "running":
      return "bg-primary";
    case "extracting":
      return "bg-amber-500";
    case "completed":
      return "bg-green-500";
    case "failed":
      return "bg-destructive";
    default:
      return "bg-muted-foreground/40";
  }
}

// ---- Main component ----

export function StreamingTimeline({ events, isComplete }: StreamingTimelineProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // useRef (not useState) to avoid re-renders on every scroll/hover event
  const autoScrollRef = useRef(true);
  const hoverRef = useRef(false);

  // Auto-scroll to bottom when new events arrive
  useEffect(() => {
    if (autoScrollRef.current && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [events.length]); // Watch primitive length, not array reference

  function handleScroll() {
    if (!containerRef.current || hoverRef.current) return;
    autoScrollRef.current = isAtBottom(containerRef.current);
  }

  function handleMouseEnter() {
    hoverRef.current = true;
  }

  function handleMouseLeave() {
    hoverRef.current = false;
    if (containerRef.current) {
      autoScrollRef.current = isAtBottom(containerRef.current);
    }
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Clock className="size-4 text-muted-foreground" />
          Timeline
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div
          ref={containerRef}
          className="max-h-48 overflow-y-auto space-y-1 px-4 pb-4"
          onScroll={handleScroll}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {events.length === 0 ? (
            <p className="text-xs text-muted-foreground py-0.5">
              {isComplete ? "No events recorded" : "Waiting for events..."}
            </p>
          ) : (
            events.map((event) => (
              <div
                key={event.id}
                className="flex items-center text-xs text-muted-foreground py-0.5"
              >
                <span
                  className={`size-1.5 rounded-full inline-block mr-2 shrink-0 ${statusDotClass(event.status)}`}
                />
                {formatTimelineEntry(event)}
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
