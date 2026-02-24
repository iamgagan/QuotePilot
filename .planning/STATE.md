# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-23)

**Core value:** A small business owner enters their info once and watches real insurance quotes stream in from multiple carriers simultaneously, culminating in a side-by-side comparison they can actually understand.
**Current focus:** Phase 3: First Carrier, First Quote (Hartford end-to-end)

## Current Position

Phase: 3 of 9 (First Carrier, First Quote) -- IN PROGRESS
Plan: 2 of N in Phase 3 -- Plan 02 complete (Step1Basics + IndustryCombobox + Step2Details)
Status: Phase 3 Plan 02 COMPLETE -- Step1 (name/industry/entity/ZIP/state with auto-fill) + Step2 (revenue/employees/years/claims). Plan 03 next (Step3Coverage + Step4Carriers).
Last activity: 2026-02-24 -- Completed Phase 3 Plan 02 (IndustryCombobox, Step1Basics with ZIP-to-state, Step2Details with revenue formatting)

Progress: [████░░░░░░] 27%

## Performance Metrics

**Velocity:**
- Total plans completed: 7
- Average duration: 4 min
- Total execution time: 0.45 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-foundation | 3/3 | ~8 min | ~3 min |
| 02-tinyfish-integration | 4/4 | ~20 min | ~5 min |
| 03-intake-wizard | 2/N | ~8 min | ~4 min |

**Recent Trend:**
- Last 5 plans: 3 min, 6 min, 3 min, 5 min, 3 min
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
Stopped at: Completed Phase 3 Plan 02 -- IndustryCombobox (shadcn Popover+Command), Step1Basics (5 fields with ZIP-to-state auto-fill via zipcodes-us find()), Step2Details (revenue $X,XXX formatting, employees, years, claims checkbox). Build passes. Next: Phase 3 Plan 03 (Step3Coverage + Step4Carriers implementations).
Resume file: None
