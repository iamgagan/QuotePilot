---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: in-progress
last_updated: "2026-02-25T21:15:00.000Z"
progress:
  total_phases: 6
  completed_phases: 6
  total_plans: 19
  completed_plans: 19
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-23)

**Core value:** A small business owner enters their info once and watches real insurance quotes stream in from multiple carriers simultaneously, culminating in a side-by-side comparison they can actually understand.
**Current focus:** Phase 6: Parallel Execution and P0 Carriers (Hartford + Hiscox + biBerk parallel SSE)

## Current Position

Phase: 6 of 9 (Parallel Execution and P0 Carriers) -- COMPLETE
Plan: 3 of 3 in Phase 6 -- ALL COMPLETE
Status: 06-03 COMPLETE -- 8-slot 2x4 carrier grid (3 active P0 + 5 Coming Soon), amber retry count badges, fade-in/slide-up card animations, retryCounts SSE state flow. Human-verified 3-carrier parallel mock demo. All 3 plans in Phase 6 complete.
Last activity: 2026-02-25 -- Completed Phase 6 Plan 03 (06-03)

Progress: [█████████░] 65%

## Performance Metrics

**Velocity:**
- Total plans completed: 12
- Average duration: 4 min
- Total execution time: ~0.75 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-foundation | 3/3 | ~8 min | ~3 min |
| 02-tinyfish-integration | 4/4 | ~20 min | ~5 min |
| 03-intake-wizard | 3/N | ~13 min | ~4 min |
| 04-single-carrier-pipeline | 3/3 | ~25 min | ~8 min |
| 05-real-time-dashboard | 3/3 | ~17 min | ~6 min |
| 06-parallel-execution-and-p0-carriers | 3/3 | ~23 min | ~8 min |

**Recent Trend:**
- Last 5 plans: 3 min, 5 min, 7 min, 5 min, 3 min
- Trend: TDD plans take ~2-3x longer due to red-green cycle; non-TDD plans 2-6 min

*Updated after each plan completion*

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Roadmap]: 9-phase structure derived from 58 requirements across 6 categories
- [Roadmap]: Phases 2 and 3 can execute in parallel (both depend only on Phase 1)
- [Research]: Node.js runtime + Fluid Compute for SSE (NOT Edge Runtime)
- [Research]: waitUntil() required for background agent dispatch
- [Research]: Mock mode (TINYFISH_MOCK_MODE) before any live API calls
- [01-01]: Zod v3 installed (not v4) -- react-hook-form resolver not migrated to v4 yet
- [01-01]: create-next-app@latest now produces Tailwind v4 CSS-first by default (Feb 2026) -- no manual upgrade step needed
- [01-01]: shadcn/ui --defaults selected New York style + neutral base color (functionally equivalent to zinc)
- [01-02]: NormalizedQuote financial fields typed as number | null -- prevents Phase 7 normalizer returning 0 for missing data which would corrupt rankings
- [01-02]: MongoDB singleton throws at import time if MONGODB_URI unset -- fail-fast over silent 500 on first DB request
- [01-02]: getCollection helper uses MONGODB_DB env var with quotepilot fallback -- avoids hardcoding database name
- [01-03]: env.ts not imported in Phase 1 -- MongoDB singleton reads process.env directly; env.ts import starts Phase 2 so dev server works without configured .env.local
- [01-03]: getEnv() treats empty string as missing -- prevents silent failures from accidentally empty vars
- [02-02]: getCollection<Document> cast used for CreditLogEntry -- interface lacks index signature required by Record<string, unknown> constraint
- [02-02]: process.env.TINYFISH_CREDIT_BUDGET read directly with fallback '17500' -- env.ts throws on missing required vars, CREDIT_BUDGET is optional
- [02-02]: Mock-mode calls log creditsUsed=0 -- exercises pipeline without burning real credits; failed calls also logged (credits burned regardless)
- [02-01]: TinyFishClient constructor takes mockMode flag (not reading env.ts at import) -- avoids server crash on startup when TINYFISH_API_KEY not set
- [02-01]: carrierId optional field on TinyFishRequest (not URL-parsed) -- mock uses it for fixture lookup, live path ignores it
- [02-01]: getCollection<T> constraint fixed from Record<string,unknown> to Record<string,any> -- matches MongoDB driver's own Document type; CreditLogEntry+ObjectId now compiles
- [02-03]: Carrier interface defined in seed.ts and re-exported from registry.ts -- avoids types/index.ts bloat for carrier-specific metadata that evolves in Phase 7+
- [02-03]: extractNumber() strips currency symbols/commas before parseFloat -- handles TinyFish returning '$1,000' strings as well as bare numbers
- [02-04]: Playground validation deferred to Phase 4 -- TinyFish agent timeout is a performance issue not a goal template defect; mock mode covers development through Phase 5
- [02-04]: Hartford goal template structure approved as-is -- step-by-step GL navigation, JSON schema with required premium fields, safety instruction present
- [03-01]: @hookform/resolvers/zod import path (not /zod/v4) -- targets Zod v3 explicitly; avoids version detection ambiguity in resolvers v5
- [03-01]: Static CARRIER_META constant for Phase 3 carrier picker -- avoids DB roundtrip; Phase 4+ switches to GET /api/carriers when API routes are live
- [03-01]: Placeholder step components accept control+errors props -- WizardShell compiles now, Plans 02/03 replace bodies without changing the interface
- [03-02]: Dynamic import zipcodes-us inside ZIP onBlur handler -- avoids bundling large ZIP dataset at page load; find()+stateCode (not lookup()+state as plan said)
- [03-02]: useFormContext() for setValue in step components -- no prop drilling needed; available because WizardShell uses <Form> which is FormProvider
- [03-02]: RevenueField extracted as named component -- useState/useEffect inside FormField render callback works but extraction makes hooks intent clearer
- [03-03]: Toggle card UX for coverage types and carrier selection -- more visual than checkboxes/radio, fits clean wizard aesthetic per CONTEXT.md
- [03-03]: Select All / Deselect All as cursor-pointer text links (not shadcn Button) -- less dominant visually, consistent with CONTEXT.md carrier picker spec
- [03-03]: Carrier logo placeholders as colored divs with initial letter -- no external image dependencies; Phase 7+ can swap in real logos
- [04-02]: Named SSE events (status/quote/error/complete) over unnamed data: events -- allows typed client-side dispatch without discriminant field
- [04-02]: lastKnownStatuses diff in polling loop -- only push events on status changes, prevents event floods on every 1.5s poll
- [04-02]: EventSource error guard (me.data check) -- connection-level errors fire same event with no data; must guard before JSON.parse
- [04-02]: QuoteRunClientData local type in useQuoteStream -- QuoteRun has ObjectId/Date fields unsafe for Server→Client JSON serialization; explicit serialized type avoids type errors
- [04-02]: isComplete in useEffect deps -- skips SSE subscription entirely for already-completed runs on page refresh
- [04-01]: after() from next/server used (not waitUntil from @vercel/functions) -- idiomatic for App Router; both work, after() is native Next.js 15+ pattern
- [04-01]: Phase 4 filters selectedCarriers to only 'hartford' in POST route -- other carriers dropped until Phase 5/6 wires their agents
- [04-01]: 1s sleep inserted before extracting transition in after() -- gives UI time to observe extracting state in mock mode without it being skipped
- [04-01]: CARRIER_NAMES inline lookup in route.ts -- avoids premature registry abstraction; Phase 6 switches to registry lookup
- [04-03]: JSON.parse(JSON.stringify(run)) for MongoDB→Client serialization -- converts ObjectId/Date safely; avoids manual field mapping
- [04-03]: SerializedQuoteRun exported from QuoteResultsView -- server page imports same type for Server→Client boundary contract
- [04-03]: Children slot pattern for QuoteResultCard in CarrierStatusCard -- decouples status display from quote display; Phase 5+ can pass different result cards
- [04-03]: force-dynamic on /quote/[id] -- quote run state changes after initial render; caching would show stale data
- [04-03]: Live status carrierStatuses[id] ?? initialRun.status -- SSE takes precedence; falls back to server-fetched on page refresh of completed run
- [05-01]: formatElapsed uses M:SS format (0:03, 1:15) -- consistent with Phase 5 CONTEXT.md timeline format; replaces previous "Xs / Xm Xs" in CarrierStatusCard
- [05-01]: addTimelineEvent uses functional setState for dedup -- prevents stale closure over prev state; dedup key is ${carrierId}-${status}
- [05-01]: QuoteResultsView passes carrierName/completedAt/createdAt/carrierNameMap to useQuoteStream -- required for timeline pre-population and display name lookup on page refresh
- [05-02]: AgentStatusCell separates StatusDot (top-right indicator) from StatusBadge (bottom-left label) -- clean visual hierarchy for compact grid cells
- [05-02]: StreamingTimeline uses autoScrollRef + hoverRef as useRef (not useState) -- avoids re-renders on every scroll/hover event while maintaining state correctness
- [05-02]: CompletionBanner derives completedCount/failedCount from Object.values(carrierStatuses) -- stays in sync with live SSE state without separate tracking
- [05-02]: events.length used as useEffect dependency for auto-scroll (primitive not array reference) -- avoids stale closure issues
- [05-03]: gridCarriers derived from initialRun.carrierResults (not selectedCarriers) -- carrierResults includes startedAt needed by AgentStatusCell elapsed timer
- [05-03]: Completed and failed card loops kept separate in JSX -- ordering: completed (positive result first) then failed (error + retry CTA second)
- [05-03]: page.tsx required no changes -- createdAt already in SerializedQuoteRun, passed through initialRun.createdAt as useQuoteStream runStartedAt
- [Phase 06-02]: Hiscox goal uses homepage URL (not deep-link); biBerk goal uses direct GL URL per RESEARCH.md; extractNumber() kept private; both templates include carrier-specific add-on decline instructions
- [06-01]: isMockMode passed as explicit parameter to runCarrierWithRetry -- TinyFishClient.mockMode is private; cleaner than adding a getter just for this
- [06-01]: withRetry jitterFraction=0 in unit tests -- eliminates non-determinism in backoff delay assertions
- [06-01]: promise.catch() early attachment in fake-timer tests -- prevents Node.js PromiseRejectionHandledWarning from vitest detecting rejections before catch block runs
- [06-01]: Top-level QuoteRun status computed ONCE after Promise.allSettled -- eliminates last-write-wins race between concurrent carrier completions
- [06-03]: constants.ts extracted from seed.ts for carrier data used in client components -- seed.ts chains into mongodb.ts which imports child_process; pure constants.ts has no server deps and is safe to import from client components
- [06-03]: ComingSoonCell kept inline in AgentStatusGrid (not a separate file) -- simple placeholder used in one location only; no reuse anticipated
- [06-03]: gridCarriers built as merged array (active first, Coming Soon appended) -- preserves initialRun.carrierResults order; Coming Soon appended from registry order

### Pending Todos

- User must configure MongoDB Atlas M0 cluster and set MONGODB_URI in .env.local before Phase 2
- User must get TinyFish API key and set TINYFISH_API_KEY in .env.local before Phase 2
- See .env.example for full variable reference

### Blockers/Concerns

- TinyFish auth header confirmed: X-API-Key (verified via cookbook; SPEC.md had wrong Authorization: Bearer -- client.ts uses correct header)
- TinyFish concurrent session limits unknown -- may need pLimit concurrency cap in Phase 6
- Carrier JSON response structures unknown until Playground runs succeed -- Phase 7 normalizer field maps require discovery
- User setup required: MongoDB Atlas + TinyFish credentials needed before Phase 2 executes

## Session Continuity

Last session: 2026-02-25
Stopped at: Completed 06-03-PLAN.md — Phase 6 fully complete. 8-slot 2x4 grid (3 active P0 + 5 Coming Soon), amber retry badges, fade-in/slide-up card animations, retryCounts SSE plumbing, constants.ts extraction. Human-verified 3-carrier parallel mock demo. Ready for Phase 7 (Comparison Engine).
Resume file: None
