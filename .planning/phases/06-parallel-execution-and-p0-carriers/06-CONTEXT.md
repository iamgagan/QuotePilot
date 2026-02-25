# Phase 6: Parallel Execution and P0 Carriers - Context

**Gathered:** 2026-02-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Three P0 carriers (Hartford, Hiscox, biBerk) execute simultaneously via Promise.all fan-out. Includes retry logic with exponential backoff, per-carrier 5-minute timeouts, two new goal templates (Hiscox, biBerk), and dashboard updates to show parallel carrier progress. Comparison engine and ranking are Phase 7.

</domain>

<decisions>
## Implementation Decisions

### Retry & failure behavior
- Retry on ALL errors (network, timeout, page load, extraction failure) — max 3 retries with exponential backoff
- AgentStatusGrid cell shows "Retry 1/3" with amber state during retries — user sees retry count, not just spinning
- Partial success: show whatever quotes we got + failed cards with error details. CompletionBanner says "1/3 carriers complete — 1 quote, 2 failed"
- Per-carrier manual retry button on failed cards (handleRetry prop already exists from Phase 4)

### Goal template development
- Mock-first development, TinyFish Playground validation before going live
- If Playground validation fails after 3 attempts, ship carrier with "Coming Soon" fallback — don't block the phase
- Mock responses use varied premiums: Hartford ~$450/mo, Hiscox ~$380/mo, biBerk ~$520/mo — prepares for Phase 7 ranking
- Mock agent simulates staggered completion speeds: Hartford ~2s, Hiscox ~4s, biBerk ~6s — demonstrates the streaming effect

### Dashboard with 3 carriers
- Full 2x4 grid showing all 8 carriers — 3 active P0 carriers + 5 "Coming Soon" with real carrier names and muted/locked style
- Quote result cards appear immediately as each carrier completes — don't wait for all to finish
- "Coming Soon" cells show actual carrier names (Thimble, Next Insurance, etc.) with lock icon
- Subtle fade + slide-up entrance animation when quote cards appear

### Timeout & concurrency
- 5-minute per-carrier timeout — no countdown, just transitions to "failed" with TIMEOUT error when hit
- No concurrency cap for 3 carriers — pLimit deferred to Phase 8 (8 carriers)
- Fully independent carrier isolation — one carrier's timeout/failure has zero effect on others (Promise.allSettled behavior)
- Vercel maxDuration stays at 300s — parallel execution means total time = max single carrier time

### Claude's Discretion
- Exact exponential backoff timing (e.g., 2s, 4s, 8s vs 1s, 2s, 4s)
- "Coming Soon" cell visual design details (lock icon style, opacity level)
- Fade/slide-up animation timing and easing
- Hiscox and biBerk normalizer field mapping details

</decisions>

<specifics>
## Specific Ideas

- Staggered mock completion times create the "wow" demo moment — carriers finishing one by one with cards sliding in
- Full 8-slot grid with "Coming Soon" shows product ambition even with 3 active carriers
- Retry count visible in grid cell prevents user confusion ("why is this taking so long?")

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 06-parallel-execution-and-p0-carriers*
*Context gathered: 2026-02-25*
