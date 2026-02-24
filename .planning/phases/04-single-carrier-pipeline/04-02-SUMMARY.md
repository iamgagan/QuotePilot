---
phase: 04-single-carrier-pipeline
plan: 02
subsystem: api
tags: [sse, event-source, mongodb, streaming, react-hooks, nodejs-runtime]

# Dependency graph
requires:
  - phase: 04-single-carrier-pipeline-01
    provides: QuoteRun document structure and MongoDB quoteRuns collection
  - phase: 01-foundation-02
    provides: getCollection helper and mongodb.ts singleton
  - phase: 01-foundation-02
    provides: QuoteRun, CarrierResult, NormalizedQuote types in types/index.ts
provides:
  - SSE stream route at /api/quote/[id]/stream with MongoDB polling loop
  - useQuoteStream React hook for typed client-side SSE subscription
  - Real-time bridge between background quote agents and the results UI
affects:
  - 04-single-carrier-pipeline-03 (results page consumes useQuoteStream)
  - 05-parallel-carriers (more carriers means more status events through same pipeline)
  - 06-comparison-engine (dashboard reads quoteData from useQuoteStream)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Named SSE events with ReadableStream + TextEncoder (not TransformStream)"
    - "EventSource.addEventListener for named events (NOT onmessage)"
    - "MongoDB polling loop with lastKnownStatuses diff to emit only changes"
    - "SSE keepalive comment ': keepalive\\n\\n' every 15s to prevent proxy drops"
    - "request.signal.addEventListener('abort') for client disconnect detection"
    - "QuoteRunClientData serialized type for Server-to-Client Component data passing"

key-files:
  created:
    - src/app/api/quote/[id]/stream/route.ts
    - src/hooks/useQuoteStream.ts
  modified: []

key-decisions:
  - "SSE route uses Node.js runtime (not Edge) — MongoDB driver requires Node.js net module"
  - "Named SSE events (status/quote/error/complete) allow typed client-side dispatch vs unnamed messages"
  - "lastKnownStatuses diff in polling loop — only push events on status changes to avoid event floods"
  - "EventSource 'error' guard (me.data check) — connection-level errors fire same event with no data payload"
  - "QuoteRunClientData local type in hook — QuoteRun has ObjectId/Date fields unsafe for JSON serialization"
  - "isComplete dependency in useEffect — skips SSE subscription for already-completed runs on page refresh"

patterns-established:
  - "SSE Pattern: ReadableStream start() with enqueue helper, keepalive interval, abort detection, finally cleanup"
  - "Hook Pattern: useState initialization from server-fetched data prop for page refresh support"

requirements-completed:
  - STRM-01
  - STRM-02
  - STRM-03

# Metrics
duration: 7min
completed: 2026-02-24
---

# Phase 04 Plan 02: SSE Streaming Infrastructure Summary

**SSE streaming pipeline: Node.js route polls MongoDB every 1.5s and pushes typed named events; useQuoteStream hook subscribes via EventSource and manages carrier status, quote, and error state**

## Performance

- **Duration:** 7 min
- **Started:** 2026-02-24T23:25:51Z
- **Completed:** 2026-02-24T23:32:00Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments

- SSE route with Node.js runtime, maxDuration=300, force-dynamic, X-Accel-Buffering header — all four Vercel streaming requirements satisfied
- MongoDB polling loop with status diffing emits only changed carrier events (no floods), auto-closes when all carriers terminal
- useQuoteStream hook handles all 4 named event types (status, quote, error, complete) via addEventListener, initializes from server data for page refresh support

## Task Commits

Each task was committed atomically:

1. **Task 1: SSE stream route with MongoDB polling and typed events** - `2088ea0` (feat)
2. **Task 2: useQuoteStream hook with EventSource and typed state management** - `7fed263` (feat)

## Files Created/Modified

- `src/app/api/quote/[id]/stream/route.ts` - SSE streaming route: Node.js runtime, MongoDB polling, keepalive, typed named events, abort detection
- `src/hooks/useQuoteStream.ts` - React hook: EventSource subscription, typed state, initialRun hydration, cleanup on unmount

## Decisions Made

- **Named SSE events over `data:`-only:** Using `event: status\n`, `event: quote\n`, etc. lets the client dispatch to separate handlers cleanly, avoids an event-type discriminant in every payload.
- **lastKnownStatuses diff:** Without tracking previous statuses, the polling loop would re-emit the same event on every poll (every 1.5s). Diffing means each carrier sends each status exactly once.
- **EventSource error guard:** The browser fires `es.onerror` / `es.addEventListener("error")` for both carrier failures (server-emitted, has data) and connection drops (browser-generated, no data). Checking `(e as MessageEvent).data` before parsing prevents JSON.parse errors on reconnection events.
- **QuoteRunClientData local type:** The full `QuoteRun` type from `@/types` has `ObjectId` and `Date` fields, which serialize to strings in JSON. A separate serialized type makes the contract explicit and avoids type errors at the Server Component boundary.
- **isComplete in useEffect deps:** Prevents re-opening SSE for runs that already completed. On page refresh, `initialRun.status === "completed"` sets `isComplete: true` on first render, so the hook never opens an EventSource at all.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- MongoDB DNS resolution fails during `npm run build` static page generation (no live Atlas credentials in build env). This is expected and not a bug — the SSE route is `dynamic = "force-dynamic"` and never pre-rendered. Build still succeeds with all routes compiled correctly.

## User Setup Required

None - no external service configuration required for this plan. SSE route requires a live MongoDB connection at runtime, which is set up via the existing `MONGODB_URI` environment variable.

## Next Phase Readiness

- SSE pipeline is complete and ready for the results page (Plan 03) to consume `useQuoteStream`
- Route `GET /api/quote/[id]/stream` is registered and compiles with Node.js runtime config
- `useQuoteStream` hook is exported from `src/hooks/useQuoteStream.ts` and typed for direct import
- The `QuoteRunClientData` type is also exported for use in Server Components passing data down

---
*Phase: 04-single-carrier-pipeline*
*Completed: 2026-02-24*

## Self-Check: PASSED

- `src/app/api/quote/[id]/stream/route.ts` — FOUND
- `src/hooks/useQuoteStream.ts` — FOUND
- `.planning/phases/04-single-carrier-pipeline/04-02-SUMMARY.md` — FOUND
- Commit `2088ea0` (Task 1) — FOUND
- Commit `7fed263` (Task 2) — FOUND
