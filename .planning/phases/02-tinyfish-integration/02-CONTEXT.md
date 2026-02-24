# Phase 2: TinyFish Integration and Safety Rails - Context

**Gathered:** 2026-02-24
**Status:** Ready for planning

<domain>
## Phase Boundary

TinyFish API client wrapper (live + mock modes), credit consumption tracking with budget gate, Hartford goal template validated in Playground, and carrier registry scaffold with empty field-map stubs for all 8 carriers.

</domain>

<decisions>
## Implementation Decisions

### Mock mode behavior
- Realistic fixture data matching real carrier response shapes with plausible premium/coverage values for Mario's Pizza test business
- Simulate delays (configurable, 2-5 seconds) so SSE streaming and loading states can be tested realistically
- Configurable failure modes via env var (e.g. TINYFISH_MOCK_FAIL=hartford) to simulate specific carrier failures for error path testing
- Mock calls log 0-credit entries to creditLog so the credit tracking pipeline is exercised end-to-end; budget gate still applies

### Credit budget policy
- Global budget of 17,500 credits total (not daily, not per-carrier)
- Each TinyFish API call costs 10 credits (flat estimate)
- Pre-flight gate runs BEFORE dispatching ANY agents: remainingCredits = 17500 - sum(creditLog.creditsUsed), then checks remainingCredits >= selectedCarrierCount * 10
- Hard reject entire quote run if insufficient credits — no partial runs allowed
- Error message shows credits remaining vs credits needed
- Warning banner (yellow) on dashboard when credits drop below 500 (50 calls remaining)
- Disable submit button entirely when credits hit zero
- Credit tracking writes to creditLog MongoDB collection on every API call regardless of success or failure — failed calls still burn credits
- Budget amount configurable via TINYFISH_CREDIT_BUDGET env var (default 17500)

### Hartford goal template
- Highly detailed natural-language instructions — step-by-step, not vague
- Goal string explicitly tells the agent: which URL to navigate to (thehartford.com/business-insurance), what to select on each step (General Liability, matching industry, business entity type), every field to fill (business name, ZIP, revenue, employee count, years in business), to click Next/Continue on every form page
- Stop at the quote results page — do NOT click Buy or Purchase
- End the goal with the exact JSON schema to return: carrier, monthlyPremium, annualPremium, perOccurrenceLimit, aggregateLimit, deductible, includedCoverages array, exclusions array, quoteId, validUntil
- monthlyPremium and annualPremium are must-extract fields — if nothing else extracts, those two must
- Include literal instruction "Return result in JSON format" — TinyFish needs this to return structured data instead of plain text
- Single goal string format (not multi-step structured) — one long natural-language string with all instructions
- Goal template is a function: buildHartfordGoal(business: BusinessProfile): string — interpolates business data into the goal string
- Validation via manual Playground test: copy goal into TinyFish Playground, run with Mario's Pizza data, verify JSON output matches schema

### Error & timeout handling
- Three failure categories with different handling:
  1. **NETWORK_ERROR** — TinyFish API unreachable: retry once after 3 seconds, then mark as failed
  2. **AGENT_FAILED** — TinyFish agent runs but can't complete form (CAPTCHA, portal down, form changed): no retry, store partial message from TinyFish
  3. **TIMEOUT** — No response after 5 minutes: abort via AbortController and mark as failed
- Failed carriers set status: 'failed' and error: { type, message } in CarrierResult document
- SSE stream reports failures immediately as they occur (real-time red cards on dashboard)
- User sees error type + generic message (e.g. "Hartford: Agent Failed — Could not complete the quote form"). Internal details in logs only.
- No UI retry button in Phase 2 — that's Phase 9
- Full exponential backoff retry comes in Phase 6
- Application-level AbortController with 5-minute signal on fetch calls for clean cancellation

### Carrier registry
- Database-driven registry in MongoDB carriers collection (not static file)
- Auto-seed on startup: if carriers collection is empty, insert 8 default carriers on first server boot
- Core fields per carrier: id, name, slug, priority (P0/P1/P2), portalUrl, enabled (boolean), coverageTypes (array)
- Extensible later with additional fields (logo, description, supported states) in Phase 7+

### Field-map stubs
- Typed stub functions: one file per carrier (e.g. hartford.ts) exporting normalizeHartford() function
- Hartford's normalizer is implemented; other 7 carriers throw "not implemented"
- Type-safe contracts — each normalizer takes raw TinyFish response and returns NormalizedQuote

### Claude's Discretion
- Exact mock fixture data values (plausible premiums, coverage amounts)
- User-friendly error messages wording
- Auto-seed implementation details (timing, error handling if seed fails)

</decisions>

<specifics>
## Specific Ideas

- Hartford goal template should read like instructions you'd give a human assistant filling out the form — explicit about every click, every field
- "Return result in JSON format" is a TinyFish-specific requirement — without it, the agent returns plain text summaries instead of parseable JSON
- The 17,500 credit budget maps to the TinyFish plan's included credits — this is a real constraint, not arbitrary

</specifics>

<deferred>
## Deferred Ideas

- UI retry button for failed carriers — Phase 9
- Exponential backoff retry policy — Phase 6
- Extended carrier metadata (logo, description, state restrictions) — Phase 7+

</deferred>

---

*Phase: 02-tinyfish-integration*
*Context gathered: 2026-02-24*
