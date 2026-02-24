# Phase 4: Single Carrier Pipeline - Context

**Gathered:** 2026-02-24
**Status:** Ready for planning

<domain>
## Phase Boundary

The full quote pipeline works end-to-end for one carrier (Hartford). User submits the intake form, the API dispatches Hartford via waitUntil(), results stream back via SSE, and persist in MongoDB. The results page displays the quote with a shareable URL. Multi-carrier parallel execution, comparison engine, and ranking are separate phases.

</domain>

<decisions>
## Implementation Decisions

### Post-submit experience
- Redirect immediately to `/quote/[id]` after form submission
- Submit button shows spinner + disables during the API call (POST returns quoteRunId near-instantly)
- Results page is fully persistent — shareable URL, works on page refresh, SSE reconnects if still in progress
- "New Quote" button in header navigates back to `/quote/new` — no edit/resubmit from results page

### Streaming status UX
- Status card for Hartford showing step progression: queued → running → extracting → completed
- Steps light up as they complete — clear visual indicator of current state
- Elapsed time counter shown (no estimated time — agent timing varies)
- On completion: card animates/expands to reveal the quote result inline — smooth transition
- Purely visual — no sounds, no browser notifications

### Error & timeout behavior
- On failure: status card shows "Failed" state (red indicator) with a "Retry" button
- No automatic retry — each TinyFish call costs credits, let user decide
- No hard client-side timeout — server has maxDuration=300 (5 min), show elapsed time so user knows it's still going
- Error display: friendly human-readable message ("Hartford couldn't complete the quote") + expandable "Show details" toggle for technical error info

### Result display
- Single prominent quote card (not table/grid — only one carrier in Phase 4)
- Key fields highlighted: big premium number at top, coverage limit and deductible below
- Carrier name, logo, and AM Best / star rating badge
- Collapsed business summary header above the card (business name, industry, location) — expandable to full details
- Small credit usage indicator ("1 credit used") — subtle badge or footer text
- On page refresh: show final state immediately (no animation replay). If still in progress, reconnect SSE and show live status
- Only action: "New Quote" button — no download/share/apply in Phase 4

### Claude's Discretion
- Exact animation timing and easing for status card transitions
- Card shadow/border styling details
- Loading skeleton design during initial page load
- Exact placement of credit indicator (card footer vs page footer)
- How the expandable business summary header is implemented (accordion vs disclosure)

</decisions>

<specifics>
## Specific Ideas

- Status card step progression should feel polished — each step "lighting up" as it completes gives a sense of progress even when the agent takes time
- The quote card should feel substantial — this is the payoff after the user fills out the wizard. Big premium number, clean layout.
- Credit awareness is important — users should always know what they're spending without it being intrusive

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 04-single-carrier-pipeline*
*Context gathered: 2026-02-24*
