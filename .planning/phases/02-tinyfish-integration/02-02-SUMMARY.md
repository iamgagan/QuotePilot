---
phase: 02-tinyfish-integration
plan: 02
subsystem: infra
tags: [mongodb, vitest, tdd, credits, budget-gate]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: "MongoDB getCollection helper, CreditLogEntry type, TypeScript interfaces"
provides:
  - "logCredit() function writes CreditLogEntry to creditLog MongoDB collection"
  - "getCreditSummary() reads budget state via $group aggregation"
  - "checkPreflightBudget() gates quote runs when budget insufficient"
  - "CREDITS_PER_CALL constant (10) for cost estimation"
  - "vitest test infrastructure with @/* alias resolution"
affects: [03-tinyfish-integration, 04-quote-api, 06-carrier-execution]

# Tech tracking
tech-stack:
  added: [vitest, "@vitest/coverage-v8", vitest.config.ts]
  patterns: ["TDD red-green with vi.mock for MongoDB mocking", "MongoDB Document cast pattern for typed interfaces", "process.env direct read for optional env vars with fallback (not env.ts)"]

key-files:
  created:
    - src/lib/credits.ts
    - src/lib/__tests__/credits.test.ts
    - vitest.config.ts
  modified:
    - package.json

key-decisions:
  - "getCollection<Document> cast used instead of getCollection<CreditLogEntry> — CreditLogEntry lacks index signature required by Record<string, unknown> constraint"
  - "process.env.TINYFISH_CREDIT_BUDGET read directly with fallback '17500' — avoids env.ts which throws on missing required vars"
  - "Mock-mode entries log creditsUsed=0 to exercise pipeline without burning real credits"
  - "Failed calls logged same as successful calls — credits burned regardless of agent outcome"

patterns-established:
  - "TDD with vi.mock: mock getCollection factory returns makeMockCollection() with insertOne/aggregate stubs"
  - "MongoDB cast: getCollection<Document> with typed entry variable for type-safe writes"
  - "Aggregation-first: use MongoDB $group pipeline for sums, not JS reduce on fetched docs"

requirements-completed:
  - INFRA-08
  - ORCH-10

# Metrics
duration: 8min
completed: 2026-02-24
---

# Phase 2 Plan 02: Credit Tracking Module Summary

**MongoDB credit budget gate with $group aggregation — logs every TinyFish API call's cost to creditLog collection and blocks quote runs when the 17,500-credit budget is exhausted**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-02-24T17:49:44Z
- **Completed:** 2026-02-24T17:57:00Z
- **Tasks:** 3 (RED test commit, GREEN implementation commit, TypeScript fix)
- **Files modified:** 4

## Accomplishments

- Installed vitest 4 with `@/*` path alias resolution for unit testing
- Wrote 13 failing tests covering all behavior cases before any implementation (TDD RED)
- Implemented `logCredit`, `getCreditSummary`, `checkPreflightBudget` with full TypeScript correctness (TDD GREEN)
- All 13 tests pass, TypeScript compiles clean, `npm run build` succeeds

## Task Commits

Each task was committed atomically:

1. **TDD RED: Failing test suite** - `67036f5` (test)
2. **TDD GREEN: credits.ts implementation** - `15bd6cd` (feat)

_Note: TypeScript fix (Document cast) was bundled into the GREEN commit after discovery during tsc check._

**Plan metadata:** (this commit)

## Files Created/Modified

- `src/lib/credits.ts` - Credit tracking module: logCredit, getCreditSummary, checkPreflightBudget, CREDITS_PER_CALL constant
- `src/lib/__tests__/credits.test.ts` - 13 unit tests covering all behavior cases with mocked MongoDB
- `vitest.config.ts` - Vitest config with node environment and @/* alias resolution
- `package.json` - Added vitest, @vitest/coverage-v8 devDependencies; added `test` and `test:watch` scripts

## Decisions Made

- **getCollection<Document> cast:** `CreditLogEntry` is a typed interface without an index signature, so it doesn't satisfy `Record<string, unknown>`. Using `getCollection<Document>` with a typed `entry` variable preserves correctness at the write site while satisfying the generic constraint.
- **process.env direct read for TINYFISH_CREDIT_BUDGET:** The env.ts `getEnv()` function throws on missing vars (by design). Since TINYFISH_CREDIT_BUDGET is optional with a sensible default (17500), reading `process.env.TINYFISH_CREDIT_BUDGET ?? "17500"` directly avoids unnecessary coupling to env.ts.
- **Aggregation over JS loop:** getCreditSummary uses `$group { $sum: "$creditsUsed" }` rather than fetching all documents and summing in JS — more efficient as the credit log grows.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] TypeScript generic constraint violation on getCollection<CreditLogEntry>**
- **Found during:** GREEN phase (tsc --noEmit after implementation)
- **Issue:** `getCollection<T>` requires `T extends Record<string, unknown>`. The `CreditLogEntry` interface has typed fields but no index signature, so TypeScript rejected `getCollection<CreditLogEntry>`.
- **Fix:** Changed to `getCollection<Document>` (MongoDB's base document type, which satisfies the constraint) and added explicit `const entry: Omit<CreditLogEntry, "_id">` for type-safe writes.
- **Files modified:** src/lib/credits.ts
- **Verification:** `npx tsc --noEmit` passes with zero errors; all 13 tests still pass
- **Committed in:** `15bd6cd` (GREEN implementation commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 - Bug)
**Impact on plan:** Essential TypeScript correctness fix. No scope creep.

## Issues Encountered

- `.next/lock` file from a previous build process needed to be removed before `npm run build` could run. Cleared lock and build succeeded.

## User Setup Required

None - no external service configuration required for this module in isolation. MongoDB connectivity (MONGODB_URI) is required at runtime but the module compiles and tests without it (via vi.mock).

## Next Phase Readiness

- `credits.ts` is ready for Phase 2 Plan 03 (TinyFish HTTP client) and Plan 04 (SSE streaming route) to import and call
- `checkPreflightBudget()` is the pre-flight gate to call before dispatching any TinyFish agents
- `logCredit()` must be called after every TinyFish agent call (success or failure)
- Vitest test infrastructure now in place for all future TDD plans in the project

---
*Phase: 02-tinyfish-integration*
*Completed: 2026-02-24*
