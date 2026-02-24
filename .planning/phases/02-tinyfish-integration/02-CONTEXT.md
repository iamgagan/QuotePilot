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

### Claude's Discretion
- Hartford goal template structure and natural-language instruction approach
- Error and timeout handling strategy (retry policy, timeout values, failure surfacing)
- Carrier registry data model and field-map stub design

</decisions>

<specifics>
## Specific Ideas

No specific requirements beyond decisions above — open to standard approaches for Hartford template and error handling.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 02-tinyfish-integration*
*Context gathered: 2026-02-24*
