---
phase: 06-parallel-execution-and-p0-carriers
plan: "01"
subsystem: orchestration
tags: [parallel-execution, retry, exponential-backoff, sse, mock-mode]
dependency_graph:
  requires:
    - "05-03: QuoteResultsView (SSE streaming route)"
    - "02-01: TinyFishClient"
    - "02-03: Carrier registry + normalizer index"
  provides:
    - "Parallel 3-carrier fan-out via Promise.allSettled"
    - "withRetry utility (exported, unit-tested)"
    - "Top-level QuoteRun status computed once after all carriers settle"
    - "SSE retryCount propagation for client retry badge"
  affects:
    - "06-02: Goal template + normalizer integration (consumed by refactored route.ts)"
    - "06-03: Dashboard retry badge (consumes retryCount from SSE)"
tech_stack:
  added: []
  patterns:
    - "Promise.allSettled fan-out for parallel carrier execution"
    - "Exponential backoff with ±25% jitter (withRetry utility)"
    - "onRetry callback for MongoDB state updates between retries"
    - "Early promise.catch() pattern to prevent fake-timer unhandled rejection warnings in vitest"
key_files:
  created:
    - src/lib/retry.ts
    - src/lib/__tests__/retry.test.ts
  modified:
    - src/app/api/quote/route.ts
    - src/lib/tinyfish/mock/delay.ts
    - src/lib/tinyfish/mock/fixtures.ts
    - src/app/api/quote/[id]/stream/route.ts
decisions:
  - "[06-01]: isMockMode passed as explicit parameter to runCarrierWithRetry — TinyFishClient.mockMode is private; cleaner than adding a getter just for this"
  - "[06-01]: withRetry jitterFraction=0 in unit tests — eliminates non-determinism in backoff delay assertions"
  - "[06-01]: promise.catch() early attachment in fake-timer tests — prevents Node.js PromiseRejectionHandledWarning from vitest detecting rejections before catch block runs"
  - "[06-01]: Top-level QuoteRun status computed ONCE after Promise.allSettled — eliminates last-write-wins race between concurrent carrier completions"
  - "[06-01]: runCarrierWithRetry omits top-level status write — only per-carrier status updated; orchestrator determines final QuoteRun.status"
metrics:
  duration: "~7 min"
  completed_date: "2026-02-25"
  tasks_completed: 3
  files_changed: 6
---

# Phase 6 Plan 1: Parallel Carrier Fan-Out with Retry — Summary

**One-liner:** Refactored POST /api/quote from Hartford-only to all-carrier parallel dispatch via Promise.allSettled + withRetry exponential backoff (2s/4s/8s), with correct top-level status computation and SSE retryCount propagation.

## What Was Built

### Task 1: withRetry Utility + Route Refactor (commit 38269f4)

**`src/lib/retry.ts`** — Generic async retry utility:
- `withRetry<T>(fn, options)` with `maxRetries=3`, `baseDelayMs=2000`, `jitterFraction=0.25`
- Backoff schedule: 2s → 4s → 8s per attempt (baseDelayMs * 2^attempt)
- `onRetry(attempt, error)` callback awaited between attempts — lets caller update MongoDB retryCount
- Re-throws the original error on exhaustion (no wrapping)

**`src/app/api/quote/route.ts`** — Core orchestration upgrade:
- Removed Hartford-only filter (`c === "hartford"`) — passes all selected carriers
- Returns 400 if no carriers selected (instead of silently defaulting to Hartford)
- `getCarrierById` from registry replaces inline `CARRIER_NAMES` map for display names
- `normalize()` replaces direct `normalizeHartford()` call
- `runCarrierWithRetry()` function: wraps `withRetry` around the TinyFish agent call, handles queued→running→extracting→completed|failed transitions with per-carrier MongoDB updates
- `Promise.allSettled` fan-out: all carriers dispatched simultaneously in `after()` callback
- Top-level `QuoteRun.status` computed ONCE after all carriers settle (prevents race condition)

**`src/lib/tinyfish/mock/fixtures.ts`** — Updated premiums per CONTEXT.md:
- Hartford: $450/mo, $5400/yr
- Hiscox: $380/mo, $4560/yr
- biBerk: $520/mo, $6240/yr

### Task 2: withRetry Unit Tests (commit 8b55a56)

**`src/lib/__tests__/retry.test.ts`** — 6 test cases:
1. Returns immediately on first success (no retries)
2. Retries up to maxRetries then throws (4 total calls)
3. Succeeds after 2 failures (3 total calls)
4. Calls onRetry with correct attempt number and error
5. Applies exponential backoff delays (2000ms → 4000ms → 8000ms)
6. Re-throws the original error after exhaustion

All tests use `vi.useFakeTimers()` for backoff verification — no real-time waits.

### Task 3: Staggered Mock Delays + SSE retryCount (commit 62aec43)

**`src/lib/tinyfish/mock/delay.ts`** — Staggered P0 carrier delays:
- `MOCK_DELAYS` record: `{ hartford: 2000, hiscox: 4000, biberk: 6000 }`
- `getMockDelay` uses carrier-specific delay if present; random 2-5s for unknown carriers
- Failure simulation (TINYFISH_MOCK_FAIL) unchanged

**`src/app/api/quote/[id]/stream/route.ts`** — SSE status events now include `retryCount`:
- Status events (queued/running/extracting) now emit `retryCount: result.retryCount`
- Failed events already had retryCount — now status events have it too for live retry badge

## Verification Results

- `npx tsc --noEmit`: PASS (0 errors)
- `npm run test`: PASS (41/41 tests)
  - 6 new retry tests in `retry.test.ts`
  - 35 existing tests unchanged
- route.ts: no `c === "hartford"` filter
- route.ts: `Promise.allSettled` present
- route.ts: `withRetry` imported and used
- route.ts: top-level status computed once via `anyCompleted`/`allFailed`
- delay.ts: `MOCK_DELAYS` map exported
- stream/route.ts: `retryCount` in status events

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] TinyFishClient.mockMode is private — no isMockMode getter exists**
- **Found during:** Task 1 TypeScript compilation
- **Issue:** Plan's interface description listed `get isMockMode(): boolean` as a public getter, but the actual TinyFishClient only has `private readonly mockMode`. Adding a getter to the client would require modifying a file outside this plan's scope.
- **Fix:** Pass `isMockMode` as an explicit parameter to `runCarrierWithRetry(...)` — captured once from `process.env.TINYFISH_MOCK_MODE` in the `after()` callback (same place the client is constructed). Clean and avoids unnecessary API surface on TinyFishClient.
- **Files modified:** `src/app/api/quote/route.ts`
- **Commit:** 38269f4

**2. [Rule 1 - Bug] Vitest unhandled rejection warnings with fake timers**
- **Found during:** Task 2 test execution
- **Issue:** Tests that advance fake timers with `vi.advanceTimersByTimeAsync()` trigger `PromiseRejectionHandledWarning` from Node.js when `withRetry` creates async rejections. Vitest v4 treats these as fatal unhandled errors (exit code 1) even though the catch block properly handles them.
- **Fix:** Attach `promise.catch(() => {})` immediately after creating the withRetry promise in tests that exhaust all retries. This registers a no-op handler synchronously, suppressing the warning without hiding real test failures. Tests that succeed (tests 3 and 4) don't need this since there's no rejection to handle at test end.
- **Files modified:** `src/lib/__tests__/retry.test.ts`
- **Commit:** 8b55a56

## Self-Check: PASSED

All created files found on disk. All task commits verified in git log.

| Check | Result |
|-------|--------|
| src/lib/retry.ts | FOUND |
| src/lib/__tests__/retry.test.ts | FOUND |
| src/app/api/quote/route.ts | FOUND |
| src/lib/tinyfish/mock/delay.ts | FOUND |
| commit 38269f4 (Task 1) | FOUND |
| commit 8b55a56 (Task 2) | FOUND |
| commit 62aec43 (Task 3) | FOUND |
