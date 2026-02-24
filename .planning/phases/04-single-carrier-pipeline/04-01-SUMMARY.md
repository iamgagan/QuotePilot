---
phase: 04-single-carrier-pipeline
plan: 01
subsystem: api
tags: [next.js, mongodb, tinyfish, after, sse, quote-run]

# Dependency graph
requires:
  - phase: 02-tinyfish-integration
    provides: TinyFishClient, buildGoal, normalizeHartford, credits module
  - phase: 03-intake-wizard
    provides: WizardShell component with BusinessProfileFormData schema

provides:
  - POST /api/quote endpoint that creates QuoteRun and dispatches Hartford agent via after()
  - GET /api/quote/[id] endpoint that returns full QuoteRun document
  - WizardShell form submission wired to POST + redirect with spinner UX

affects:
  - 04-02-results-page
  - 05-sse-streaming
  - 06-multi-carrier

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "after() from next/server for background agent dispatch post-HTTP-response"
    - "maxDuration=300 on POST route so after() inherits Vercel's 5-min limit"
    - "arrayFilters with $[elem] pattern for updating nested CarrierResult array elements in MongoDB"
    - "async params in Next.js 15/16 GET handlers: const { id } = await params"
    - "Phase 4 carrier filter: only 'hartford' passes through selectedCarriers filter"

key-files:
  created:
    - src/app/api/quote/route.ts
    - src/app/api/quote/[id]/route.ts
  modified:
    - src/components/quote-form/WizardShell.tsx

key-decisions:
  - "after() used (not waitUntil) — next/server's after() is the Next.js 15+ native equivalent; waitUntil from @vercel/functions also valid but after() is idiomatic for App Router"
  - "Phase 4 filters selectedCarriers to only hartford — other carriers are skipped until Phase 5/6 implements them"
  - "after() delay of 1s inserted before extracting transition — allows the UI to observe the extracting state; without it extracting is skipped too fast in mock mode"
  - "CARRIER_NAMES lookup table in route.ts instead of registry — Phase 6 will switch to registry lookup; avoids premature abstraction"

patterns-established:
  - "POST /api/quote pattern: validate -> budget check -> insert profile -> insert QuoteRun -> after() dispatch -> return 201"
  - "Carrier status lifecycle in after(): queued -> running -> (agent runs) -> extracting -> completed/failed"
  - "arrayFilters: [{ 'elem.carrierId': carrierId }] for updating specific carrier in carrierResults array"

requirements-completed:
  - ORCH-01
  - ORCH-02
  - ORCH-03
  - ORCH-12

# Metrics
duration: 3min
completed: 2026-02-24
---

# Phase 4 Plan 01: API Routes + WizardShell Submission Summary

**POST /api/quote with after() background Hartford dispatch and GET /api/quote/[id] fetch, wired to WizardShell form with loading spinner and redirect**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-02-24T23:25:55Z
- **Completed:** 2026-02-24T23:28:29Z
- **Tasks:** 2
- **Files modified:** 3 (2 created, 1 modified)

## Accomplishments

- POST /api/quote creates BusinessProfile + QuoteRun in MongoDB, dispatches Hartford TinyFish agent via after(), and returns 201 with quoteRunId immediately — no blocking
- Hartford agent transitions carrier status queued -> running -> extracting -> completed (or failed) in the background, persisting normalized quote to MongoDB
- GET /api/quote/[id] fetches full QuoteRun document with proper ObjectId validation and async params (Next.js 15/16 pattern)
- WizardShell onSubmit replaced with async fetch to POST /api/quote — shows Loader2 spinner + disables button during submission, redirects to /quote/{id} on success

## Task Commits

Each task was committed atomically:

1. **Task 1: POST /api/quote route + WizardShell submission wiring** - `fb7dacc` (feat)
2. **Task 2: GET /api/quote/[id] route** - `0631d2a` (feat)

## Files Created/Modified

- `src/app/api/quote/route.ts` — POST handler: creates QuoteRun, dispatches Hartford via after(), returns 201 with quoteRunId; maxDuration=300 ensures after() budget on Vercel
- `src/app/api/quote/[id]/route.ts` — GET handler: fetches QuoteRun by ObjectId, 404 if missing, 400 on invalid ID; async params pattern for Next.js 15/16
- `src/components/quote-form/WizardShell.tsx` — onSubmit wired to POST /api/quote; isSubmitting state + Loader2 spinner + router.push on success

## Decisions Made

- **after() vs waitUntil():** Used `after` from `next/server` (Next.js 15+ native) rather than `waitUntil` from `@vercel/functions`. Both work; `after()` is idiomatic for App Router and avoids an extra import.
- **Phase 4 carrier filter:** `selectedCarriers` is filtered to only `"hartford"` in the POST route. Other carriers in the form submission are silently dropped; they'll be supported in Phase 5/6 when their agents and normalizers are wired up.
- **1s extracting delay:** Added a 1-second sleep before transitioning to "extracting" so the UI can observe that state in mock mode. Without the delay, the mock agent (~2-5s) completes too fast for "extracting" to be visible.
- **CARRIER_NAMES inline table:** Used a simple `Record<string, string>` in route.ts rather than importing from the carrier registry. The registry lookup will be added in Phase 6 when the registry is expanded.

## Deviations from Plan

None — plan executed exactly as written. The `after()` import from `next/server` (plan specified same source) compiled cleanly. TypeScript check: zero errors. Build: clean with both routes registered as Dynamic.

## Issues Encountered

None. `npm run build` showed MongoDB DNS errors during static generation — expected behavior since MONGODB_URI points to Atlas and there's no network access in the build environment. These are non-fatal warnings; dynamic routes don't need a DB connection at build time.

## User Setup Required

None — no new external service configuration required. MONGODB_URI and TINYFISH_API_KEY were already noted in .env.example from Phase 2.

## Next Phase Readiness

- POST /api/quote and GET /api/quote/[id] are production-ready (pending Atlas connectivity)
- WizardShell submits and redirects to `/quote/{quoteRunId}`
- The `/quote/[id]` page (next plan) can call GET /api/quote/[id] for initial QuoteRun state
- Phase 4 Plan 02 (results page with status polling) can build directly on top of this

---
*Phase: 04-single-carrier-pipeline*
*Completed: 2026-02-24*
