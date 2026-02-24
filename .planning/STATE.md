# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-23)

**Core value:** A small business owner enters their info once and watches real insurance quotes stream in from multiple carriers simultaneously, culminating in a side-by-side comparison they can actually understand.
**Current focus:** Phase 2: TinyFish Integration and Safety Rails

## Current Position

Phase: 2 of 9 (TinyFish Integration and Safety Rails) -- IN PROGRESS
Plan: 2 of 4 in Phase 2 -- plan 02 complete
Status: Phase 2 in progress -- credit tracking TDD complete, awaiting client wrapper (plan 01) and carrier registry (plan 03)
Last activity: 2026-02-24 -- Completed Phase 2 Plan 02 (credit tracking TDD: logCredit, getCreditSummary, checkPreflightBudget)

Progress: [█░░░░░░░░░] 12%

## Performance Metrics

**Velocity:**
- Total plans completed: 4
- Average duration: 4 min
- Total execution time: 0.27 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-foundation | 3/3 | ~8 min | ~3 min |
| 02-tinyfish-integration | 1/4 | ~8 min | ~8 min |

**Recent Trend:**
- Last 5 plans: 4 min, 2 min, 2 min, 8 min
- Trend: TDD plans take ~2-3x longer due to red-green cycle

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

### Pending Todos

- User must configure MongoDB Atlas M0 cluster and set MONGODB_URI in .env.local before Phase 2
- User must get TinyFish API key and set TINYFISH_API_KEY in .env.local before Phase 2
- See .env.example for full variable reference

### Blockers/Concerns

- TinyFish auth header (X-API-Key vs Authorization: Bearer) must be verified in Playground before Phase 2 coding
- TinyFish concurrent session limits unknown -- may need pLimit concurrency cap in Phase 6
- Carrier JSON response structures unknown until Playground runs succeed -- Phase 7 normalizer field maps require discovery
- User setup required: MongoDB Atlas + TinyFish credentials needed before Phase 2 executes

## Session Continuity

Last session: 2026-02-24
Stopped at: Completed Phase 2 Plan 02 -- credit tracking TDD (src/lib/credits.ts, src/lib/__tests__/credits.test.ts), vitest infrastructure. 13 tests pass. Phase 2 Plan 02 COMPLETE. Next: Phase 2 Plan 01 (TinyFish client wrapper) or Plan 03 (carrier registry).
Resume file: None
