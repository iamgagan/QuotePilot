# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-23)

**Core value:** A small business owner enters their info once and watches real insurance quotes stream in from multiple carriers simultaneously, culminating in a side-by-side comparison they can actually understand.
**Current focus:** Phase 2: TinyFish Integration and Safety Rails

## Current Position

Phase: 2 of 9 (TinyFish Integration and Safety Rails) -- IN PROGRESS
Plan: 3 of 4 in Phase 2 -- plans 01 + 02 + 03 complete
Status: Phase 2 in progress -- TinyFish client + SSE parser + mock fixtures complete (01), credit tracking TDD complete (02), carrier registry + Hartford goal template + normalizers complete (03), awaiting Phase 2 Plan 04
Last activity: 2026-02-24 -- Completed Phase 2 Plan 03 (carrier registry, Hartford goal template, Hartford normalizer, 7-carrier stubs)

Progress: [██░░░░░░░░] 18%

## Performance Metrics

**Velocity:**
- Total plans completed: 5
- Average duration: 4 min
- Total execution time: 0.32 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-foundation | 3/3 | ~8 min | ~3 min |
| 02-tinyfish-integration | 3/4 | ~17 min | ~6 min |

**Recent Trend:**
- Last 5 plans: 2 min, 2 min, 8 min, 3 min, 6 min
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

Last session: 2026-02-24
Stopped at: Completed Phase 2 Plan 03 -- Carrier registry with auto-seed (src/lib/carriers/registry.ts + seed.ts), Hartford goal template (src/lib/tinyfish/goals/hartford.ts), goal builder registry with 7 stubs (goals/index.ts), Hartford normalizer with defensive extractNumber() (src/lib/carriers/normalizers/hartford.ts), normalizer dispatcher with 7 stubs (normalizers/index.ts). npm run build passes. Phase 2 Plan 03 COMPLETE. Next: Phase 2 Plan 04.
Resume file: None
