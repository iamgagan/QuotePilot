---
phase: 05-real-time-dashboard
plan: "01"
subsystem: hooks/utils
tags: [sse, timeline, elapsed, hooks, refactor]
dependency_graph:
  requires: [04-03-PLAN]
  provides: [timelineEvents, formatElapsed, useElapsedTimer, QuoteRunClientData-extended]
  affects: [05-02-PLAN, 05-03-PLAN]
tech_stack:
  added: []
  patterns:
    - React hook with setInterval for elapsed timer
    - SSE event accumulation with functional state updates for dedup
    - Reconnect re-sync via fetch on EventSource connection error
key_files:
  created:
    - src/lib/utils/elapsed.ts
  modified:
    - src/hooks/useQuoteStream.ts
    - src/components/dashboard/CarrierStatusCard.tsx
    - src/components/dashboard/QuoteResultsView.tsx
decisions:
  - formatElapsed uses M:SS format (not "Xs" or "Xm Xs") to match Phase 5 CONTEXT.md timeline format
  - addTimelineEvent uses functional setState to safely dedup without stale closure over prev state
  - carrierName falls back to carrierId when carrierNameMap lookup misses — safe for Phase 5 where names are always provided
  - QuoteResultsView updated to pass carrierName and completedAt through to useQuoteStream so timeline pre-population works on page refresh
  - reconnect re-sync uses async IIFE inside event handler to avoid making the handler itself async (EventSource API constraint)
metrics:
  duration: "2 minutes"
  completed_date: "2026-02-25"
  tasks_completed: 2
  files_modified: 4
---

# Phase 5 Plan 01: Elapsed Timer Utility and Timeline Events Foundation Summary

Extracted shared elapsed timer utilities into `src/lib/utils/elapsed.ts` and augmented `useQuoteStream` with `TimelineEvent[]` accumulation, deduplication, reconnect re-sync, and page-refresh pre-population from carrier results.

## What Was Built

### Task 1: Shared Elapsed Timer Utility (commit d5b306c)

Created `src/lib/utils/elapsed.ts` with two exports:

**`formatElapsed(seconds: number): string`** — M:SS format:
- `formatElapsed(0)` → `"0:00"`
- `formatElapsed(3)` → `"0:03"`
- `formatElapsed(75)` → `"1:15"`

**`useElapsedTimer(startedAt?: string, stopped?: boolean): number`** — React hook that:
- Initializes from `startedAt` ISO string vs `Date.now()`
- Returns 0 if `startedAt` is undefined
- Ticks every 1000ms via `setInterval`
- Stops ticking when `stopped` is true (terminal status)
- Cleans up interval on unmount

Refactored `CarrierStatusCard.tsx`:
- Removed local `formatElapsed` (was "Xs" / "Xm Xs" format), `getElapsedSeconds`, and local `useState`/`useEffect` timer
- Now imports `formatElapsed` and `useElapsedTimer` from `@/lib/utils/elapsed`
- Display format changed from "Xs / Xm Xs" to M:SS (consistent with Phase 5 timeline format)

### Task 2: useQuoteStream Timeline Events (commit 5994ce6)

**New `TimelineEvent` interface** (exported):
```ts
export interface TimelineEvent {
  id: string;           // dedup key: "${carrierId}-${status}"
  carrierId: string;
  carrierName: string;
  status: string;
  elapsedSeconds: number;
  quote?: NormalizedQuote;
}
```

**Extended `QuoteRunClientData`**: Added optional `carrierName?: string` and `completedAt?: string` to carrier result items.

**Hook signature extended**:
```ts
useQuoteStream(
  quoteRunId: string | null,
  initialRun?: QuoteRunClientData | null,
  runStartedAt?: string,        // NEW: for elapsed calculation
  carrierNameMap?: Record<string, string>  // NEW: carrierId → display name
): UseQuoteStreamResult
```

**`UseQuoteStreamResult`** now includes `timelineEvents: TimelineEvent[]`.

**Four new capabilities:**
1. Timeline accumulation on SSE events (status/quote/error each call `addTimelineEvent`)
2. Deduplication by `${carrierId}-${status}` key — prevents duplicates on SSE reconnect
3. Pre-population from `carrierResults` on page refresh of completed runs (elapsed from `completedAt - runStartedAt`)
4. Reconnect re-sync: SSE connection errors (no `me.data`) trigger `GET /api/quote/[id]` to recover fresh MongoDB state

**`QuoteResultsView.tsx`** updated to pass `carrierName`, `completedAt`, `createdAt`, and `carrierNameMap` to `useQuoteStream`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing functionality] QuoteResultsView updated to wire carrierName/completedAt**

- **Found during:** Task 2
- **Issue:** `QuoteResultsView` was mapping `carrierResults` to `QuoteRunClientData` without passing the new `carrierName` and `completedAt` fields. Without these, timeline pre-population on page refresh would silently fail (empty `carrierName`, zero elapsed times).
- **Fix:** Updated `initialRunClientData` mapping to include `carrierName` and `completedAt`, and built `carrierNameMap` from `carrierResults` to pass as 4th argument to `useQuoteStream`.
- **Files modified:** `src/components/dashboard/QuoteResultsView.tsx`
- **Commit:** 5994ce6

## Self-Check

### Files Created/Modified
- `src/lib/utils/elapsed.ts` exists: YES (created in commit d5b306c)
- `src/hooks/useQuoteStream.ts` modified: YES (commit 5994ce6)
- `src/components/dashboard/CarrierStatusCard.tsx` modified: YES (commit d5b306c)
- `src/components/dashboard/QuoteResultsView.tsx` modified: YES (commit 5994ce6)

### Commits
- d5b306c: feat(05-01): extract shared elapsed timer utility — VERIFIED
- 5994ce6: feat(05-01): augment useQuoteStream with timeline events and reconnect re-sync — VERIFIED

### TypeScript
- `npx tsc --noEmit` passes cleanly — VERIFIED

## Self-Check: PASSED
