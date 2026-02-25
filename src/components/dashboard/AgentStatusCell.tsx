"use client";

// AgentStatusCell — compact grid cell for a single carrier's agent status.
//
// Designed for the AgentStatusGrid hero section in the quote results page.
// Shows carrier name, animated status badge, pulsing dot indicator for active
// states, and a live elapsed timer. Status transitions animate with smooth
// color change via Tailwind transition-colors duration-500.
//
// Only the status indicator dot pulses — NOT the entire cell background.

import { CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatElapsed, useElapsedTimer } from "@/lib/utils/elapsed";

// ---- Types ----

export interface AgentStatusCellProps {
  carrierId: string;
  carrierName: string;
  /** queued | running | extracting | completed | failed */
  status: string;
  /** ISO string — per-carrier start time for elapsed calculation */
  startedAt?: string;
  /** Retry attempt number (1-3). When > 0 and status is "running", shows amber retry badge. */
  retryCount?: number;
}

// ---- Background class per status ----

function cellBgClass(status: string): string {
  switch (status) {
    case "queued":
      return "bg-muted/40 border-muted-foreground/20";
    case "running":
      return "bg-primary/5 border-primary/40";
    case "extracting":
      return "bg-amber-500/5 border-amber-400/40";
    case "completed":
      return "bg-green-500/5 border-green-500/40";
    case "failed":
      return "bg-destructive/5 border-destructive/30";
    default:
      return "bg-muted/40 border-muted-foreground/20";
  }
}

// ---- Status badge (compact, no step dots) ----

function StatusBadge({ status, retryCount }: { status: string; retryCount?: number }) {
  switch (status) {
    case "queued":
      return <Badge variant="secondary">Queued</Badge>;
    case "running":
      if (retryCount !== undefined && retryCount > 0) {
        return (
          <Badge
            variant="outline"
            className="border-amber-400 text-amber-600 dark:text-amber-400 gap-1.5"
          >
            <span className="size-1.5 rounded-full bg-amber-500 animate-pulse inline-block" />
            Retry {retryCount}/3
          </Badge>
        );
      }
      return (
        <Badge variant="default" className="gap-1.5">
          <span className="size-1.5 rounded-full bg-white animate-pulse inline-block" />
          Running
        </Badge>
      );
    case "extracting":
      return (
        <Badge
          variant="outline"
          className="border-amber-400 text-amber-600 dark:text-amber-400 gap-1.5"
        >
          <span className="size-1.5 rounded-full bg-amber-500 animate-pulse inline-block" />
          Extracting
        </Badge>
      );
    case "completed":
      return (
        <Badge className="bg-green-500 text-white hover:bg-green-600 gap-1">
          <CheckCircle2 className="size-3" />
          Complete
        </Badge>
      );
    case "failed":
      return (
        <Badge variant="destructive" className="gap-1">
          <XCircle className="size-3" />
          Failed
        </Badge>
      );
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

// ---- Status dot indicator (pulsing only for active states) ----

function StatusDot({ status }: { status: string }) {
  switch (status) {
    case "running":
      return (
        <span className="size-1.5 rounded-full bg-primary animate-pulse inline-block" />
      );
    case "extracting":
      return (
        <span className="size-1.5 rounded-full bg-amber-500 animate-pulse inline-block" />
      );
    case "completed":
      return <CheckCircle2 className="size-3.5 text-green-500" />;
    case "failed":
      return <XCircle className="size-3.5 text-destructive" />;
    default:
      return null;
  }
}

// ---- Main component ----

export function AgentStatusCell({
  carrierId: _carrierId,
  carrierName,
  status,
  startedAt,
  retryCount,
}: AgentStatusCellProps) {
  const isTerminal = status === "completed" || status === "failed";
  const elapsed = useElapsedTimer(startedAt, isTerminal);

  return (
    <div
      className={cn(
        "rounded-lg border p-3 transition-colors duration-500 flex flex-col gap-1.5",
        cellBgClass(status)
      )}
    >
      {/* Top row: carrier name + status dot indicator */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium truncate">{carrierName}</span>
        <StatusDot status={status} />
      </div>

      {/* Bottom row: status badge + elapsed time */}
      <div className="flex items-center justify-between">
        <StatusBadge status={status} retryCount={retryCount} />
        {startedAt && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {formatElapsed(elapsed)}
          </span>
        )}
      </div>
    </div>
  );
}
