# Phase 5: Real-Time Dashboard - Context

**Gathered:** 2026-02-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Enhance the existing /quote/[id] results page with a visual real-time dashboard: an animated 8-cell status grid showing all carriers, a streaming event timeline, per-carrier elapsed time, and a clear completion signal. This replaces the single CarrierStatusCard from Phase 4 with a richer multi-carrier view. The SSE hook (useQuoteStream) is enhanced to support reconnection and re-sync. Comparison engine, ranking, and additional carriers are separate phases.

</domain>

<decisions>
## Implementation Decisions

### Status grid layout
- 2x4 grid arrangement (two rows of 4 cards) — compact, fits most screens without scrolling
- Each cell shows: carrier name, current status badge (queued/running/extracting/completed/failed), and elapsed time
- Status transitions animate with color change + subtle pulse: gray (queued) → blue (running) → amber (extracting) → green (completed) / red (failed)
- Completed cells stay compact with green checkmark + "Complete" badge — do NOT expand. Full quote details appear in the results section below the grid.
- Failed cells show red badge — retry and error details handled in the quote results section, not inline in the grid

### Event timeline design
- Each entry format: "0:03 — Hartford: Running" or "0:12 — Hiscox: Completed ($1,200/mo)" — compact and scannable
- Timestamps are relative elapsed time from quote run start, not wall clock
- Auto-scroll to newest events, pauses when user hovers or scrolls up, resumes when user scrolls back to bottom
- Timeline has a fixed max height with overflow scroll — does not grow unbounded

### Completion signal
- Green summary banner appears above the grid when all agents finish
- Banner content: "3/3 carriers complete — 2 quotes, 1 failed" with total elapsed time
- Clean and informative — no confetti or celebration animation
- Banner persists on page refresh (derived from final state, not animation)

### Dashboard page structure
- Enhance the existing /quote/[id] page — same URL, richer view (NOT a separate route)
- Replace Phase 4's single CarrierStatusCard with the AgentStatusGrid
- Page layout top-to-bottom: completion banner (when done) → AgentStatusGrid → quote result cards (as they complete) → StreamingTimeline
- Business summary header from Phase 4 stays at the top (collapsed, expandable)
- "New Quote" button stays in header

### Claude's Discretion
- Exact grid cell dimensions and spacing
- Timeline entry styling (icons, colors per event type)
- How the timeline max-height is determined
- Animation timing/easing for status transitions
- Whether timeline is collapsible or always visible
- Mobile responsive behavior for the 2x4 grid (likely collapses to 2x2 or 1-column)

</decisions>

<specifics>
## Specific Ideas

- The status grid is the "hero" visual for the demo — 8 cells with carriers racing in parallel, colors pulsing as they progress. This is the wow moment.
- Timeline serves as a detailed audit log — secondary to the grid but valuable for understanding what happened and when
- Page layout flow: overview (grid) → results (cards) → detail (timeline) mirrors the user's attention priority

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 05-real-time-dashboard*
*Context gathered: 2026-02-25*
