"use client";

// elapsed.ts — shared elapsed timer utilities for dashboard components.
//
// Provides:
//   formatElapsed(seconds) — M:SS format (e.g. "0:03", "1:15", "0:00")
//   useElapsedTimer(startedAt, stopped) — React hook that ticks every 1s,
//     stops on terminal status, and cleans up on unmount.

import { useEffect, useState } from "react";

/**
 * Format elapsed seconds as M:SS.
 *
 * Examples:
 *   formatElapsed(0)  → "0:00"
 *   formatElapsed(3)  → "0:03"
 *   formatElapsed(75) → "1:15"
 */
export function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * React hook that returns a live elapsed-seconds counter.
 *
 * - Initializes from `startedAt` ISO string vs Date.now()
 * - Returns 0 if `startedAt` is undefined
 * - Ticks every 1000ms while not stopped
 * - Stops ticking when `stopped` is true (terminal status) — holds final value
 * - Cleans up the interval on unmount
 */
export function useElapsedTimer(
  startedAt?: string,
  stopped?: boolean
): number {
  const [elapsed, setElapsed] = useState<number>(() => {
    if (!startedAt) return 0;
    return Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
  });

  useEffect(() => {
    if (!startedAt || stopped) return;

    const interval = setInterval(() => {
      setElapsed(
        Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000))
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [startedAt, stopped]);

  return elapsed;
}
