"use client";

// CompletionBanner — green summary banner shown when all carriers have completed.
//
// Returns null when isComplete is false, so it can be placed unconditionally
// in the page and will only appear after the SSE "complete" event fires.
//
// Derives carrier counts from carrierStatuses at render time — banner persists
// on page refresh because props are initialized from MongoDB state.

import { CheckCircle2 } from "lucide-react";
import { formatElapsed } from "@/lib/utils/elapsed";

// ---- Types ----

export interface CompletionBannerProps {
  isComplete: boolean;
  /** Live carrier statuses keyed by carrierId */
  carrierStatuses: Record<string, string>;
  /** Total seconds from run start to completion */
  totalElapsedSeconds: number;
}

// ---- Main component ----

export function CompletionBanner({
  isComplete,
  carrierStatuses,
  totalElapsedSeconds,
}: CompletionBannerProps) {
  if (!isComplete) return null;

  const statuses = Object.values(carrierStatuses);
  const totalCarriers = statuses.length;
  const completedCount = statuses.filter((s) => s === "completed").length;
  const failedCount = statuses.filter((s) => s === "failed").length;

  return (
    <div className="flex items-center gap-3 rounded-lg bg-green-500/10 border border-green-500/30 px-4 py-3">
      <CheckCircle2 className="size-5 text-green-600 dark:text-green-400 shrink-0" />
      <div className="flex items-center gap-1 flex-wrap">
        <span className="font-semibold text-green-700 dark:text-green-300">
          {totalCarriers}/{totalCarriers} carriers complete &mdash;{" "}
          {completedCount} quote{completedCount !== 1 ? "s" : ""},{" "}
          {failedCount} failed
        </span>
        {totalElapsedSeconds > 0 && (
          <span className="text-muted-foreground">
            &nbsp;&middot; {formatElapsed(totalElapsedSeconds)}
          </span>
        )}
      </div>
    </div>
  );
}
