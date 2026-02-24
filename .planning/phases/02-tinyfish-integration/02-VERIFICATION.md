---
phase: 02-tinyfish-integration
verified: 2026-02-24T13:52:00Z
status: gaps_found
score: 4/5 must-haves verified
gaps:
  - truth: "Hartford goal template produces a valid quote extraction when run manually in TinyFish Playground with Mario's Pizza test data"
    status: failed
    reason: "TinyFish Playground timed out during validation. The SUMMARY explicitly documents that live Playground validation was deferred to Phase 4. Success criterion 5 requires confirmed Playground extraction — not just template structure review."
    artifacts:
      - path: "src/lib/tinyfish/goals/hartford.ts"
        issue: "File exists and is structurally complete, but has never produced a verified quote from the live TinyFish Playground. Playground attempt timed out. User approved template structure only, not live output."
    missing:
      - "Successful Playground run that returns JSON with monthlyPremium and annualPremium populated from Mario's Pizza test data"
      - "Confirmation that the Hartford form navigation steps work end-to-end in TinyFish agent (not just that the goal string looks correct)"
human_verification:
  - test: "Run Hartford goal template in TinyFish Playground with Mario's Pizza test data"
    expected: "Agent navigates thehartford.com/business-insurance, fills the GL form, stops at quote page, returns JSON with monthlyPremium and annualPremium populated (non-null numbers)"
    why_human: "Requires live TinyFish API call. Cannot verify agent navigation or quote extraction programmatically. Previous Playground attempt timed out — root cause (agent performance vs. goal template defect) must be confirmed by a successful run."
---

# Phase 2: TinyFish Integration Verification Report

**Phase Goal:** TinyFish client wrapper works in both live and mock modes, credit consumption is tracked and gated, and the Hartford goal template is validated in Playground
**Verified:** 2026-02-24T13:52:00Z
**Status:** gaps_found
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths (Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | With TINYFISH_MOCK_MODE=true, the TinyFish client returns fixture data without making any API calls | VERIFIED | `client.ts` lines 100-102: `if (this.mockMode) { return this.runMock(...) }` — runMock() uses dynamic imports of mock/fixtures.ts and mock/delay.ts, no fetch() call in that branch. All 8 carrier fixtures exist in fixtures.ts with realistic Mario's Pizza values. |
| 2 | With TINYFISH_MOCK_MODE=false, the TinyFish client successfully calls the TinyFish API using X-API-Key header authentication | VERIFIED | `client.ts` lines 139-148: `fetch(this.baseUrl, { method: "POST", headers: { "X-API-Key": this.apiKey, "Content-Type": "application/json" }, ... })`. AbortController timeout (5 min) and TINYFISH_BASE_URL env override both implemented. |
| 3 | Every TinyFish API call is logged to the creditLog collection with quoteRunId, carrierId, creditsUsed, and timestamp | VERIFIED | `credits.ts` lines 42-50: `getCollection<Document>("creditLog")` then `insertOne({ quoteRunId, carrierId, creditsUsed, endpoint, timestamp: new Date() })`. 13 vitest tests pass including mock-mode 0-credit logging. |
| 4 | A quote run request is rejected when the remaining credit budget is insufficient (credit pre-flight gate) | VERIFIED | `credits.ts` lines 93-103: `checkPreflightBudget(carrierCount)` computes `needed = carrierCount * 10`, throws `"Insufficient credits: need {needed}, have {remaining} remaining"` when `remaining < needed`. Test case confirms error message format exactly. |
| 5 | Hartford goal template produces a valid quote extraction when run manually in TinyFish Playground with Mario's Pizza test data | FAILED | TinyFish Playground timed out during the Phase 2 Plan 04 checkpoint. SUMMARY documents "Deferred to Phase 4." Template structure is correct (phrase "Return result in JSON format" present, all BusinessProfile fields interpolated, REQUIRED annotation on premium fields) but live Playground validation producing actual JSON output has NOT occurred. |

**Score:** 4/5 truths verified

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/lib/tinyfish/client.ts` | TinyFishClient class with run() and runSSE() methods plus mock gate | VERIFIED | Exports TinyFishClient, TinyFishRequest, TinyFishResult, TinyFishEvent. Both public methods present. Mock gate at line 100. 206 lines of substantive implementation. |
| `src/lib/tinyfish/stream-parser.ts` | parseSSEStream function with chunk-safe SSE buffering | VERIFIED | Exports parseSSEStream. 68 lines. Buffers with `buffer += decoder.decode(value, { stream: true })`, splits on `\n`, keeps incomplete last line in buffer (lines 35-38). Throws AGENT_FAILED when no COMPLETE event. |
| `src/lib/tinyfish/mock/fixtures.ts` | Mock fixture data for all 8 carriers with Mario's Pizza test business values | VERIFIED | Exports getMockFixture and CARRIER_FIXTURES. All 8 carrier keys present: hartford, hiscox, biberk, next-insurance, thimble, simply-business, progressive, coverwallet. Premium/limit values match plan spec exactly. |
| `src/lib/tinyfish/mock/delay.ts` | Configurable delay helper for mock mode | VERIFIED | Exports getMockDelay. Random 2000-5000ms delay. TINYFISH_MOCK_FAIL env var triggers AGENT_FAILED throw for targeted carrier. |
| `src/lib/credits.ts` | Credit tracking: logCredit, getCreditSummary, checkPreflightBudget | VERIFIED | Exports all 5 required symbols: logCredit, getCreditSummary, checkPreflightBudget, CreditSummary (interface), CREDITS_PER_CALL (= 10). MongoDB $group aggregation used (not JS reduce). |
| `src/lib/__tests__/credits.test.ts` | Unit tests for credit tracking logic | VERIFIED | 13 tests, all passing. Covers: insertOne fields, 0-credit mock entries, empty/non-empty log sums, CREDIT_BUDGET env override, $group pipeline shape, preflight pass/fail cases, exact error message format. |
| `src/lib/carriers/registry.ts` | getCarriers() and getCarrierById() from MongoDB carriers collection | VERIFIED | Exports getCarriers and getCarrierById. Both call seedCarriersIfEmpty() first (lazy auto-seed). Queries `{ enabled: true }`, sorted by priority/name. |
| `src/lib/carriers/seed.ts` | seedCarriersIfEmpty() auto-seed | VERIFIED | Exports seedCarriersIfEmpty and DEFAULT_CARRIERS. Creates unique index on `id`. Counts docs, inserts 8 if empty. Catches error code 11000 (duplicate key race condition). 8 carriers: 3 P0, 3 P1, 2 P2. |
| `src/lib/carriers/normalizers/hartford.ts` | normalizeHartford(raw) implementation | VERIFIED | Exports normalizeHartford. Uses extractNumber() helper (returns null not NaN/0). Strips `$` and `,` from strings before parseFloat. isPartial=true when monthlyPremium or annualPremium is null. coverageType hardcoded "gl". |
| `src/lib/carriers/normalizers/index.ts` | normalize(carrierId, raw) dispatcher | VERIFIED | Exports normalize(). Map of 8 carrier IDs to normalizer functions. Throws descriptive error if carrierId not found. |
| `src/lib/tinyfish/goals/hartford.ts` | buildHartfordGoal(business) full goal template | VERIFIED (structure) | Exports buildHartfordGoal. All BusinessProfile fields interpolated. Literal phrase "Return result in JSON format" at line 76. JSON schema with REQUIRED annotation on monthlyPremium and annualPremium. Safety instruction to not click Buy/Purchase present. Substantive 94-line implementation — NOT a stub. Live Playground output not confirmed (see SC5 gap). |
| `src/lib/tinyfish/goals/index.ts` | buildGoal(carrierId, business) dispatcher | VERIFIED | Exports buildGoal(). Map of 8 carrier IDs to goal builders. Throws descriptive error if carrierId not found. |
| `.env.example` | Updated with Phase 2 env vars | VERIFIED | Contains TINYFISH_CREDIT_BUDGET=17500, TINYFISH_MOCK_FAIL=, TINYFISH_BASE_URL= — all with inline comments. Plus existing TINYFISH_API_KEY, TINYFISH_MOCK_MODE, MONGODB_URI, MONGODB_DB. |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `client.ts` | `stream-parser.ts` | `import { parseSSEStream }` | WIRED | Line 21: `import { parseSSEStream } from "./stream-parser"`. Called in runLive() at line 157. |
| `client.ts` | `mock/fixtures.ts` | Dynamic import in runMock() | WIRED | Line 185: `const { getMockFixture } = await import("./mock/fixtures")`. Called immediately after with fixture data used in return. |
| `client.ts` | `https://agent.tinyfish.ai/v1/automation/run-sse` | fetch POST with X-API-Key | WIRED | Lines 139-148: fetch POST to `this.baseUrl` (defaults to TinyFish endpoint) with `"X-API-Key": this.apiKey`. carrierId field excluded from body. |
| `credits.ts` | `lib/db/mongodb.ts` | getCollection('creditLog') | WIRED | Lines 42 and 66: `getCollection<Document>("creditLog")` for both insertOne (logCredit) and aggregate (getCreditSummary). |
| `credits.ts` | env var TINYFISH_CREDIT_BUDGET | process.env direct read | WIRED | Line 62: `process.env.TINYFISH_CREDIT_BUDGET ?? "17500"` in getCreditSummary(). |
| `carriers/registry.ts` | `lib/db/mongodb.ts` | getCollection('carriers') | WIRED | Lines 16 and 31: `getCollection<Record<string, unknown>>("carriers")` for both getCarriers and getCarrierById. |
| `carriers/seed.ts` | `lib/db/mongodb.ts` | getCollection('carriers') | WIRED | Line 103: `getCollection<Record<string, unknown>>("carriers")`. Unique index, countDocuments, and insertMany all wired. |
| `normalizers/hartford.ts` | `src/types/index.ts` | import type NormalizedQuote | WIRED | Line 13: `import type { NormalizedQuote } from "@/types"`. Return type of normalizeHartford matches interface. |
| `goals/hartford.ts` | `src/types/index.ts` | import type BusinessProfile | WIRED | Line 18: `import type { BusinessProfile } from "@/types"`. Parameter type of buildHartfordGoal. |
| `goals/hartford.ts` | `normalizers/hartford.ts` | Goal JSON schema fields match normalizer expected fields | WIRED | Goal defines: monthlyPremium, annualPremium, perOccurrenceLimit, aggregateLimit, deductible, includedCoverages, exclusions, quoteId, validUntil. Normalizer maps exact same field names at lines 48-77. |

---

### Requirements Coverage

| Requirement | Status | Notes |
|-------------|--------|-------|
| INFRA-03: TinyFish client wrapper with run() and runSSE() methods | SATISFIED | TinyFishClient class exports both methods. run() delegates to runSSE(). Mock and live modes both implemented. |
| INFRA-08: creditLog collection records every TinyFish API call with quoteRunId, carrierId, creditsUsed, timestamp | SATISFIED | logCredit() writes all four required fields plus endpoint. 13 unit tests confirm behavior. $group aggregation for sums. |
| ORCH-09: Development mock mode (TINYFISH_MOCK_MODE) returns fixture data without consuming credits | SATISFIED | Mock gate in TinyFishClient constructor (mockMode boolean). runMock() returns fixtures from mock/fixtures.ts without any fetch() call. Mock mode 0-credit log entries implemented. |
| ORCH-10: Credit pre-flight check prevents quote runs when budget is exhausted | SATISFIED | checkPreflightBudget(carrierCount) throws with exact error message when remaining < needed. Tested for boundary conditions (exactly enough passes, 1 short fails). |
| CARR-01: Hartford (P0) goal template — thehartford.com/business-insurance — tested and producing valid quotes | BLOCKED | Goal template exists and is structurally complete. NOT satisfied because the requirement says "tested and producing valid quotes" — the Playground timed out and live output was never confirmed. Template structure approved by user but not live extraction. |

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/lib/carriers/seed.ts` | 112 | `console.log("Seeded 8 default carriers")` | Info | Expected logging behavior for seed operations. Not a blocker. |

No blockers or warnings found. The stub pattern in 7 goal builders and 7 normalizers is intentional and correctly throws rather than returning silently — not an anti-pattern.

---

### Human Verification Required

#### 1. Hartford Goal Template — Live TinyFish Playground Validation

**Test:** Obtain the output of `buildHartfordGoal(mariosPizza)` where `mariosPizza` is the standard test business (name: "Mario's Pizza LLC", entityType: "llc", zip: "10001", annualRevenue: 500000, employeeCount: 8, yearsInBusiness: 3, hasClaimsHistory: false, industry: "restaurant"). Copy the goal string into TinyFish Playground. Set the URL to `https://www.thehartford.com/business-insurance`. Run the agent.

**Expected:** Agent navigates the Hartford GL form, fills all fields, advances past each step without completing purchase, reaches the quote results page, and returns JSON containing non-null `monthlyPremium` and `annualPremium` numeric values.

**Why human:** Requires live TinyFish API execution (web browser agent against a real insurance carrier website). Cannot be verified programmatically. Previous Playground attempt timed out in Phase 2 Plan 04 — this may have been a transient TinyFish performance issue, or may indicate the goal template needs navigation adjustments to handle the actual Hartford form flow.

---

### Gaps Summary

One gap blocks full phase goal achievement:

**Success criterion 5 ("Hartford goal template produces a valid quote extraction when run manually in TinyFish Playground") was not met.** The TinyFish Playground timed out during the Plan 04 checkpoint. The SUMMARY documents this as "deferred to Phase 4." The user reviewed the template structure and approved it, but live Playground validation producing actual JSON output with `monthlyPremium` and `annualPremium` populated has not occurred.

This matters because:
- CARR-01 states "tested and producing valid quotes" as the requirement — not just "template written"
- The phase goal explicitly includes "Hartford goal template is validated in Playground"
- A timeout could mean the goal template's navigation instructions do not match Hartford's current form flow (requires iteration) or was a transient TinyFish agent issue (will pass on retry)

All other success criteria (mock mode, live mode auth, credit logging, credit pre-flight gate) are fully implemented and verified with substantive code and passing unit tests.

**Recommendation:** Before closing this gap, run the Hartford goal template in TinyFish Playground with Mario's Pizza data. If it succeeds: close the gap and update REQUIREMENTS.md to mark CARR-01 satisfied. If it fails with navigation errors: create a plan to iterate the hartford.ts goal template until it produces valid JSON.

---

_Verified: 2026-02-24T13:52:00Z_
_Verifier: Claude (gsd-verifier)_
