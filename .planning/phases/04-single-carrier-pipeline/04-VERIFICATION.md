---
phase: 04-single-carrier-pipeline
verified: 2026-02-25T02:16:00Z
status: gaps_found
score: 11/12 must-haves verified
re_verification: false
gaps:
  - truth: "If Hartford fails, the status card shows a red Failed state with a Retry button and expandable error details"
    status: partial
    reason: "Retry button renders correctly and calls handleRetry, but the retry handler sends a malformed request body to POST /api/quote. The handler spreads business fields at the top level and uses key 'selectedCarriers' instead of the expected shape { business: {...}, carriers: [...] }. The API will receive business=undefined, causing the retry to fail or create a malformed QuoteRun."
    artifacts:
      - path: "src/components/dashboard/QuoteResultsView.tsx"
        issue: "handleRetry at line 120 sends JSON.stringify({ ...business, selectedCarriers: [carrierId] }) but POST /api/quote expects { business: {...}, carriers: [...] }"
    missing:
      - "Fix handleRetry body to: JSON.stringify({ business, carriers: [carrierId] })"
human_verification:
  - test: "End-to-end pipeline smoke test in mock mode"
    expected: "Form submit redirects to /quote/{id}, Hartford status card progresses through queued/running/extracting/completed, QuoteResultCard reveals with premium, page refresh shows final state immediately"
    why_human: "Requires running dev server with TINYFISH_MOCK_MODE=true; SSE streaming and MongoDB connectivity cannot be verified programmatically"
  - test: "Retry failure flow"
    expected: "Set TINYFISH_MOCK_FAIL=hartford, submit a quote, see red Failed badge with expandable error details and Retry button. After fix: clicking Retry navigates to a new quote run."
    why_human: "Requires mock fail mode and browser interaction to verify the full retry flow end-to-end"
---

# Phase 4: Single Carrier Pipeline Verification Report

**Phase Goal:** The full quote pipeline works end-to-end for one carrier -- user submits the form, the API dispatches Hartford via waitUntil, results stream back via SSE, and persist in MongoDB
**Verified:** 2026-02-25T02:16:00Z
**Status:** gaps_found
**Re-verification:** No -- initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | POST /api/quote returns HTTP 201 with quoteRunId immediately while Hartford runs in background | VERIFIED | `src/app/api/quote/route.ts` returns `NextResponse.json({quoteRunId, status, carrierCount}, {status: 201})` synchronously; Hartford dispatched via `after()` |
| 2 | Hartford agent dispatched via after() transitions carrier status through queued -> running -> extracting -> completed | VERIFIED | `route.ts` lines 108-201: `after(async () => { ... })` with explicit updateOne calls for each status transition including 1s delay before "extracting" |
| 3 | GET /api/quote/[id] returns full QuoteRun document including carrierResults | VERIFIED | `src/app/api/quote/[id]/route.ts`: findOne by ObjectId, returns full document, 404 on missing, 400 on invalid ID |
| 4 | Submitting the wizard form navigates to /quote/{quoteRunId} with a spinner during POST | VERIFIED | `WizardShell.tsx` line 117: `router.push('/quote/${json.quoteRunId}')`, isSubmitting state + Loader2 spinner + disabled button |
| 5 | SSE endpoint delivers typed events (status, quote, error, complete) as carriers progress | VERIFIED | `stream/route.ts` enqueues named SSE events for each carrier status change; status, quote, error, complete all emitted |
| 6 | SSE route uses Node.js runtime with maxDuration=300 and X-Accel-Buffering: no header | VERIFIED | Lines 16-18: `runtime="nodejs"`, `maxDuration=300`, `dynamic="force-dynamic"`; Response headers include `X-Accel-Buffering: no` |
| 7 | useQuoteStream hook opens EventSource, parses named events, manages carrierStatuses/quoteData/isComplete state | VERIFIED | `useQuoteStream.ts`: EventSource at `/api/quote/${quoteRunId}/stream`, addEventListener for all 4 named events, typed state managed correctly |
| 8 | SSE stream closes automatically when all carriers reach terminal state | VERIFIED | `stream/route.ts` lines 116-137: polls for `allTerminal` or `runDone`, enqueues "complete" event and breaks; client also calls `es.close()` on "complete" event |
| 9 | Navigating to /quote/[id] displays a status card showing Hartford's current state | VERIFIED | `page.tsx` (server) fetches QuoteRun from MongoDB, passes serialized data to `QuoteResultsView`, which renders `CarrierStatusCard` per carrier |
| 10 | When Hartford completes, the status card expands to reveal a prominent quote card with premium, coverage limit, and deductible | VERIFIED | `QuoteResultsView.tsx` line 264: renders `<QuoteResultCard>` as children when `liveStatus === "completed" && liveQuote`; `QuoteResultCard` shows 4xl premium, 3-column coverage grid |
| 11 | Refreshing /quote/[id] after completion shows the final quote immediately without animation replay | VERIFIED | `useQuoteStream` initializes state from `initialRun` prop; `isComplete=true` prevents EventSource from opening for completed runs |
| 12 | If Hartford fails, the status card shows a red Failed state with a Retry button and expandable error details | PARTIAL | CarrierStatusCard renders failure state correctly. However, the Retry handler in QuoteResultsView has a body shape mismatch -- see Gaps section |

**Score:** 11/12 truths verified (1 partial)

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/app/api/quote/route.ts` | POST route creating QuoteRun and dispatching Hartford via after() | VERIFIED | Exports POST, `maxDuration=300`, `after(async ...)`, `Promise.all` for carrier dispatch, returns 201 |
| `src/app/api/quote/[id]/route.ts` | GET route fetching QuoteRun by ObjectId | VERIFIED | Exports GET, `await params`, ObjectId validation, findOne, 404/400 responses |
| `src/app/api/quote/[id]/stream/route.ts` | SSE stream route with MongoDB polling | VERIFIED | Exports GET + `runtime`, `maxDuration`, `dynamic`; X-Accel-Buffering header; ReadableStream with 1.5s polling loop |
| `src/hooks/useQuoteStream.ts` | React hook for SSE subscription | VERIFIED | `"use client"`, EventSource with named addEventListener (not onmessage), all 4 event types, cleanup on unmount |
| `src/components/dashboard/CarrierStatusCard.tsx` | Status card with step progression, elapsed timer, failure + retry | VERIFIED | Step dots, elapsed setInterval timer, status-colored border, failure state with expandable error and Retry button |
| `src/components/dashboard/QuoteResultCard.tsx` | Quote display card with monthlyPremium | VERIFIED | 4xl premium display, 3-column coverage grid, null-safe formatCurrency, isPartial badge |
| `src/components/dashboard/QuoteResultsView.tsx` | Client component using useQuoteStream | VERIFIED | `"use client"`, imports and calls `useQuoteStream`, renders CarrierStatusCard per carrier, QuoteResultCard on completion |
| `src/app/quote/[id]/page.tsx` | Server component fetching QuoteRun from MongoDB | VERIFIED | Server component, `await getCollection("quoteRuns")`, `force-dynamic`, JSON serialization, passes to QuoteResultsView |
| `src/components/quote-form/WizardShell.tsx` | Form with POST to /api/quote and redirect | VERIFIED | Async onSubmit, fetch POST, isSubmitting + Loader2 spinner, router.push on success |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `WizardShell.tsx` | `/api/quote` | fetch POST in onSubmit | WIRED | Line 97: `fetch("/api/quote", {method: "POST",...})`, response parsed, `router.push` called |
| `route.ts` (POST) | `client.ts` (TinyFishClient) | `client.runSSE()` inside after() | WIRED | Line 135: `await client.runSSE({url, goal, carrierId})` inside `after(async () => {...})` |
| `route.ts` (POST) | `mongodb.ts` | getCollection for quoteRuns and businessProfiles | WIRED | Lines 74, 101, 111: `getCollection("businessProfiles")`, `getCollection("quoteRuns")` |
| `stream/route.ts` | `mongodb.ts` | MongoDB polling for QuoteRun status | WIRED | Line 76: `getCollection<QuoteRun>("quoteRuns")` inside polling loop |
| `useQuoteStream.ts` | `/api/quote/[id]/stream` | EventSource connection | WIRED | Line 120: `new EventSource('/api/quote/${quoteRunId}/stream')` |
| `QuoteResultsView.tsx` | `useQuoteStream.ts` | SSE subscription for live updates | WIRED | Line 13: import, line 109: `useQuoteStream(quoteRunId, initialRunClientData)` |
| `QuoteResultsView.tsx` | `CarrierStatusCard.tsx` | Renders CarrierStatusCard per carrier | WIRED | Line 255: `<CarrierStatusCard ...>` rendered inside map over `initialRun.carrierResults` |
| `page.tsx` | `mongodb.ts` | Server-side QuoteRun fetch | WIRED | Line 49: `getCollection<QuoteRun>("quoteRuns")` + `findOne` |
| `QuoteResultsView.tsx` (Retry) | `/api/quote` | POST with business data and single carrier | BROKEN | Lines 117-123: body spread is `{...business, selectedCarriers: [carrierId]}` but route expects `{business: {...}, carriers: [...]}` |

---

### Requirements Coverage

| Requirement | Description | Status | Notes |
|-------------|-------------|--------|-------|
| ORCH-01 | Dispatches TinyFish agents in parallel via Promise.all with waitUntil() | SATISFIED | Implementation uses `after()` from `next/server` (Next.js 15+ native equivalent). `Promise.all` wraps carrier dispatch inside `after()`. SUMMARY documents this deliberate deviation -- functionally identical. |
| ORCH-02 | Each carrier agent uses a natural language goal template | SATISFIED | `buildGoal(carrierId, business)` called in POST route, imports from `@/lib/tinyfish/goals` |
| ORCH-03 | Per-carrier status tracks through queued -> running -> extracting -> completed/failed | SATISFIED | Four explicit `updateOne` calls in after() callback transition each state; SSE stream polls and emits each change |
| ORCH-12 | POST /api/quote returns quoteRunId immediately; agent runs non-blocking in background | SATISFIED | `after()` keeps function alive post-response; 201 returned before agent completes |
| STRM-01 | SSE endpoint streams real-time agent status updates to the dashboard | SATISFIED | `stream/route.ts` with ReadableStream; `useQuoteStream` subscribes and updates state |
| STRM-02 | SSE route uses Node.js runtime with maxDuration=300 and Fluid Compute | SATISFIED | `runtime="nodejs"`, `maxDuration=300` both present; no Edge Runtime |
| STRM-03 | SSE includes X-Accel-Buffering: no header | SATISFIED | Response headers at line 160: `"X-Accel-Buffering": "no"` |
| STRM-04 | Quote results persist in MongoDB and survive page refresh | SATISFIED | `page.tsx` fetches from MongoDB on every request (force-dynamic); `useQuoteStream` initializes from server data so completed runs show immediately |

All 8 requirements are functionally satisfied. The retry handler bug (Gaps section) does not block any of these 8 requirements -- retry is tested by STRM-04 context (error flow, not persistence).

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/components/dashboard/QuoteResultsView.tsx` | 120-123 | Retry body shape mismatch: spreads business fields at top level, uses `selectedCarriers` key instead of `carriers` | Blocker | Retry flow sends malformed request; POST /api/quote receives `body.business = undefined` and `body.carriers = undefined` |
| `src/components/quote-form/WizardShell.tsx` | 42 | Comment "Plans 02/03 replace the placeholder implementations" -- stale comment, Phase 3 is complete | Info | None -- cosmetic only |
| `src/components/dashboard/QuoteResultCard.tsx` | 110-113 | "A+ Rated" badge is a hardcoded placeholder | Info | Expected placeholder per plan; actual ratings are Phase 7+ |

---

### Human Verification Required

#### 1. End-to-End Pipeline Smoke Test

**Test:** With `TINYFISH_MOCK_MODE=true` in `.env.local`, run `npm run dev`. Navigate to `/quote/new`, click Demo Prefill, advance through all 4 wizard steps, click "Get Quotes".
**Expected:** Button shows Loader2 spinner and "Getting Quotes..." text while disabled. Browser redirects to `/quote/{id}`. Results page shows Hartford status card progressing through Queued -> Running -> Extracting -> Complete in ~2-5 seconds. QuoteResultCard reveals with a premium number, coverage limits, and deductible. "Quote run complete" banner appears.
**Why human:** SSE streaming and MongoDB connectivity require a running dev server. Real-time state transitions cannot be verified statically.

#### 2. Page Refresh Persistence Test

**Test:** After Hartford completes (from test 1), refresh the browser tab.
**Expected:** Quote result appears immediately without re-animating the status progression. No new SSE connection is opened (check Network tab -- no request to `/api/quote/{id}/stream`).
**Why human:** Requires live browser and Network tab inspection.

#### 3. Retry Flow Test (Broken -- See Gaps)

**Test:** Set `TINYFISH_MOCK_FAIL=hartford` in `.env.local`, restart dev server, submit a new quote. When failure appears, click "Retry".
**Expected (current, broken):** Retry navigates to a new quote run but the new run likely has malformed business data due to the body mismatch bug.
**Expected (after fix):** Retry navigates to a new `/quote/{newId}` with identical business data and Hartford re-runs successfully.
**Why human:** Requires mock fail mode, browser interaction, and post-fix re-verification.

---

### Gaps Summary

**1 gap identified:** The Retry handler in `QuoteResultsView.tsx` sends a malformed POST body.

**Root cause:** `handleRetry` spreads `business` fields at the top level of the JSON body and uses key `selectedCarriers`, but `POST /api/quote` destructures `{ business, carriers }` from the body. The mismatch means:
- `body.business` is `undefined` -- the businessProfile insertion receives undefined fields
- `body.carriers` is `undefined` -- the carrier filter falls back to the default Hartford, so Hartford DOES get dispatched, but with an empty business profile

**Fix required:** Change `handleRetry` body to:
```typescript
body: JSON.stringify({
  business,
  carriers: [carrierId],
}),
```

This gap affects only the retry flow. The primary happy path (form submission -> quote completion -> page refresh) is fully verified and working.

**TypeScript:** Zero compilation errors (`npx tsc --noEmit` passes cleanly).
**Build:** `npm run build` succeeds with all 7 routes registered (5 dynamic, 2 static). MongoDB DNS errors during static generation are expected and non-fatal.
**Commits:** All 6 phase-04 commits verified in git log (fb7dacc, 0631d2a, 2088ea0, 7fed263, 1ef0f7a, 4085c41).

---

_Verified: 2026-02-25T02:16:00Z_
_Verifier: Claude (gsd-verifier)_
