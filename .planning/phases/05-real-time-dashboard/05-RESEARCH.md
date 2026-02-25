# Phase 5: Real-Time Dashboard - Research

**Researched:** 2026-02-25
**Domain:** React UI components, SSE streaming, Tailwind v4 animations, auto-scroll
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Status grid layout:**
- 2x4 grid arrangement (two rows of 4 cards) — compact, fits most screens without scrolling
- Each cell shows: carrier name, current status badge (queued/running/extracting/completed/failed), and elapsed time
- Status transitions animate with color change + subtle pulse: gray (queued) → blue (running) → amber (extracting) → green (completed) / red (failed)
- Completed cells stay compact with green checkmark + "Complete" badge — do NOT expand. Full quote details appear in the results section below the grid.
- Failed cells show red badge — retry and error details handled in the quote results section, not inline in the grid

**Event timeline design:**
- Each entry format: "0:03 — Hartford: Running" or "0:12 — Hiscox: Completed ($1,200/mo)" — compact and scannable
- Timestamps are relative elapsed time from quote run start, not wall clock
- Auto-scroll to newest events, pauses when user hovers or scrolls up, resumes when user scrolls back to bottom
- Timeline has a fixed max height with overflow scroll — does not grow unbounded

**Completion signal:**
- Green summary banner appears above the grid when all agents finish
- Banner content: "3/3 carriers complete — 2 quotes, 1 failed" with total elapsed time
- Clean and informative — no confetti or celebration animation
- Banner persists on page refresh (derived from final state, not animation)

**Dashboard page structure:**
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

### Deferred Ideas (OUT OF SCOPE)

None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| ORCH-06 | User can see per-carrier elapsed time on the dashboard | ElapsedTimer pattern already in CarrierStatusCard — extract as reusable hook/util; AgentStatusGrid cells each show live elapsed via useEffect + setInterval, stops on terminal state |
| STRM-05 | Dashboard shows clear "all agents complete" signal when run finishes | CompletionBanner component renders from `isComplete` flag + counts derived from carrierStatuses; persists on refresh via server-fetched initialRun |
| STRM-06 | StreamingTimeline component shows real-time event log with timestamps | New component with fixed max-height, overflow-y-auto, relative elapsed timestamps; events accumulated from SSE events via useQuoteStream augmentation |
| STRM-07 | AgentStatusGrid shows animated 8-cell grid with live carrier status | New 2x4 grid component; cells driven by carrierStatuses from useQuoteStream; Tailwind v4 transition-colors + tw-animate-css for color/pulse animation |
</phase_requirements>

---

## Summary

Phase 5 is a pure frontend enhancement to the existing `/quote/[id]` page. The backend SSE infrastructure (stream route, MongoDB polling, named events) is fully built in Phase 4 and requires no changes. Three new React components need to be built: `AgentStatusGrid` (the 2x4 hero grid), `StreamingTimeline` (the event log), and `CompletionBanner` (the all-done signal). The `useQuoteStream` hook needs augmentation to accumulate a timeline event log and support SSE reconnection/re-sync. `QuoteResultsView` is restructured to adopt the new page layout order.

The stack is entirely within the existing codebase: Tailwind v4 CSS-first config with `tw-animate-css` (already installed), shadcn/ui `Badge`/`Card`, and native React hooks (`useRef`, `useEffect`, `useState`). No new packages are needed. The elapsed timer pattern already exists in `CarrierStatusCard` and can be extracted into a shared `useElapsedTimer` hook or utility function.

The most complex task is the SmartScroll auto-scroll timeline: it must auto-scroll to new entries but pause when the user has scrolled up, resuming when the user scrolls back to the bottom. This pattern requires tracking `scrollTop + clientHeight ≈ scrollHeight` to determine "at bottom" state, a `mouseenter`/`mouseleave` toggle, and an `onScroll` handler — all achievable with native React refs without any library.

**Primary recommendation:** Build the three new components in isolation first (AgentStatusGrid, CompletionBanner, StreamingTimeline), then restructure QuoteResultsView to compose them. Augment useQuoteStream last to add the timeline event accumulator and reconnect re-sync. No new dependencies required.

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| React | 19.2.3 | Component state, effects, refs | Already in project |
| Tailwind CSS v4 | ^4 | CSS-first utility styling | Already in project, CSS-first |
| tw-animate-css | ^1.4.0 | Animation utilities (replaces tailwindcss-animate) | Already installed — shadcn default for v4 |
| shadcn/ui | ^3.8.5 (CLI) | Badge, Card primitives | Already in project, consistent design |
| lucide-react | ^0.575.0 | Icons (CheckCircle2, Clock, AlertCircle) | Already in project |
| clsx + tailwind-merge (cn) | installed | Conditional class merging | Already used throughout codebase |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Native EventSource API | Browser built-in | SSE connection | Already used in useQuoteStream |
| Native useRef/useEffect | React built-in | Scroll management, timers | Auto-scroll timeline, elapsed timers |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Native auto-scroll with refs | `react-scroll-to-bottom` npm package | Package adds bundle weight; native solution is 15 lines and sufficient for this fixed-height timeline |
| tw-animate-css (installed) | `framer-motion` | Framer Motion is powerful but 50KB+ bundle; Tailwind + tw-animate-css covers all needed animations (pulse, transition-colors) with zero extra cost |
| CSS `transition-colors` | JS-driven style interpolation | CSS transitions handle color changes natively; no JS animation overhead |

**Installation:** No new packages needed — all dependencies already installed.

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── components/dashboard/
│   ├── AgentStatusGrid.tsx        # NEW: 2x4 hero grid
│   ├── AgentStatusCell.tsx        # NEW: single grid cell (carrier status)
│   ├── CompletionBanner.tsx       # NEW: "all agents complete" signal
│   ├── StreamingTimeline.tsx      # NEW: event log with auto-scroll
│   ├── QuoteResultsView.tsx       # MODIFY: restructure layout, compose new components
│   ├── CarrierStatusCard.tsx      # KEEP: used in results section below grid
│   └── QuoteResultCard.tsx        # KEEP: unchanged
├── hooks/
│   └── useQuoteStream.ts          # MODIFY: add timelineEvents[], reconnect re-sync
```

### Pattern 1: AgentStatusGrid — 2x4 CSS Grid

**What:** A fixed 2-row × 4-column grid where each cell is `AgentStatusCell`. Driven entirely by `carrierStatuses` from `useQuoteStream`. Cells animate color on status change via Tailwind `transition-colors`.

**When to use:** Replaces the linear list of `CarrierStatusCard` at the top of the page — this is the "hero" visual during a live run.

**Example:**
```tsx
// AgentStatusGrid.tsx
export function AgentStatusGrid({
  carriers,
  carrierStatuses,
  startedAt,
}: AgentStatusGridProps) {
  return (
    <div className="grid grid-cols-4 grid-rows-2 gap-3 sm:grid-cols-4 grid-cols-2">
      {carriers.map((carrier) => (
        <AgentStatusCell
          key={carrier.id}
          carrierId={carrier.id}
          carrierName={carrier.name}
          status={carrierStatuses[carrier.id] ?? "queued"}
          startedAt={startedAt}
        />
      ))}
    </div>
  );
}
```

For responsive collapse on mobile (Claude's discretion): `grid-cols-2 sm:grid-cols-4` gives 2-column on small screens, 4-column from `sm` breakpoint.

### Pattern 2: AgentStatusCell — Animated Color Transitions

**What:** A compact card cell (not the verbose `CarrierStatusCard`). Border/background color transitions per status using `transition-colors duration-500`. Pulse animation on `running`/`extracting` via `animate-pulse` on the status dot (already used in `CarrierStatusCard`).

**The Tailwind v4 way** (verified from official docs): use `transition-colors` + `duration-500` Tailwind utilities. The `tw-animate-css` package (already installed) provides additional animation classes. For custom `@keyframes`, define inside `@theme {}` block in `globals.css` — no `tailwind.config.ts` needed.

```tsx
// Status → background class mapping
function cellBgClass(status: string): string {
  switch (status) {
    case "queued":     return "bg-muted/40 border-muted-foreground/20";
    case "running":    return "bg-primary/5 border-primary/40";
    case "extracting": return "bg-amber-500/5 border-amber-400/40";
    case "completed":  return "bg-green-500/5 border-green-500/40";
    case "failed":     return "bg-destructive/5 border-destructive/30";
    default:           return "bg-muted/40 border-muted-foreground/20";
  }
}

// In JSX:
<div className={cn(
  "rounded-lg border p-3 transition-colors duration-500",
  cellBgClass(status)
)}>
  {/* carrier name, status badge, elapsed */}
</div>
```

**Key insight:** `transition-colors duration-500` handles the smooth color transition automatically when `status` prop changes and React re-renders. No JavaScript animation needed.

### Pattern 3: CompletionBanner — Derived from Final State

**What:** Renders only when `isComplete === true`. Derives counts from `carrierStatuses` (count entries where value is `"completed"` vs `"failed"`). Persists on page refresh because `initialRun` populates `carrierStatuses` and `isComplete` from MongoDB.

```tsx
export function CompletionBanner({
  isComplete,
  carrierStatuses,
  totalCarriers,
  totalElapsedSeconds,
}: CompletionBannerProps) {
  if (!isComplete) return null;

  const completedCount = Object.values(carrierStatuses)
    .filter((s) => s === "completed").length;
  const failedCount = Object.values(carrierStatuses)
    .filter((s) => s === "failed").length;

  return (
    <div className="flex items-center gap-3 rounded-lg bg-green-500/10 border border-green-500/30 px-4 py-3">
      <CheckCircle2 className="size-5 text-green-600 dark:text-green-400 shrink-0" />
      <div className="flex-1 text-sm">
        <span className="font-semibold text-green-700 dark:text-green-300">
          {totalCarriers}/{totalCarriers} carriers complete
        </span>
        <span className="text-muted-foreground ml-2">
          — {completedCount} quote{completedCount !== 1 ? "s" : ""}, {failedCount} failed
        </span>
        {totalElapsedSeconds > 0 && (
          <span className="text-muted-foreground ml-2">
            · {formatElapsed(totalElapsedSeconds)}
          </span>
        )}
      </div>
    </div>
  );
}
```

### Pattern 4: StreamingTimeline — Smart Auto-Scroll

**What:** Fixed max-height overflow list. Auto-scrolls to bottom when new events arrive unless user has scrolled up. Pauses on hover. Resumes when scrolled back to bottom.

**Smart scroll detection (verified pattern from React ecosystem):**
```tsx
// "At bottom" = scrollTop + clientHeight >= scrollHeight - threshold
function isAtBottom(el: HTMLElement, threshold = 8): boolean {
  return el.scrollTop + el.clientHeight >= el.scrollHeight - threshold;
}

// In StreamingTimeline:
const containerRef = useRef<HTMLDivElement>(null);
const autoScrollRef = useRef(true); // tracks whether auto-scroll is active

// Scroll handler — detect user scrolling up
function handleScroll() {
  const el = containerRef.current;
  if (!el) return;
  autoScrollRef.current = isAtBottom(el);
}

// Hover pause/resume
function handleMouseEnter() { autoScrollRef.current = false; }
function handleMouseLeave() {
  // Re-enable auto-scroll only if already at bottom
  const el = containerRef.current;
  if (el && isAtBottom(el)) autoScrollRef.current = true;
}

// Scroll to bottom when new events arrive
useEffect(() => {
  if (!autoScrollRef.current) return;
  const el = containerRef.current;
  if (el) el.scrollTop = el.scrollHeight;
}, [events.length]);
```

**Key insight:** `useRef` for `autoScrollRef` (not `useState`) prevents re-renders on scroll — this is a performance pattern for high-frequency events.

### Pattern 5: Timeline Events in useQuoteStream

**What:** Augment `useQuoteStream` to accumulate a `timelineEvents` array. Each SSE event generates a timeline entry with relative elapsed time from `quoteStartedAt`.

```ts
// New in useQuoteStream return type:
export interface TimelineEvent {
  id: string;           // unique — `${carrierId}-${status}-${Date.now()}`
  carrierId: string;
  carrierName: string;
  status: string;
  elapsedSeconds: number;  // relative to run startedAt
  quote?: NormalizedQuote; // present on "completed" events
}

// Accumulated via:
const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);

// In each SSE listener, after updating carrierStatuses, also:
setTimelineEvents((prev) => [...prev, {
  id: `${data.carrierId}-${data.status}-${Date.now()}`,
  carrierId: data.carrierId!,
  carrierName: carrierNameLookup[data.carrierId!] ?? data.carrierId!,
  status: data.status ?? "unknown",
  elapsedSeconds: Math.floor((Date.now() - runStartMs) / 1000),
  quote: data.quote,
}]);
```

The `carrierNameLookup` can be a `Record<string, string>` prop passed to `useQuoteStream`, or the hook can accept `carriers` array. Since `QuoteResultsView` already has `initialRun.carrierResults` with `carrierName` fields, pass a lookup map.

### Pattern 6: SSE Reconnection Re-Sync

**What:** When SSE connection drops and EventSource auto-reconnects, the hook must re-sync from current MongoDB state without duplicating events.

**How EventSource reconnects (HIGH confidence — MDN verified):**
- `EventSource` auto-reconnects after connection drop with ~3 second delay (browser default)
- If server sends `id:` fields, browser sends `Last-Event-ID` header on reconnect — server can skip already-sent events
- Our current SSE route does NOT send event IDs — it sends only named events with `data:` payloads

**Re-sync strategy for Phase 5 (without modifying the SSE route's event ID logic):**

The existing `useQuoteStream` already handles the reconnect case correctly through its initialization:
1. `initialRun` from MongoDB (server-fetched) initializes `carrierStatuses`, `quoteData`, `errors`
2. On EventSource reconnect, the `useEffect` that opens the SSE connection fires again (because `isComplete` is still `false`)
3. The SSE route starts from scratch, re-polling MongoDB — it will re-emit status events for all carriers, but the hook's `setCarrierStatuses((prev) => ({ ...prev, [id]: status }))` is idempotent — re-emitting the same status produces the same state

**Timeline deduplication on reconnect:** The timeline will re-receive events on reconnect. To avoid duplicates, each timeline event needs a deduplication key. Options:
1. **Simple:** Clear timeline on reconnect and rebuild from MongoDB's `initialRun` on reconnect (fetch fresh state)
2. **Better:** Track `lastEventTimestamp` — filter incoming events that arrive before the last timeline entry's timestamp

**Recommended approach for Phase 5:** On reconnect, fetch fresh MongoDB state via a lightweight GET to `/api/quote/[id]` and reinitialize `carrierStatuses` and `quoteData` from that response (overwriting stale SSE state). This is simpler than event ID tracking and matches the success criterion: "re-syncs from current MongoDB state without duplicating events."

```ts
// In useQuoteStream, on EventSource error (connection drop):
es.onerror = async () => {
  // Fetch current run state from MongoDB for re-sync
  try {
    const res = await fetch(`/api/quote/${quoteRunId}`);
    if (res.ok) {
      const fresh = await res.json() as QuoteRunClientData;
      const { carrierStatuses: freshStatuses, quoteData: freshQuotes, ... }
        = buildInitialState(fresh);
      setCarrierStatuses(freshStatuses);
      setQuoteData(freshQuotes);
      // Don't touch timelineEvents — EventSource auto-reconnects,
      // use dedup key to filter incoming events
    }
  } catch { /* swallow */ }
};
```

### Pattern 7: Elapsed Timer — Extract as Shared Utility

**What:** `CarrierStatusCard` already has `formatElapsed` and `getElapsedSeconds` helpers + a `useEffect` elapsed timer. For Phase 5, these need to be available in `AgentStatusCell` and `CompletionBanner`.

**Recommendation:** Extract to `src/lib/utils/elapsed.ts`:
```ts
export function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}:${s.toString().padStart(2, "0")}` : `0:${s.toString().padStart(2, "0")}`;
}

export function useElapsedTimer(startedAt?: string, stopped = false): number {
  const [elapsed, setElapsed] = useState(() =>
    startedAt ? Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000) : 0
  );
  useEffect(() => {
    if (!startedAt || stopped) return;
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [startedAt, stopped]);
  return elapsed;
}
```

Note: The format in CONTEXT.md examples shows `"0:03"` (minute:seconds with leading zero on seconds), which is `0:${s.toString().padStart(2, '0')}` format — slightly different from the current `${seconds}s` format in `CarrierStatusCard`. Standardize to `M:SS` for Phase 5.

### Pattern 8: Page Layout Restructure in QuoteResultsView

**What:** The Phase 4 `QuoteResultsView` renders a vertical list of `CarrierStatusCard` per carrier. Phase 5 restructures to:
1. `CompletionBanner` (conditional, top)
2. `AgentStatusGrid` (always, hero)
3. Quote result cards for completed carriers (below grid, appear as carriers complete)
4. `StreamingTimeline` (always, bottom)

The `CarrierStatusCard` is **retained** for the quote result section — it shows the full card with `QuoteResultCard` inside its children slot. The grid cells (`AgentStatusCell`) are the compact overview; the full `CarrierStatusCard` is the detailed result.

```tsx
// QuoteResultsView.tsx — new layout structure:
<main className="max-w-4xl mx-auto px-4 py-6 space-y-4">
  {/* Completion banner */}
  {isComplete && <CompletionBanner ... />}

  {/* Hero: Agent status grid */}
  <AgentStatusGrid carriers={...} carrierStatuses={carrierStatuses} startedAt={run.createdAt} />

  {/* Quote result cards — only for completed carriers */}
  <div className="space-y-4">
    {initialRun.carrierResults
      .filter(r => (carrierStatuses[r.carrierId] ?? r.status) === "completed")
      .map(r => (
        <CarrierStatusCard key={r.carrierId} status="completed" ...>
          <QuoteResultCard quote={quoteData[r.carrierId] ?? r.quote} ... />
        </CarrierStatusCard>
      ))}
  </div>

  {/* Streaming timeline */}
  <StreamingTimeline events={timelineEvents} isComplete={isComplete} />
</main>
```

### Anti-Patterns to Avoid

- **Storing auto-scroll state in `useState`:** Scroll events fire very frequently. Use `useRef` for `autoScrollEnabled` to avoid triggering re-renders on every scroll event.
- **Expanding grid cells to show quote details:** CONTEXT.md is explicit — completed cells stay compact. Don't replicate `CarrierStatusCard`'s expansion behavior in `AgentStatusCell`.
- **Defining `@keyframes` in tailwind.config.ts:** In v4, there is no `tailwind.config.ts` for animations. Use `@theme {}` in `globals.css` or rely on `tw-animate-css` (already imported).
- **Using `animate-pulse` on the entire cell:** Only pulse the status indicator dot (or badge), not the entire card — pulsing the full cell would be visually jarring for 8 parallel cards.
- **Watching `timelineEvents` in auto-scroll `useEffect` dependency:** Watch `timelineEvents.length` (a primitive), not the array reference, to avoid infinite loops.
- **Opening new EventSource on every render:** The `useEffect` in `useQuoteStream` gates on `[quoteRunId, isComplete]` — don't add `initialRun` to deps, it changes on every render.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Color transitions between status states | JS `setTimeout` interpolation | Tailwind `transition-colors duration-500` | CSS transitions are GPU-accelerated and free |
| Scroll-to-bottom behavior | Full scroll library | 15 lines with `useRef` + `scrollTop = scrollHeight` | Library adds weight; native is sufficient |
| SSE reconnection | Custom retry loop | Native `EventSource` auto-reconnect | Browser handles reconnect automatically |
| Timeline timestamp formatting | Date library (dayjs/date-fns) | `formatElapsed(seconds)` utility | Relative seconds are simple arithmetic, no date library needed |
| Animation keyframes | Custom CSS animation file | `tw-animate-css` (already installed) + Tailwind `animate-pulse` | Already in project, zero new code |

**Key insight:** All animation, scroll, and timing needs in Phase 5 are covered by existing utilities + native browser APIs. This phase is zero new dependencies.

---

## Common Pitfalls

### Pitfall 1: Grid Layout with 8 Carriers That Don't All Exist Yet

**What goes wrong:** Phase 5 builds with mock mode (1 Hartford carrier). The `AgentStatusGrid` receives however many carriers are in `initialRun.carrierResults` — might be 1, might be 8.

**Why it happens:** Grid is designed for 8 carriers but Phase 4 only wires Hartford.

**How to avoid:** Design `AgentStatusGrid` to render N cells (not hardcode 8). The `initialRun.carrierResults` is the source of truth. A 1-cell or 3-cell grid still works; the 2-row 4-column layout fills with as many carriers as exist.

**Warning signs:** Grid looks broken with 1 cell — verify with `grid-cols-4 grid-rows-2` that single cells still render properly (they will — CSS grid auto-places).

### Pitfall 2: `startedAt` Timing Source for Grid Elapsed Timers

**What goes wrong:** Per-carrier elapsed time needs a `startedAt` timestamp. `SerializedCarrierResult.startedAt` exists (ISO string) from Phase 4. But in mock mode, all carriers start near-simultaneously — the elapsed timer may show 0s for most of the run.

**Why it happens:** The elapsed timer in `CarrierStatusCell` starts from `carrierResult.startedAt` (per-carrier start). In mock mode, this is set when the agent starts — which may be the same as `quoteRun.createdAt`.

**How to avoid:** Use `carrierResult.startedAt` for per-carrier elapsed in the grid. Fall back to `quoteRun.createdAt` if `startedAt` is absent. The `CompletionBanner` uses `quoteRun.createdAt` for total elapsed.

### Pitfall 3: Timeline Event Deduplication on SSE Reconnect

**What goes wrong:** After a connection drop and reconnect, the SSE server re-emits all status events from scratch (it polls MongoDB from the start). The timeline accumulates duplicate entries: "Hartford: Running" appears twice.

**Why it happens:** The current SSE route doesn't track what events were already sent — it starts fresh on each GET request.

**How to avoid:** Assign each timeline event a deduplication key combining `carrierId + status`. Before appending to `timelineEvents`, check if an event with that key already exists:
```ts
setTimelineEvents((prev) => {
  const key = `${carrierId}-${status}`;
  if (prev.some((e) => `${e.carrierId}-${e.status}` === key)) return prev;
  return [...prev, newEvent];
});
```
This is simpler than Last-Event-ID server-side event tracking and sufficient for Phase 5.

### Pitfall 4: `isComplete` Skips SSE on Page Refresh of Completed Run

**What goes wrong:** `useQuoteStream` skips EventSource subscription entirely if `isComplete` is true at mount time (existing behavior, intentional for refresh). But `timelineEvents` will be empty on page refresh — the timeline shows nothing.

**Why it happens:** `timelineEvents` is only populated from live SSE events, not from `initialRun`.

**How to avoid:** Pre-populate `timelineEvents` from `initialRun.carrierResults` in `buildInitialState` when `isComplete` is true. Reconstruct timeline entries from the carrier results' final statuses with elapsed times derived from `startedAt`/`completedAt` date math:
```ts
// In buildInitialState — when run is already terminal:
if (isComplete && initialRun.carrierResults) {
  const runStart = new Date(initialRun.createdAt).getTime(); // need createdAt
  const timelineEvents = initialRun.carrierResults.map(r => ({
    id: `${r.carrierId}-${r.status}-init`,
    carrierId: r.carrierId,
    carrierName: r.carrierName,
    status: r.status,
    elapsedSeconds: r.completedAt
      ? Math.floor((new Date(r.completedAt).getTime() - runStart) / 1000)
      : 0,
    quote: r.quote,
  }));
  return { ..., timelineEvents };
}
```
This requires `initialRun` to pass `createdAt` and `completedAt` to `useQuoteStream`. Pass `runStartedAt` as a separate prop.

### Pitfall 5: Tailwind `transition-colors` Requires Initial Color to Be Set

**What goes wrong:** `transition-colors` only animates between Tailwind colors that are both set. If the initial render has no background class and the update adds one, the transition fires correctly. But if you remove a class and add another in the same render, CSS sees the full `transition-colors` animation.

**Why it happens:** CSS color transitions animate between the computed start and end values. Since Tailwind generates static class names, switching from `bg-primary/5` to `bg-green-500/5` works perfectly — the browser computes the start and end RGB values and interpolates.

**How to avoid:** Map all status values to explicit Tailwind classes (not inline styles). The `cellBgClass()` function pattern above covers all states. Always include a `default` fallback.

### Pitfall 6: Auto-Scroll Container Height

**What goes wrong:** Timeline `max-height` set too small cuts off entries; too large pushes quote cards off-screen.

**How to avoid:** Use `max-h-48` (192px, ~6 entries at 32px each) as a starting point. This is marked as Claude's discretion. Set `overflow-y-auto` on the entries container (inner div), not the outer timeline card. The Card itself should not have fixed height.

---

## Code Examples

Verified patterns from existing codebase + official sources:

### Auto-scroll with pause-on-hover (native React)

```tsx
// StreamingTimeline.tsx
const containerRef = useRef<HTMLDivElement>(null);
const autoScrollRef = useRef(true);
const hoverRef = useRef(false);

function isAtBottom(el: HTMLElement): boolean {
  return el.scrollTop + el.clientHeight >= el.scrollHeight - 8;
}

// Scroll new entries into view
useEffect(() => {
  if (autoScrollRef.current && containerRef.current) {
    containerRef.current.scrollTop = containerRef.current.scrollHeight;
  }
}, [events.length]); // watch length, not array reference

// In JSX:
<div
  ref={containerRef}
  className="max-h-48 overflow-y-auto space-y-1"
  onScroll={() => {
    if (!hoverRef.current && containerRef.current) {
      autoScrollRef.current = isAtBottom(containerRef.current);
    }
  }}
  onMouseEnter={() => { hoverRef.current = true; }}
  onMouseLeave={() => {
    hoverRef.current = false;
    if (containerRef.current) {
      autoScrollRef.current = isAtBottom(containerRef.current);
    }
  }}
>
  {events.map((event) => (
    <TimelineEntry key={event.id} event={event} />
  ))}
</div>
```

### Tailwind v4 custom animation in globals.css

```css
/* globals.css — inside or alongside @theme inline block */
@theme {
  --animate-status-pulse: status-pulse 2s ease-in-out infinite;

  @keyframes status-pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
  }
}
```

Then use `animate-status-pulse` as a Tailwind class. However, `animate-pulse` (built-in) already achieves this effect — use built-in before adding custom.

### Timeline entry format

```tsx
// Timeline entry: "0:12 — Hiscox: Completed ($1,200/mo)"
function formatTimelineEntry(event: TimelineEvent): string {
  const time = formatElapsed(event.elapsedSeconds);
  const statusLabel = event.status.charAt(0).toUpperCase() + event.status.slice(1);

  if (event.status === "completed" && event.quote?.monthlyPremium != null) {
    const premium = event.quote.monthlyPremium.toLocaleString("en-US", {
      style: "currency", currency: "USD", maximumFractionDigits: 0,
    });
    return `${time} — ${event.carrierName}: ${statusLabel} (${premium}/mo)`;
  }
  return `${time} — ${event.carrierName}: ${statusLabel}`;
}
```

### useQuoteStream augmented return type

```ts
// New addition to UseQuoteStreamResult:
export interface UseQuoteStreamResult {
  carrierStatuses: Record<string, string>;
  quoteData: Record<string, NormalizedQuote>;
  isComplete: boolean;
  errors: Record<string, string>;
  credits: Record<string, number>;
  timelineEvents: TimelineEvent[];  // NEW
}
```

### AgentStatusCell — compact grid cell

```tsx
// Compact cell — not the verbose CarrierStatusCard
function AgentStatusCell({ carrierId, carrierName, status, startedAt }: CellProps) {
  const isTerminal = status === "completed" || status === "failed";
  const elapsed = useElapsedTimer(startedAt, isTerminal);

  return (
    <div className={cn(
      "rounded-lg border p-3 transition-colors duration-500 flex flex-col gap-1.5",
      cellBgClass(status)
    )}>
      <div className="flex items-start justify-between gap-1">
        <span className="text-xs font-medium leading-tight">{carrierName}</span>
        {/* Pulse dot for active states */}
        {(status === "running" || status === "extracting") && (
          <span className={cn(
            "size-1.5 rounded-full mt-0.5 shrink-0 animate-pulse",
            status === "running" ? "bg-primary" : "bg-amber-500"
          )} />
        )}
        {status === "completed" && (
          <CheckCircle2 className="size-3.5 text-green-500 shrink-0 mt-0.5" />
        )}
        {status === "failed" && (
          <XCircle className="size-3.5 text-destructive shrink-0 mt-0.5" />
        )}
      </div>
      <div className="flex items-center justify-between">
        <StatusBadge status={status} />
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatElapsed(elapsed)}
        </span>
      </div>
    </div>
  );
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `tailwindcss-animate` plugin | `tw-animate-css` package | shadcn + Tailwind v4 (2025) | Already handled — `tw-animate-css` imported in globals.css |
| `tailwind.config.ts` for keyframes | `@theme {}` in globals.css | Tailwind v4 CSS-first (2024) | No config file for animations — use globals.css |
| `framer-motion` for status transitions | CSS `transition-colors` | React ecosystem maturation | For color transitions, CSS is sufficient and lighter |
| WebSocket for real-time | SSE + EventSource | Project decision | Already established in Phase 4 — not changing |

**Deprecated/outdated:**
- `tailwindcss-animate`: Replaced by `tw-animate-css` in new shadcn projects. The project already uses `tw-animate-css`.
- `tailwind.config.ts` animation config: In Tailwind v4, custom animations go in `@theme {}` block inside CSS.

---

## Open Questions

1. **How many carriers will be in `initialRun.carrierResults` during Phase 5 testing?**
   - What we know: Phase 4 hardcodes Hartford only (`selectedCarriers` filtered to `['hartford']` in the POST route)
   - What's unclear: Phase 5 scope description says "depends on Phase 4" but the roadmap says Phase 5 is "Real-Time Dashboard" and Phase 6 is "Parallel Execution and P0 Carriers"
   - Recommendation: Build `AgentStatusGrid` to work with N carriers (1 to 8). Test with 1 carrier in mock mode. The grid works with any count — CSS grid auto-places cells. Phase 6 will add more carriers and the grid will naturally expand.

2. **Should `useQuoteStream` accept a `carrierNameLookup` map or derive names from `initialRun`?**
   - What we know: Timeline events need `carrierName` strings. `initialRun.carrierResults` has `carrierId` + `carrierName` pairs. `useQuoteStream` currently only receives `quoteRunId` and `initialRun` (as `QuoteRunClientData`, which doesn't include `carrierName`).
   - Recommendation: Either (a) extend `QuoteRunClientData` to include `carrierName` in each carrier result, or (b) accept a separate `carrierNameMap: Record<string, string>` prop. Option (a) is simpler — one change to the interface.

3. **Does `QuoteResultsView` need to widen from `max-w-3xl` to `max-w-4xl` for the 4-column grid?**
   - What we know: Current page is `max-w-3xl`. 4 columns at `max-w-3xl` (768px) works but cells may be narrow (~170px each including gap).
   - Recommendation: Widen to `max-w-4xl` (896px) for the grid area — gives ~200px per cell which is comfortable. This is Claude's discretion.

---

## Sources

### Primary (HIGH confidence)
- [Tailwind CSS v4 Animation Docs](https://tailwindcss.com/docs/animation) — Built-in animations, `@theme` custom keyframe syntax, `motion-safe` variant
- [MDN Server-Sent Events / javascript.info](https://javascript.info/server-sent-events) — EventSource auto-reconnect behavior, Last-Event-ID mechanism
- Existing codebase: `src/hooks/useQuoteStream.ts`, `src/components/dashboard/CarrierStatusCard.tsx`, `src/app/api/quote/[id]/stream/route.ts` — Direct inspection of Phase 4 implementation

### Secondary (MEDIUM confidence)
- [shadcn/ui Tailwind v4 docs](https://ui.shadcn.com/docs/tailwind-v4) — Confirmed `tw-animate-css` replaces `tailwindcss-animate`, data-slot attributes on components
- WebSearch: React auto-scroll pattern with `useRef` + `scrollTop` + `scrollHeight` — multiple consistent sources confirm the `isAtBottom` threshold pattern

### Tertiary (LOW confidence)
- WebSearch: SSE `Last-Event-ID` reconnect in Next.js — Confirmed mechanism is standard but our re-sync approach (fetch fresh MongoDB state on reconnect) is a pragmatic alternative that avoids server-side event ID tracking

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages already in project, verified from package.json + globals.css
- Architecture: HIGH — patterns derived from existing Phase 4 code + official Tailwind docs
- Pitfalls: HIGH — derived from close reading of existing code and known Phase 4 decisions (e.g., `isComplete` gate on SSE subscription, serialized types)
- Auto-scroll pattern: MEDIUM — well-established React pattern from multiple sources, not verified against a single canonical source

**Research date:** 2026-02-25
**Valid until:** 2026-03-25 (stable libraries; Tailwind v4 and React 19 APIs unlikely to change)
