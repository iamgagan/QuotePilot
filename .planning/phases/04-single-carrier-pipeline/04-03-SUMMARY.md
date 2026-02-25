---
phase: 04-single-carrier-pipeline
plan: 03
subsystem: ui
tags: [react, sse, shadcn, next.js, mongodb, tailwind, dashboard, streaming]

# Dependency graph
requires:
  - phase: 04-single-carrier-pipeline-01
    provides: POST /api/quote, GET /api/quote/[id], QuoteRun MongoDB document
  - phase: 04-single-carrier-pipeline-02
    provides: SSE stream route, useQuoteStream hook, QuoteRunClientData type
  - phase: 01-foundation-02
    provides: NormalizedQuote, CarrierResult, QuoteRun types

provides:
  - CarrierStatusCard component with step progression, elapsed timer, failure state with retry
  - QuoteResultCard component with premium display, coverage limits, deductible, credits
  - QuoteResultsView client component orchestrating SSE + status cards + business summary
  - /quote/[id] server page fetching MongoDB QuoteRun and passing to client component

affects:
  - 05-parallel-carriers (QuoteResultsView ready for multiple CarrierStatusCards)
  - 07-comparison-engine (QuoteResultCard will display ranked scores)
  - 09-polish (dashboard visual layer established here)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Server Component fetches MongoDB → serializes via JSON.parse(JSON.stringify(run)) → passes to Client Component"
    - "CarrierStatusCard children slot pattern: QuoteResultCard rendered inside status card on completion"
    - "useEffect setInterval elapsed timer: stops when status is terminal, initializes from startedAt ISO string"
    - "Collapsible section: useState boolean + conditional render (no animation library needed)"
    - "Retry pattern: POST /api/quote with same business data + single carrierId → router.push to new quoteRunId"

key-files:
  created:
    - src/components/dashboard/CarrierStatusCard.tsx
    - src/components/dashboard/QuoteResultCard.tsx
    - src/components/dashboard/QuoteResultsView.tsx
    - src/app/quote/[id]/page.tsx
  modified: []

key-decisions:
  - "JSON.parse(JSON.stringify(run)) for serialization — converts ObjectId/Date to string safely at Server→Client boundary; avoids manual field mapping"
  - "SerializedQuoteRun type exported from QuoteResultsView — server page imports it to type the serialized data correctly without duplicating the interface"
  - "Children slot pattern for QuoteResultCard in CarrierStatusCard — decouples status display from quote display; allows future carriers to pass different result cards"
  - "force-dynamic on /quote/[id] page — quote run state changes after initial render; caching would show stale data"
  - "Live status: carrierStatuses[id] ?? initialRun status — SSE takes precedence over server-fetched, falls back cleanly on page refresh of completed run"

patterns-established:
  - "Results page pattern: Server Component (DB fetch + serialize) → Client Component (SSE + render)"
  - "Status card pattern: border color + step dots + elapsed timer + terminal-state immediate render"

requirements-completed:
  - STRM-04

# Metrics
duration: ~5min
completed: 2026-02-24
---

# Phase 4 Plan 03: Results Page — Status Card, Quote Card, SSE Dashboard

**Results page at /quote/[id] with live CarrierStatusCard progression (queued/running/extracting/completed), QuoteResultCard reveal on completion, collapsible business summary, and error/retry flow — all wired to SSE via useQuoteStream — end-to-end verified by user**

## Performance

- **Duration:** ~5 min (Tasks 1+2 code; Task 3 = human-verify checkpoint)
- **Started:** 2026-02-24T23:31:24Z
- **Completed:** 2026-02-24
- **Tasks completed:** 3 of 3
- **Files created:** 4

## Accomplishments

- CarrierStatusCard renders step progression (Queued/Running/Extracting/Complete) as lit dots, status-colored left border, elapsed time counter that stops on completion/failure, expandable error details and Retry button on failure, and a children slot that reveals QuoteResultCard when completed
- QuoteResultCard shows big monthly premium (falling back to annual), per-occurrence/aggregate/deductible in a 3-column grid, included coverages as badges, carrier logo placeholder, and credit usage footer — all null-safe
- QuoteResultsView subscribes to useQuoteStream for live SSE updates, collapsible business summary header, renders a CarrierStatusCard per carrier (Hartford only in Phase 4), Retry handler posts to /api/quote and navigates to new run
- /quote/[id] server page fetches QuoteRun from MongoDB with ObjectId validation, serializes via JSON.parse/JSON.stringify, passes to QuoteResultsView; force-dynamic prevents stale caching
- End-to-end pipeline verified by user: form submission → API → background Hartford agent → SSE streaming → live status card progression → quote result reveal on completion → page refresh shows final state immediately

## Task Commits

Each task was committed atomically:

1. **Task 1: CarrierStatusCard and QuoteResultCard components** - `1ef0f7a` (feat)
2. **Task 2: QuoteResultsView client component and /quote/[id] server page** - `4085c41` (feat)
3. **Task 3: End-to-end pipeline verification** — Human checkpoint, user approved

## Files Created/Modified

- `src/components/dashboard/CarrierStatusCard.tsx` — Status card with step dots, elapsed timer, failure state with expandable error + Retry button, children slot for QuoteResultCard
- `src/components/dashboard/QuoteResultCard.tsx` — Quote display: big premium, 3-column coverage grid, included coverages badges, carrier logo placeholder, credit footer
- `src/components/dashboard/QuoteResultsView.tsx` — Client orchestrator: useQuoteStream, collapsible business summary, CarrierStatusCard per carrier, completion banner, Retry handler
- `src/app/quote/[id]/page.tsx` — Server component: MongoDB fetch, ObjectId validation, JSON serialization, force-dynamic, generateMetadata

## Decisions Made

- **JSON.parse/stringify serialization:** Simplest and most robust approach for converting MongoDB documents (ObjectId, Date fields) to JSON-safe strings. Avoids writing manual field mapping functions for every field.
- **SerializedQuoteRun exported from QuoteResultsView:** Server page needs to type the serialized data. Collocating the type with the consumer avoids a separate types file and keeps the Server→Client contract visible next to the component that defines it.
- **Children slot for QuoteResultCard:** CarrierStatusCard doesn't import QuoteResultCard directly — it accepts `children`. This keeps the status card reusable for any result card in future phases (ranked cards, comparison cards, etc).
- **force-dynamic on results page:** Without it, Next.js might pre-render the page at build time with no MongoDB data. force-dynamic ensures every request gets a fresh DB read.
- **Live status with fallback:** `carrierStatuses[carrierId] ?? carrierResult.status` — SSE data takes precedence over server-fetched for live runs; for completed runs on page refresh, initialRun.status was already used to init the hook state, so the fallback renders the correct terminal state immediately.

## Deviations from Plan

None — plan executed exactly as written. TypeScript check: zero errors. npm run build: clean with all 7 routes registered correctly.

## Issues Encountered

- `git add src/app/quote/[id]/page.tsx` requires quoting the brackets in zsh (`"src/app/quote/[id]/page.tsx"`). Handled automatically.
- MongoDB DNS error during `npm run build` — expected behavior (no live Atlas credentials in build env). Non-fatal; dynamic routes don't need a DB connection at build time.

## User Setup Required

None — no new external service configuration required. TINYFISH_MOCK_MODE=true should be set in .env.local (established in Phase 2) before running the end-to-end verification.

## Next Phase Readiness

- All 4 planned files created and compiling cleanly
- Results page at /quote/[id] renders server-fetched state immediately + SSE updates live
- End-to-end single-carrier pipeline fully verified by user
- Phase 4 is complete — Phase 5 (parallel carriers: Hartford + Hiscox + biBerk) can begin

---
*Phase: 04-single-carrier-pipeline*
*Completed: 2026-02-24*

## Self-Check: PASSED

- `src/components/dashboard/CarrierStatusCard.tsx` — FOUND
- `src/components/dashboard/QuoteResultCard.tsx` — FOUND
- `src/components/dashboard/QuoteResultsView.tsx` — FOUND
- `src/app/quote/[id]/page.tsx` — FOUND
- Commit `1ef0f7a` (Task 1) — FOUND
- Commit `4085c41` (Task 2) — FOUND
- Task 3 — Human-verify checkpoint, user approved
- `.planning/phases/04-single-carrier-pipeline/04-03-SUMMARY.md` — FOUND
