---
phase: 06-parallel-execution-and-p0-carriers
plan: "03"
subsystem: ui
tags: [react, sse, dashboard, animation, tailwind, typescript]

# Dependency graph
requires:
  - phase: 06-parallel-execution-and-p0-carriers (06-01)
    provides: parallel fan-out with withRetry and SSE retryCount propagation
  - phase: 06-parallel-execution-and-p0-carriers (06-02)
    provides: Hiscox and biBerk goal templates and normalizers
  - phase: 05-real-time-dashboard
    provides: AgentStatusGrid, AgentStatusCell, QuoteResultsView, useQuoteStream
provides:
  - 8-slot 2x4 carrier grid with 3 active P0 cells and 5 Coming Soon placeholder cells
  - Amber retry badge ("Retry N/3") on AgentStatusCell during carrier retries
  - Fade-in + slide-up entrance animation on completed and failed quote cards
  - retryCounts state plumbed from useQuoteStream through to AgentStatusCell
  - src/lib/carriers/constants.ts with pure carrier data (no server/MongoDB deps)
affects: [07-comparison-engine, 08-p1-p2-carriers]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "constants.ts pattern: extract shared data referenced by client components into a pure constants file to avoid pulling server-only deps (MongoDB, child_process) into the browser bundle"
    - "isComingSoon boolean on carrier grid items distinguishes active cells from placeholder cells at render time"
    - "retryCounts flows unidirectionally: useQuoteStream state -> QuoteResultsView props -> AgentStatusGrid props -> AgentStatusCell props"

key-files:
  created:
    - src/lib/carriers/constants.ts
  modified:
    - src/components/dashboard/AgentStatusCell.tsx
    - src/components/dashboard/AgentStatusGrid.tsx
    - src/components/dashboard/QuoteResultsView.tsx
    - src/hooks/useQuoteStream.ts
    - src/lib/carriers/seed.ts

key-decisions:
  - "carrier constants extracted to src/lib/carriers/constants.ts (no server deps) -- QuoteResultsView is a client component; importing DEFAULT_CARRIERS from seed.ts chained into mongodb.ts which pulled child_process into the browser bundle"
  - "ComingSoonCell rendered inline inside AgentStatusGrid (not a separate file) -- it is only used in this one component and is intentionally a simple placeholder; no reuse expected"
  - "gridCarriers built as merged array (active first, Coming Soon appended) rather than filtering DEFAULT_CARRIERS by priority -- preserves active carrier order from initialRun.carrierResults and appends remaining 5 in registry order"

patterns-established:
  - "Pure constants file pattern (constants.ts) for any carrier/config data imported by client components"
  - "isComingSoon flag on grid carrier records enables mixed-type rendering in a single map() pass"

requirements-completed:
  - CARR-09

# Metrics
duration: 10min
completed: 2026-02-25
---

# Phase 6 Plan 03: Dashboard Polish - 8-Slot Grid, Retry Badges, and Animated Cards Summary

**8-slot 2x4 carrier grid with 3 active P0 carriers, 5 Coming Soon placeholders, amber retry count badges, and fade-in/slide-up card animations verified end-to-end in mock mode**

## Performance

- **Duration:** ~10 min
- **Started:** 2026-02-25T20:55:00Z
- **Completed:** 2026-02-25T21:05:00Z
- **Tasks:** 2 (1 auto + 1 checkpoint:human-verify)
- **Files modified:** 5

## Accomplishments

- AgentStatusGrid now renders all 8 carrier slots: 3 active P0 cells (Hartford, Hiscox, biBerk) and 5 Coming Soon cells (Next Insurance, Thimble, Simply Business, Progressive, CoverWallet) with dashed border, Lock icon, and muted styling
- AgentStatusCell shows an amber "Retry N/3" badge when status is running and retryCount > 0, replacing the standard running badge; retryCounts state flows from useQuoteStream through QuoteResultsView and AgentStatusGrid to the cell
- Completed and failed quote cards animate in with `animate-in fade-in slide-in-from-bottom-4 duration-300`
- Human verified the full 3-carrier parallel mock demo: staggered completions (Hartford ~2s, Hiscox ~4s, biBerk ~6s), 8-slot grid, CompletionBanner showing "3/3 complete"
- Extracted carrier constants to `src/lib/carriers/constants.ts` to prevent MongoDB being pulled into the browser bundle

## Task Commits

Each task was committed atomically:

1. **Task 1: 8-slot grid with Coming Soon cells, retry badge, and animated quote cards** - `050af19` (feat)
2. **Bugfix: Extract carrier constants to avoid MongoDB in client bundle** - `c690669` (fix)
3. **Task 2: End-to-end 3-carrier mock verification** - human-approved checkpoint (no code commit)

## Files Created/Modified

- `src/lib/carriers/constants.ts` - Pure carrier data array (no MongoDB/server deps); replaces DEFAULT_CARRIERS usage in client components
- `src/components/dashboard/AgentStatusCell.tsx` - Added `retryCount?: number` prop; amber "Retry N/3" badge when running with retryCount > 0
- `src/components/dashboard/AgentStatusGrid.tsx` - Added `ComingSoonCell` component, `isComingSoon` flag in carriers array type, `retryCounts` prop; renders 8-slot mixed grid
- `src/components/dashboard/QuoteResultsView.tsx` - Builds merged `gridCarriers` (active + Coming Soon), passes `retryCounts` to grid, wraps quote cards with animation div
- `src/hooks/useQuoteStream.ts` - Added `retryCounts: Record<string, number>` state; updates on SSE status events with `retryCount`; exposes via hook return
- `src/lib/carriers/seed.ts` - Carrier data moved out to constants.ts; seed.ts now imports and re-exports from constants.ts

## Decisions Made

- **carrier constants extracted to constants.ts** — QuoteResultsView is a client component (`"use client"`). Importing DEFAULT_CARRIERS from seed.ts triggered a chain: seed.ts -> mongodb.ts -> mongodb driver -> child_process, causing a Next.js bundle error. The fix was to extract the pure data array into constants.ts which has no server dependencies.
- **ComingSoonCell kept inline in AgentStatusGrid.tsx** — The component is a simple placeholder used only in this one location. No reuse anticipated; keeping it co-located avoids premature file fragmentation.
- **Active carriers listed first in gridCarriers** — Order preserves initialRun.carrierResults order (important for visual consistency) with Coming Soon slots appended from registry order.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Extracted carrier constants to prevent MongoDB in client bundle**
- **Found during:** Task 1 (8-slot grid implementation)
- **Issue:** QuoteResultsView imported `DEFAULT_CARRIERS` from `src/lib/carriers/seed.ts`. The seed.ts module chains into `mongodb.ts` which imports the MongoDB driver and Node.js `child_process`, none of which can be bundled for the browser. This caused a Next.js client bundle error when running `npm run dev`.
- **Fix:** Created `src/lib/carriers/constants.ts` with the pure carrier data array (no imports). Updated seed.ts to import and re-export from constants.ts. Updated QuoteResultsView to import from constants.ts.
- **Files modified:** `src/lib/carriers/constants.ts` (created), `src/lib/carriers/seed.ts`, `src/components/dashboard/QuoteResultsView.tsx`
- **Verification:** `npm run dev` started without bundle errors; 8-slot grid rendered correctly in browser
- **Committed in:** `c690669` (separate fix commit after Task 1)

---

**Total deviations:** 1 auto-fixed (Rule 1 - bug)
**Impact on plan:** Fix was necessary for correctness — the plan assumed DEFAULT_CARRIERS could be imported directly in a client component. No scope creep.

## Issues Encountered

None beyond the MongoDB bundle issue documented above.

## User Setup Required

None - no external service configuration required for this plan.

## Next Phase Readiness

- Phase 6 is fully complete: parallel SSE fan-out with retry, Hiscox + biBerk goal templates and normalizers, and the 8-slot dashboard polish all done
- Phase 7 (Comparison Engine) can begin: normalizer, ranker, and full side-by-side comparison matrix
- The constants.ts pattern is established and should be followed for any carrier/config data referenced by future client components
- CARR-09 (Playground validation gate) remains a manual checkpoint — actual Playground runs happen when transitioning from mock to live mode in Phase 8

---
*Phase: 06-parallel-execution-and-p0-carriers*
*Completed: 2026-02-25*
