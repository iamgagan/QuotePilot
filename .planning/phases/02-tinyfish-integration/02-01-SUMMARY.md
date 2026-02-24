---
phase: 02-tinyfish-integration
plan: 01
subsystem: infra
tags: [tinyfish, sse, mock, fetch, abortcontroller, mongodb]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: "types/index.ts (CreditLogEntry, BusinessProfile), lib/env.ts (getEnv), lib/db/mongodb.ts (getCollection)"
provides:
  - "TinyFishClient class with run() and runSSE() public methods and mock gate"
  - "parseSSEStream function with chunk-safe SSE buffering"
  - "Mock fixture data for all 8 carriers (Mario's Pizza test values)"
  - "getMockDelay helper with configurable delay and TINYFISH_MOCK_FAIL failure simulation"
affects:
  - "02-02: credits.ts + carrier registry (TinyFishClient is the integration point)"
  - "02-03: Hartford goal template (TinyFishRequest.carrierId field used)"
  - "Phase 4: SSE orchestration route (imports TinyFishClient)"
  - "Phase 6: retry/concurrency layer (wraps TinyFishClient.runSSE)"

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Mock gate pattern: mockMode flag at class level, dispatches to runMock() before runLive()"
    - "Chunk-safe SSE parsing: buffer + split on newline, keep last incomplete line in buffer"
    - "Dynamic imports for mock modules: keeps mock code tree-shakeable from production bundles"
    - "type-only circular import: stream-parser imports TinyFishEvent/TinyFishResult from client as import type"
    - "AbortController timeout: clearTimeout in finally block prevents dangling timers"

key-files:
  created:
    - src/lib/tinyfish/client.ts
    - src/lib/tinyfish/stream-parser.ts
    - src/lib/tinyfish/mock/fixtures.ts
    - src/lib/tinyfish/mock/delay.ts
  modified:
    - src/lib/db/mongodb.ts

key-decisions:
  - "TinyFishClient constructor takes mockMode flag (not reading env.ts at import time) — avoids server crash on startup when TINYFISH_API_KEY not set, per Pitfall 5 in RESEARCH.md"
  - "stream-parser.ts uses import type from client.ts — type-only circular import erased at runtime, no runtime circular dependency"
  - "getCollection<T> constraint changed from Record<string,unknown> to Record<string,any> — CreditLogEntry with ObjectId fields didn't satisfy the stricter constraint (pre-existing build breakage)"
  - "Dynamic import of mock modules in runMock() — tree-shaking keeps fixtures/delay out of production bundle"
  - "carrierId optional field on TinyFishRequest (not extracted from URL) — cleaner than URL-to-carrier mapping, ignored by live path"

patterns-established:
  - "All TinyFish requests use X-API-Key header (NOT Authorization: Bearer — SPEC.md had wrong header)"
  - "Live endpoint: https://agent.tinyfish.ai/v1/automation/run-sse (TINYFISH_BASE_URL env overrides for tests)"
  - "Credit logging is NOT in TinyFishClient — calling code (Phase 4 route) handles logCredit() after client returns"
  - "TINYFISH_MOCK_FAIL=<carrierId> env var triggers AGENT_FAILED error for specific carrier in mock mode"

requirements-completed:
  - INFRA-03
  - ORCH-09

# Metrics
duration: 3min
completed: 2026-02-24
---

# Phase 2 Plan 1: TinyFish Client + SSE Parser + Mock Fixtures Summary

**TinyFishClient with live SSE streaming (X-API-Key auth, AbortController timeout) and mock gate returning realistic 8-carrier fixture data via dynamic imports**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-24T17:49:41Z
- **Completed:** 2026-02-24T17:52:44Z
- **Tasks:** 2
- **Files modified:** 5 (4 created, 1 fixed)

## Accomplishments
- TinyFishClient class with mock gate (runMock/runLive dispatch), 5-minute AbortController timeout, correct X-API-Key auth header, and TINYFISH_BASE_URL env override for tests
- parseSSEStream with chunk-safe buffering — buffers across TCP boundaries, splits on newlines, keeps incomplete last line in buffer to prevent the most common SSE parsing bug
- 8-carrier mock fixtures with realistic Mario's Pizza quote data (premiums, limits, deductibles, coverages, exclusions) plus TINYFISH_MOCK_FAIL failure simulation

## Task Commits

Each task was committed atomically:

1. **Task 1: SSE stream parser and mock helpers** - `a1790d9` (feat)
2. **Task 2: TinyFishClient with run()/runSSE() and mock gate** - `ab7f016` (feat + fix)

## Files Created/Modified
- `src/lib/tinyfish/client.ts` - TinyFishClient class + TinyFishRequest/Result/Event interfaces
- `src/lib/tinyfish/stream-parser.ts` - parseSSEStream function with chunk-safe buffering
- `src/lib/tinyfish/mock/fixtures.ts` - CARRIER_FIXTURES map + getMockFixture() for all 8 carriers
- `src/lib/tinyfish/mock/delay.ts` - getMockDelay() with 2-5s random delay and MOCK_FAIL simulation
- `src/lib/db/mongodb.ts` - Fixed getCollection<T> type constraint (bug fix)

## Decisions Made
- TinyFishClient constructor takes `mockMode: boolean` argument instead of reading `process.env.TINYFISH_MOCK_MODE` internally — caller controls mock state, avoids env.ts import (which throws at startup without TINYFISH_API_KEY)
- `carrierId` is an optional field on `TinyFishRequest` (QuotePilot internal, never sent to TinyFish API) — cleaner than parsing URL to infer carrier, mock path uses it for fixture lookup
- `import type { TinyFishEvent, TinyFishResult }` in stream-parser.ts — type-only import erased at runtime, resolves the client↔stream-parser circular reference without a shared types file

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed getCollection<T> constraint rejecting ObjectId-containing interfaces**
- **Found during:** Task 2 build verification (npm run build)
- **Issue:** `getCollection<T extends Record<string, unknown>>` rejected `CreditLogEntry` which contains `ObjectId` fields — TypeScript strict mode doesn't consider `ObjectId` assignable to `unknown` in an index signature context
- **Fix:** Changed constraint to `Record<string, any>` (matching MongoDB driver's own `Document` type)
- **Files modified:** `src/lib/db/mongodb.ts`
- **Verification:** `npm run build` passes with zero errors after fix
- **Committed in:** `ab7f016` (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 - Bug)
**Impact on plan:** Pre-existing build breakage in Phase 1's mongodb.ts. Fix was minimal (constraint loosening). No scope creep.

## Issues Encountered
- `stream-parser.ts` imports types from `client.ts` which imports `parseSSEStream` from `stream-parser.ts` — resolved using `import type` (type-only import erased at runtime) to avoid circular runtime dependency

## User Setup Required
None - no external service configuration required for this plan. TinyFishClient in mock mode works without TINYFISH_API_KEY (the constructor receives it as an argument, not from env.ts at import time).

Note: Live mode requires `TINYFISH_API_KEY` in `.env.local` — this will be needed when Phase 4 API route instantiates the client.

## Next Phase Readiness
- TinyFishClient is ready for Phase 2 Plan 02 (credits.ts + carrier registry)
- Mock mode fully operational — SSE streaming and loading states testable without API credits
- All 8 carrier fixtures available; TINYFISH_MOCK_FAIL failure simulation works
- `npm run build` passes cleanly

---
*Phase: 02-tinyfish-integration*
*Completed: 2026-02-24*
