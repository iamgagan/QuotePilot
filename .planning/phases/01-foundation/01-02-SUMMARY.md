---
phase: 01-foundation
plan: 02
subsystem: types-and-db
tags: [typescript, mongodb, interfaces, singleton, hmr]

# Dependency graph
requires:
  - "01-01"
provides:
  - "All shared TypeScript interfaces importable from @/types"
  - "BusinessProfile, NormalizedQuote, CarrierResult, QuoteRun, CreditLogEntry interfaces"
  - "EntityType, CoverageType, QuoteRunStatus, CarrierResultStatus type unions"
  - "MongoDB connection singleton at @/lib/db/mongodb with HMR-safe global guard"
  - "getCollection<T>() typed helper for type-safe collection access"
affects:
  - "02-tinyfish-client (imports BusinessProfile, CarrierResult)"
  - "03-ui-foundation (imports BusinessProfile, CoverageType)"
  - "all subsequent phases (every module that touches domain data)"

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Pattern: number | null for NormalizedQuote financial fields -- prevents ranking corruption when carrier data is partial"
    - "Pattern: global._mongoClientPromise guard -- prevents HMR connection storms in next dev"
    - "Pattern: getCollection<T>(name) typed helper -- type-safe MongoDB collection access"
    - "Pattern: MONGODB_DB env var with quotepilot fallback -- consistent with MONGODB_URI approach"

key-files:
  created:
    - "src/types/index.ts"
    - "src/lib/db/mongodb.ts"
  modified: []

key-decisions:
  - "NormalizedQuote financial fields typed as number | null (not plain number) -- prevents Phase 7 normalizer from returning 0 for missing data which would corrupt rankings"
  - "MongoDB singleton throws at import time if MONGODB_URI is unset -- fail-fast is better than a silent 500 on first DB request"
  - "getCollection helper uses MONGODB_DB env var with quotepilot fallback -- avoids hardcoding database name in multiple files"

# Metrics
duration: 2min
completed: 2026-02-24
---

# Phase 1 Plan 02: TypeScript Interfaces and MongoDB Singleton Summary

**All 5 domain interfaces and 4 type unions compiled with zero errors; MongoDB connection singleton with HMR-safe global guard and typed getCollection helper ready for use across all subsequent phases**

## Performance

- **Duration:** 2 min
- **Started:** 2026-02-24T03:33:51Z
- **Completed:** 2026-02-24T03:35:37Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments

- Created `src/types/index.ts` with all shared TypeScript interfaces: BusinessProfile, NormalizedQuote, CarrierResult, QuoteRun, CreditLogEntry, plus EntityType, CoverageType, QuoteRunStatus, CarrierResultStatus type unions
- NormalizedQuote financial fields (monthlyPremium, annualPremium, perOccurrenceLimit, aggregateLimit, deductible) typed as `number | null` — the critical architectural decision preventing Phase 7 ranking corruption
- Created `src/lib/db/mongodb.ts` with global._mongoClientPromise guard for HMR safety, maxPoolSize=10 (Atlas M0 friendly), and typed getCollection<T>() helper
- All files compile with zero TypeScript errors; `npm run build` passes

## Task Commits

Each task was committed atomically:

1. **Task 1: Create TypeScript interfaces for all domain types** - `11993db` (feat)
2. **Task 2: Implement MongoDB connection singleton with HMR-safe global guard** - `c7da5a8` (feat)

## Files Created/Modified

- `src/types/index.ts` (122 lines) - All shared TypeScript interfaces and type unions
- `src/lib/db/mongodb.ts` (58 lines) - MongoDB connection singleton with HMR guard and getCollection helper

## Decisions Made

- **number | null on NormalizedQuote financial fields:** The SPEC defines these as plain `number`, but when a carrier response omits a field, the normalizer would be forced to return `0`. A quote with `monthlyPremium: 0` would rank #1 (cheapest) — a silent data corruption. Using `number | null` + `isPartial: boolean` lets the Phase 7 ranker exclude partial quotes from price scoring and display a "partial" badge instead.
- **Fail-fast MONGODB_URI check:** The singleton throws immediately if `process.env.MONGODB_URI` is unset. This surfaces the configuration error at server startup rather than silently crashing on the first DB request with an unhelpful 500.
- **MONGODB_DB env var with fallback:** `process.env.MONGODB_DB ?? "quotepilot"` keeps the database name configurable without requiring a mandatory env var for development.

## Deviations from Plan

None — plan executed exactly as written. Both files match the reference implementations in 01-RESEARCH.md Code Examples section verbatim (with added documentation comments).

## Issues Encountered

- Shell `!` character escaped by zsh when using `node -e` inline verification scripts. Worked around by writing verification scripts to /tmp and running those instead. Not a project issue.

## User Setup Required

- Set `MONGODB_URI` in `.env.local` to connect to Atlas cluster (see .env.local.example format in 01-RESEARCH.md)
- Optionally set `MONGODB_DB` (defaults to "quotepilot")
- Atlas Network Access allow-list must include your development IP or 0.0.0.0/0

## Next Phase Readiness

- All domain types importable from `@/types` for Phase 2 (TinyFish client) and Phase 3 (UI forms)
- MongoDB singleton ready for Phase 4 API routes and Phase 5 SSE streaming
- Phase 1 Plan 03 (environment variable wiring + .env.local setup) can proceed immediately

---
*Phase: 01-foundation*
*Completed: 2026-02-24*

## Self-Check: PASSED

- FOUND: src/types/index.ts (122 lines, all 5 interfaces + 4 type unions present)
- FOUND: src/lib/db/mongodb.ts (58 lines, all required patterns verified)
- FOUND: .planning/phases/01-foundation/01-02-SUMMARY.md
- FOUND: commit 11993db (feat(01-02): create TypeScript domain interfaces)
- FOUND: commit c7da5a8 (feat(01-02): implement MongoDB connection singleton with HMR-safe global guard)
- TypeScript compiler: zero errors
- npm run build: passes (2 static pages generated)
