# Phase 6: Parallel Execution and P0 Carriers - Research

**Researched:** 2026-02-25
**Domain:** Parallel async orchestration, retry/backoff, carrier goal templates, normalizers, dashboard UX
**Confidence:** HIGH (all findings grounded in the existing codebase + verified patterns)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Retry & failure behavior**
- Retry on ALL errors (network, timeout, page load, extraction failure) — max 3 retries with exponential backoff
- AgentStatusGrid cell shows "Retry 1/3" with amber state during retries — user sees retry count, not just spinning
- Partial success: show whatever quotes we got + failed cards with error details. CompletionBanner says "1/3 carriers complete — 1 quote, 2 failed"
- Per-carrier manual retry button on failed cards (handleRetry prop already exists from Phase 4)

**Goal template development**
- Mock-first development, TinyFish Playground validation before going live
- If Playground validation fails after 3 attempts, ship carrier with "Coming Soon" fallback — don't block the phase
- Mock responses use varied premiums: Hartford ~$450/mo, Hiscox ~$380/mo, biBerk ~$520/mo — prepares for Phase 7 ranking
- Mock agent simulates staggered completion speeds: Hartford ~2s, Hiscox ~4s, biBerk ~6s — demonstrates the streaming effect

**Dashboard with 3 carriers**
- Full 2x4 grid showing all 8 carriers — 3 active P0 carriers + 5 "Coming Soon" with real carrier names and muted/locked style
- Quote result cards appear immediately as each carrier completes — don't wait for all to finish
- "Coming Soon" cells show actual carrier names (Thimble, Next Insurance, etc.) with lock icon
- Subtle fade + slide-up entrance animation when quote cards appear

**Timeout & concurrency**
- 5-minute per-carrier timeout — no countdown, just transitions to "failed" with TIMEOUT error when hit
- No concurrency cap for 3 carriers — pLimit deferred to Phase 8 (8 carriers)
- Fully independent carrier isolation — one carrier's timeout/failure has zero effect on others (Promise.allSettled behavior)
- Vercel maxDuration stays at 300s — parallel execution means total time = max single carrier time

### Claude's Discretion
- Exact exponential backoff timing (e.g., 2s, 4s, 8s vs 1s, 2s, 4s)
- "Coming Soon" cell visual design details (lock icon style, opacity level)
- Fade/slide-up animation timing and easing
- Hiscox and biBerk normalizer field mapping details

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| ORCH-04 | Failed carrier agents retry with exponential backoff (max 3 attempts) | See Architecture Pattern 1: withRetry() — hand-rolled, no external dep needed |
| ORCH-11 | Per-carrier timeout of 5 minutes — mark as failed with TIMEOUT error if exceeded | TinyFishClient already has AbortController with 5-min timeout; orchestration layer wraps with Promise.race for independent control |
| CARR-02 | Hiscox (P0) goal template — hiscox.com/small-business-insurance — tested and producing valid quotes | See Code Examples: Hiscox goal template scaffold; URL confirmed as `https://www.hiscox.com/small-business-insurance` |
| CARR-03 | biBerk (P0) goal template — biberk.com — tested and producing valid quotes | See Code Examples: biBerk goal template scaffold; URL confirmed as `https://www.biberk.com/get-a-quote/general-liability-protection-coverage` |
| CARR-09 | Every goal template must be validated in TinyFish Playground before Phase 3 execution — no exceptions | Research confirms this validation gate is the safety mechanism; "Coming Soon" fallback covers Playground failures |
</phase_requirements>

---

## Summary

Phase 6 expands single-carrier Hartford execution (Phase 4) to all three P0 carriers executing simultaneously. The foundational infrastructure already exists — the `after()` dispatch loop, `Promise.all` fan-out, SSE polling loop, and per-carrier status tracking are all live and correct. This phase adds three layers on top: (1) a retry wrapper with exponential backoff for carrier-level errors, (2) two new goal templates and normalizers for Hiscox and biBerk, and (3) dashboard changes to show all 8 carrier slots (3 active + 5 "Coming Soon").

The execution pattern is already correct in `route.ts`: `Promise.all(selectedCarriers.map(async (carrierId) => {...}))` inside `after()`. The critical change is removing the Phase 4 filter that hard-coded `hartford` only, then wrapping each carrier's agent call in a retry helper that handles all error types (network, timeout, extraction failure) with exponential backoff and MongoDB state updates for each retry attempt.

The "Retry 1/3" UX in AgentStatusGrid requires adding a `retryCount` field to SSE `status` events (it's already tracked in `CarrierResult.retryCount` in the DB). The normalizer stubs for Hiscox and biBerk already exist but throw — they need real field mapping implementations that mirror the Hartford normalizer pattern closely, since all carriers return the same JSON schema structure (same field names in the goal template prompt).

**Primary recommendation:** Build Plan 06-01 (parallel engine + retry) first, using mock mode end-to-end with all 3 carriers. Plans 06-02 and 06-03 (goal templates) are parallel once 06-01 lands — implement in mock mode, validate in Playground, then cut over to live execution.

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Built-in `Promise.allSettled` | Node.js native | Fan-out parallel execution with isolated failure | Returns all results regardless of individual failures — correct semantic for carrier independence |
| `AbortController` | Node.js native | Per-carrier timeout enforcement | Already used in `TinyFishClient.runLive()` — no new dep |
| `after()` from `next/server` | Next.js 15+ | Background execution past HTTP response | Already in use; Phase 4 decision confirmed this over `waitUntil()` |
| `vitest` | Already installed | Unit tests for retry logic | Project already configured with `vitest.config.ts` |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `tw-animate-css` | Already installed | Fade + slide-up entrance animation for quote cards | Use `animate-in`, `fade-in`, `slide-in-from-bottom` utility classes |
| `lucide-react` | Already installed | Lock icon for "Coming Soon" cells | `Lock` icon from lucide-react |

### No New Dependencies Required

This phase adds zero new npm packages. All needed primitives (async control, animation, icons) are already in the project.

**Installation:**
```bash
# No new packages — all dependencies already installed
```

---

## Architecture Patterns

### Recommended Project Structure Changes

```
src/
├── app/api/quote/
│   └── route.ts                    # MODIFY: remove hartford-only filter, add retry wrapper, expand CARRIER_NAMES
├── lib/tinyfish/
│   ├── goals/
│   │   ├── hiscox.ts              # IMPLEMENT: replace stub with full goal template
│   │   └── biberk.ts              # IMPLEMENT: replace stub with full goal template
│   └── mock/
│       └── delay.ts               # MODIFY: carrier-specific delays (Hartford 2s, Hiscox 4s, biBerk 6s)
├── lib/carriers/normalizers/
│   ├── hiscox.ts                  # IMPLEMENT: replace stub with field mapping
│   └── biberk.ts                  # IMPLEMENT: replace stub with field mapping
└── components/dashboard/
    ├── AgentStatusGrid.tsx         # MODIFY: render 8-slot grid with "Coming Soon" cells
    └── AgentStatusCell.tsx         # MODIFY: add retryCount display ("Retry 1/3" amber state)
```

### Pattern 1: withRetry() — Per-Carrier Retry Wrapper

**What:** An async helper that wraps a carrier agent call, retrying on any error with exponential backoff. Updates MongoDB `retryCount` between attempts. Maximum 3 retries (4 total attempts).

**When to use:** Applied per-carrier inside the `Promise.allSettled` loop in `route.ts`. Each carrier is independently wrapped — one carrier's retries have no effect on others.

**Backoff timing (Claude's discretion):** Use 2s, 4s, 8s (base 2s, multiplier 2x). This gives a worst case of 14s of sleep before final failure, well within the 5-minute timeout. Add ±25% jitter to prevent all 3 carriers retrying simultaneously.

**Example:**
```typescript
// In src/app/api/quote/route.ts — inside the after() callback

async function runCarrierWithRetry(
  carrierId: string,
  quoteRunId: ObjectId,
  business: BusinessProfile,
  client: TinyFishClient,
  maxRetries = 3
): Promise<void> {
  const freshQuoteRuns = await getCollection<Omit<QuoteRun, "_id">>("quoteRuns");
  const carrier = await getCarrierById(carrierId);

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      if (attempt > 0) {
        // Update retryCount in DB so SSE loop picks it up for the UI
        await freshQuoteRuns.updateOne(
          { _id: quoteRunId },
          {
            $set: {
              "carrierResults.$[elem].retryCount": attempt,
              "carrierResults.$[elem].status": "running",
              updatedAt: new Date(),
            },
          },
          { arrayFilters: [{ "elem.carrierId": carrierId }] }
        );
      }

      const goal = buildGoal(carrierId, business);
      const result = await client.runSSE({
        url: carrier?.portalUrl ?? "",
        goal,
        carrierId,
      });

      // Brief delay so "extracting" state is visible in UI
      await new Promise((r) => setTimeout(r, 1000));

      await freshQuoteRuns.updateOne(
        { _id: quoteRunId },
        { $set: { "carrierResults.$[elem].status": "extracting", updatedAt: new Date() } },
        { arrayFilters: [{ "elem.carrierId": carrierId }] }
      );

      const normalizedQuote = normalize(carrierId, result.resultJson);
      const creditsUsed = client.isMockMode ? 0 : CREDITS_PER_CALL;
      await logCredit(quoteRunId, carrierId, creditsUsed, "run-sse");

      await freshQuoteRuns.updateOne(
        { _id: quoteRunId },
        {
          $set: {
            "carrierResults.$[elem].status": "completed",
            "carrierResults.$[elem].quote": normalizedQuote,
            "carrierResults.$[elem].rawResponse": result.resultJson,
            "carrierResults.$[elem].completedAt": new Date(),
            "carrierResults.$[elem].creditsUsed": creditsUsed,
            updatedAt: new Date(),
          },
        },
        { arrayFilters: [{ "elem.carrierId": carrierId }] }
      );
      return; // Success — exit retry loop

    } catch (err) {
      const isLastAttempt = attempt === maxRetries;
      if (isLastAttempt) {
        // All retries exhausted — mark as failed
        const errorMessage = err instanceof Error ? err.message : "Unknown error";
        await freshQuoteRuns.updateOne(
          { _id: quoteRunId },
          {
            $set: {
              "carrierResults.$[elem].status": "failed",
              "carrierResults.$[elem].error": errorMessage,
              "carrierResults.$[elem].completedAt": new Date(),
              updatedAt: new Date(),
            },
          },
          { arrayFilters: [{ "elem.carrierId": carrierId }] }
        );
        return;
      }

      // Exponential backoff with jitter: 2s, 4s, 8s ± 25%
      const baseDelay = Math.pow(2, attempt + 1) * 1000; // 2s, 4s, 8s
      const jitter = baseDelay * 0.25 * (Math.random() * 2 - 1); // ±25%
      await new Promise((r) => setTimeout(r, baseDelay + jitter));
    }
  }
}
```

**Promise.allSettled fan-out (inside after()):**
```typescript
after(async () => {
  // Transition all carriers: queued -> running
  // (can be done in parallel too)
  await Promise.allSettled(
    selectedCarriers.map(async (carrierId) => {
      const freshQuoteRuns = await getCollection<Omit<QuoteRun, "_id">>("quoteRuns");
      await freshQuoteRuns.updateOne(
        { _id: quoteRunId },
        { $set: { "carrierResults.$[elem].status": "running", updatedAt: new Date() } },
        { arrayFilters: [{ "elem.carrierId": carrierId }] }
      );
      await runCarrierWithRetry(carrierId, quoteRunId, businessProfile as BusinessProfile, client);
    })
  );

  // After all carriers settle, update QuoteRun top-level status
  const freshRuns = await getCollection<Omit<QuoteRun, "_id">>("quoteRuns");
  const finalRun = await freshRuns.findOne({ _id: quoteRunId });
  if (finalRun) {
    const allTerminal = finalRun.carrierResults.every(
      r => r.status === "completed" || r.status === "failed"
    );
    const anyCompleted = finalRun.carrierResults.some(r => r.status === "completed");
    if (allTerminal) {
      await freshRuns.updateOne(
        { _id: quoteRunId },
        {
          $set: {
            status: anyCompleted ? "completed" : "failed",
            completedAt: new Date(),
            updatedAt: new Date(),
          },
        }
      );
    }
  }
});
```

**Key insight:** `Promise.allSettled` vs `Promise.all` — use `allSettled` for the outer fan-out so one carrier's persistent failure doesn't short-circuit others. The retry wrapper uses `try/catch` internally; the outer `allSettled` is a safety net for unhandled throws.

### Pattern 2: Staggered Mock Delays Per Carrier

**What:** Update `getMockDelay()` to return carrier-specific delays instead of random 2-5s for all carriers. Hartford 2s, Hiscox 4s, biBerk 6s — creates the "streaming effect" demo moment.

**Example:**
```typescript
// src/lib/tinyfish/mock/delay.ts — updated MOCK_DELAYS map
const MOCK_DELAYS: Record<string, number> = {
  hartford: 2000,
  hiscox: 4000,
  biberk: 6000,
  // P1/P2 carriers keep random 2-5s for Phase 8
};

export async function getMockDelay(carrierId: string): Promise<void> {
  const delay = MOCK_DELAYS[carrierId] ??
    Math.floor(Math.random() * 3000) + 2000;
  await new Promise<void>((resolve) => setTimeout(resolve, delay));
  // TINYFISH_MOCK_FAIL check unchanged
}
```

### Pattern 3: 8-Slot AgentStatusGrid with "Coming Soon"

**What:** The grid must render all 8 carrier slots — 3 active (from `initialRun.carrierResults`) + 5 "Coming Soon" (the P1/P2 carriers not yet wired). The grid is driven by a merged array: active carriers first, then static "Coming Soon" entries.

**Key decisions:**
- "Coming Soon" cells use real carrier names from `DEFAULT_CARRIERS` in `seed.ts`
- Lock icon from lucide-react (`Lock` component)
- Muted/locked visual style: `opacity-50`, `bg-muted/20`, `border-dashed`
- Retry count display in `AgentStatusCell`: if `retryCount > 0` and status is `running`, show amber "Retry 1/3" badge instead of plain "Running"

**Example grid data construction (in QuoteResultsView):**
```typescript
import { DEFAULT_CARRIERS } from "@/lib/carriers/seed";

// Active carriers from the run
const activeCarrierIds = new Set(initialRun.carrierResults.map(r => r.carrierId));

// Static "Coming Soon" entries for carriers not in this run
const comingSoonCarriers = DEFAULT_CARRIERS
  .filter(c => !activeCarrierIds.has(c.id))
  .map(c => ({
    carrierId: c.id,
    carrierName: c.name,
    isComingSoon: true,
  }));

const gridCarriers = [
  ...initialRun.carrierResults.map(r => ({
    carrierId: r.carrierId,
    carrierName: r.carrierName,
    startedAt: r.startedAt,
    retryCount: r.retryCount,  // NEW: pass through for retry badge
    isComingSoon: false,
  })),
  ...comingSoonCarriers,
];
```

### Pattern 4: Hiscox + biBerk Goal Templates

**What:** Both follow the exact same structure as the Hartford goal template — explicit URL, step-by-step form fill instructions, stop-at-quote-page directive, and a terminal "Return result in JSON format" block with the shared schema.

**Why the schema is the same:** TinyFish extracts whatever we tell it to. The goal template defines the output shape, not the carrier. Both Hiscox and biBerk are instructed to return the same field names (`monthlyPremium`, `annualPremium`, etc.) so the normalizer mapping is trivial.

**Hiscox specifics:**
- URL: `https://www.hiscox.com/small-business-insurance`
- Form fields: ZIP code first, then business type (Restaurant), then coverage type (General Liability), then business details
- Hiscox may ask for professional services details — goal should instruct to select "None" or skip
- Hiscox offers BOP and Professional Liability but template targets GL only (Phase 6 scope)

**biBerk specifics:**
- URL: `https://www.biberk.com/get-a-quote/general-liability-protection-coverage` (direct GL quote URL avoids ambiguity)
- Berkshire Hathaway brand — form is known to be streamlined (quote in ~5 minutes per official docs)
- biBerk NY: GL available in New York, confirmed for ZIP 10001
- Liquor liability question may appear for restaurants — goal should instruct to skip/decline add-ons

### Pattern 5: Hiscox + biBerk Normalizers

**What:** Both normalizer stubs already exist in `src/lib/carriers/normalizers/`. Replace the `throw` with real `extractNumber()` logic identical to `normalizeHartford()`.

**Why near-identical to Hartford:** The goal template returns the same JSON schema for all carriers. The normalizer's job is to defensively extract from that schema, not to parse carrier-specific formats. The only carrier-specific field is `coverageType: "gl"` (hardcoded for Phase 6 scope).

**Example (Hiscox — biBerk is identical pattern):**
```typescript
// src/lib/carriers/normalizers/hiscox.ts
import type { NormalizedQuote } from "@/types";

function extractNumber(val: unknown): number | null {
  if (typeof val === "number" && !isNaN(val) && isFinite(val)) return val;
  if (typeof val === "string") {
    const cleaned = val.replace(/[$,\s]/g, "");
    const parsed = parseFloat(cleaned);
    return !isNaN(parsed) && isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function normalizeHiscox(raw: Record<string, unknown>): NormalizedQuote {
  const monthlyPremium = extractNumber(raw.monthlyPremium);
  const annualPremium = extractNumber(raw.annualPremium);
  const includedCoverages = Array.isArray(raw.includedCoverages)
    ? (raw.includedCoverages as unknown[]).filter((i): i is string => typeof i === "string")
    : [];
  const exclusions = Array.isArray(raw.exclusions)
    ? (raw.exclusions as unknown[]).filter((i): i is string => typeof i === "string")
    : [];
  let validUntil: Date | undefined;
  if (typeof raw.validUntil === "string" && raw.validUntil.length > 0) {
    const d = new Date(raw.validUntil);
    if (!isNaN(d.getTime())) validUntil = d;
  }
  return {
    monthlyPremium,
    annualPremium,
    coverageType: "gl",
    perOccurrenceLimit: extractNumber(raw.perOccurrenceLimit),
    aggregateLimit: extractNumber(raw.aggregateLimit),
    deductible: extractNumber(raw.deductible),
    includedCoverages,
    exclusions,
    quoteId: typeof raw.quoteId === "string" && raw.quoteId.length > 0 ? raw.quoteId : undefined,
    validUntil,
    isPartial: monthlyPremium === null || annualPremium === null,
  };
}
```

### Pattern 6: SSE Retry Count Propagation

**What:** The SSE stream route already reads `retryCount` from `carrierResults` in MongoDB and emits it in the `status` event payload. The client (`useQuoteStream`) needs to forward it, and `AgentStatusCell` needs to render "Retry 1/3" when `retryCount > 0` and status is `"running"`.

**SSE route change (minimal):** The `status` event enqueue in stream route already sends `carrierId` and `status`. Add `retryCount` to the payload:
```typescript
// stream/route.ts — existing status enqueue
enqueue("status", {
  carrierId: result.carrierId,
  status: result.status,
  retryCount: result.retryCount,  // ADD THIS
});
```

**useQuoteStream change:** Add `retryCounts: Record<string, number>` to the hook's return value, populated from `status` events when `data.retryCount` is present.

**AgentStatusCell change:** Accept optional `retryCount?: number` prop. When `status === "running"` and `retryCount > 0`, show amber "Retry 1/3" badge instead of plain "Running" badge.

### Pattern 7: Fade + Slide-Up Animation for Quote Cards

**What:** Quote cards appear as carriers complete. Wrap each card in a `div` with `animate-in fade-in slide-in-from-bottom-4 duration-300` (from `tw-animate-css`, already installed). Apply to the completed carrier card loop in `QuoteResultsView`.

**Example:**
```tsx
// In QuoteResultsView — completed cards loop
.map((r) => {
  return liveQuote ? (
    <div
      key={r.carrierId}
      className="animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <CarrierStatusCard ...>
        <QuoteResultCard ... />
      </CarrierStatusCard>
    </div>
  ) : null;
})
```

### Anti-Patterns to Avoid

- **Using `Promise.all` instead of `Promise.allSettled` for the outer fan-out:** `Promise.all` short-circuits on first rejection. If one carrier fails after all retries, it would abort the other carriers mid-execution. Use `allSettled` always.
- **Applying the TIMEOUT type check from TinyFishClient.runLive() as a gate:** The client already throws with `{ type: "TIMEOUT" }` on AbortError. The retry wrapper should retry TIMEOUT errors too (it could be a transient TinyFish issue). The 5-minute per-carrier wall-clock limit is enforced by TinyFishClient's own AbortController.
- **Sharing a single MongoDB getCollection call across all carriers:** Each carrier's retry wrapper should call `getCollection` inside its loop. The connection pool handles this; stale collection references cause subtle issues after long-running operations.
- **Retrying with the same delay every time (linear backoff):** Causes retry storms. Use exponential with jitter.
- **Building a "Coming Soon" database entry:** The 5 coming-soon entries are static UI presentation only. No DB writes needed — they're derived from `DEFAULT_CARRIERS` filtered against active carrier IDs.
- **Calling `buildGoal` for "Coming Soon" carriers:** Only call `buildGoal` for carriers in `selectedCarriers` (the ones with actual CarrierResult entries in the run). The registry stub functions throw — calling them for placeholder carriers would crash.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Retry logic | Custom state machine | Simple for-loop with `await sleep()` | All needed: attempt counter, delay, MongoDB update. No complex orchestration needed for 3 carriers/3 retries. |
| Animation | Custom CSS keyframes | `tw-animate-css` classes already installed | `animate-in fade-in slide-in-from-bottom-4` is exactly what's needed — already available. |
| Concurrency limiting | Custom semaphore / pLimit | None needed for Phase 6 | Only 3 carriers — no need. pLimit is for Phase 8 (8 carriers). |
| Jitter | Complex jitter library | Inline `Math.random()` | `baseDelay * 0.25 * (Math.random() * 2 - 1)` is sufficient — one line. |
| Timeout | Separate timeout wrapper | TinyFishClient already has AbortController | The 5-min timeout is already in `runLive()`. No new timeout logic needed at the orchestration layer. |

**Key insight:** This phase is orchestration wiring and template writing, not infrastructure building. The heavy lifting (SSE, MongoDB, retry primitives) is all in place. The work is: (1) remove the Phase 4 `hartford`-only filter, (2) add a for-loop retry wrapper, (3) implement two goal templates, (4) implement two normalizers, (5) update the grid to show 8 slots.

---

## Common Pitfalls

### Pitfall 1: Phase 4 Hartford-Only Filter Still Active
**What goes wrong:** After removing the filter in `route.ts`, the `selectedCarriers` filter `c === "hartford"` must be removed, and `CARRIER_NAMES` lookup must expand to include hiscox and biberk. The Phase 4 route hardcodes this filter and the CARRIER_NAMES map only has hartford.
**Why it happens:** Phase 4 decision comment says "Phase 6 switches to registry lookup." This is the moment.
**How to avoid:** Replace `CARRIER_NAMES` inline object with a call to `getCarrierById(carrierId)` from the registry, or expand the inline map to all 8 carriers.
**Warning signs:** Only Hartford agent appears in the SSE grid even when all 3 P0 carriers are selected.

### Pitfall 2: QuoteRun Top-Level Status Not Updated on Partial Success
**What goes wrong:** If Hartford completes but Hiscox fails, the QuoteRun `status` field might remain `"running"` or get set to `"failed"` incorrectly. The current Phase 4 code sets `status: "completed"` inside each carrier's success branch — if biBerk sets it after Hartford does, that's fine, but if biBerk fails last, it sets `status: "failed"` — overwriting Hartford's `"completed"` status.
**Why it happens:** The current per-carrier code sets the top-level `status` field inside each carrier's success/failure branch. With multiple carriers, the last one to write "wins," which may not reflect partial success correctly.
**How to avoid:** After `Promise.allSettled` resolves, compute the final status once: if any completed → `"completed"` (partial or full), if all failed → `"failed"`. Set the top-level status in a single write after all carriers finish.
**Warning signs:** CompletionBanner shows "Failed" even though some quotes came in.

### Pitfall 3: retryCount Not Initialized in CarrierResult
**What goes wrong:** The `CarrierResult` interface already has `retryCount: number` and the POST route initializes it to `0`. The retry wrapper increments this in MongoDB. If the SSE stream reads a stale snapshot of the DB, it may miss the first retry transition.
**Why it happens:** SSE polls every 1.5s. With a 2s retry delay, there's a timing window where the retry has started but the poll hasn't picked it up yet.
**How to avoid:** The SSE loop will catch it on the next poll — the 1.5s delay means at most ~1.5s of lag before the user sees "Retry 1/3". This is acceptable; no special fix needed.
**Warning signs:** Retry count in UI lags behind actual retry attempt by 1 poll cycle. Expected behavior, not a bug.

### Pitfall 4: buildHiscoxGoal / buildBiberkGoal Stubs Still Throw
**What goes wrong:** The goal builder stubs in `hiscox.ts` and `biberk.ts` call `throw new Error("not yet implemented")`. Until these are replaced, any attempt to run the agent for these carriers will crash the `after()` callback, causing both to fail immediately on the first attempt (then retry 3 times, all failing in <1ms).
**Why it happens:** This is by design — the stubs are explicit until Phase 6 implements them.
**How to avoid:** Plan 06-01 should wire up the parallel engine AND implement the normalizer stubs (even if the goal templates aren't ready yet). The mock mode uses fixtures — the goal template is only called in live mode. Alternatively, implement mock-compatible goal templates early.
**Warning signs:** In mock mode, carrier agents still call `buildGoal()` (line in route.ts: `const goal = buildGoal(carrierId, businessProfile)`). Mock mode returns a fixture without executing the goal, BUT `buildGoal` is called before `client.runSSE()` — so the stub throw happens before the mock path. Both goal template stubs must be replaced before enabling hiscox/biberk in mock mode.

### Pitfall 5: TinyFish Concurrent Session Limits
**What goes wrong:** Running 3 simultaneous TinyFish agents may hit concurrent session rate limits on the API account.
**Why it happens:** Unknown — TinyFish's documentation mentions scaling "from 1 to 1,000 parallel agents" but specific API plan limits are undocumented in public sources.
**How to avoid:** Test 3-carrier parallel execution in Playground first. If rate limit errors appear, add a small stagger (e.g., 500ms delay between carrier dispatches) — this does NOT affect parallelism significantly since agents run for 60-300s.
**Warning signs:** All 3 carriers fail with HTTP 429 or "too many sessions" type errors in the TinyFish response.

### Pitfall 6: biBerk NY Availability Check
**What goes wrong:** biBerk GL is listed as available only in 28 states. NYC (10001, NY) may or may not be covered.
**Why it happens:** biBerk has a narrower geographic footprint than Hartford/Hiscox.
**How to avoid:** The official biBerk site (`biberk.com/where-we-insure/new-york-business-insurance`) confirms NY is a supported state. Mario's Pizza at 10001 should work. Validate in Playground first.
**Warning signs:** biBerk form returns a "not available in your state" error during Playground validation.

---

## Code Examples

Verified patterns from the existing codebase and confirmed research:

### Existing: TinyFishClient Mock Mode Entry Point
```typescript
// src/lib/tinyfish/client.ts — mock path (line 100-103)
// IMPORTANT: buildGoal() is called BEFORE runSSE() in route.ts
// Goal template stubs throw BEFORE this mock path is reached
if (this.mockMode) {
  return this.runMock(request, onEvent);
}
```

### Existing: CarrierResult.retryCount Already in DB Schema
```typescript
// src/types/index.ts — line 88
export interface CarrierResult {
  carrierId: string;
  carrierName: string;
  status: CarrierResultStatus;
  quote?: NormalizedQuote;
  rawResponse?: Record<string, unknown>;
  error?: string;
  retryCount: number;      // ← Already typed, initialized to 0 in POST route
  startedAt: Date;
  completedAt?: Date;
  creditsUsed: number;
}
```

### Existing: CARRIER_NAMES to Replace in route.ts
```typescript
// src/app/api/quote/route.ts — lines 31-33 — MUST EXPAND IN PHASE 6
const CARRIER_NAMES: Record<string, string> = {
  hartford: "The Hartford",
  // Phase 6: add hiscox, biberk — or switch to getCarrierById() registry call
};
```

### Existing: Phase 4 Hartford-Only Filter — MUST REMOVE
```typescript
// src/app/api/quote/route.ts — line 47 — DELETE THIS FILTER
const selectedCarriers = (carriers ?? []).filter((c) => c === "hartford");
```

### Goal Template Pattern (Hiscox scaffold)
```typescript
// src/lib/tinyfish/goals/hiscox.ts
export function buildHiscoxGoal(business: BusinessProfile): string {
  return `
Navigate to https://www.hiscox.com/small-business-insurance

Click "Get a Quote" or "Start a Quote" to begin the quoting process.

Enter ZIP code: ${business.zip}
When asked for business type or industry, select "Restaurant" or "Food Service" as the closest match.
Select "General Liability" as the coverage type if prompted to choose.

Fill in the business information form with these exact values:
- Business Name: ${business.name}
- Entity Type: ${entityLabel(business.entityType)}
- Annual Revenue: $${business.annualRevenue.toLocaleString()}
- Number of Employees: ${business.employeeCount}
- Years in Business: ${business.yearsInBusiness}
- Claims in past 3 years: ${business.hasClaimsHistory ? "Yes" : "No"}

Click "Next", "Continue", or "Get Quote" to advance through all form steps.
Do NOT click "Buy", "Purchase", or "Bind Policy" — stop at the quote results page.
If asked about professional services, errors/omissions, or other coverage add-ons, decline them.
If a CAPTCHA appears, solve it.

Once you reach the quote results page with a premium amount visible:

Return result in JSON format:
{
  "carrier": "hiscox",
  "monthlyPremium": <number — monthly premium in dollars, REQUIRED>,
  "annualPremium": <number — annual premium in dollars, REQUIRED>,
  "perOccurrenceLimit": <number or null>,
  "aggregateLimit": <number or null>,
  "deductible": <number or null>,
  "includedCoverages": [<coverage names as strings>],
  "exclusions": [<excluded items as strings>],
  "quoteId": "<quote reference number if visible, otherwise null>",
  "validUntil": "<quote expiration date as YYYY-MM-DD if visible, otherwise null>"
}

monthlyPremium and annualPremium are required. All other fields are null if not visible.
`.trim();
}
```

### "Coming Soon" Cell Visual Pattern
```tsx
// AgentStatusCell — conditional rendering for isComingSoon prop
function ComingSoonCell({ carrierName }: { carrierName: string }) {
  return (
    <div className="rounded-lg border border-dashed border-muted-foreground/20 p-3 flex flex-col gap-1.5 opacity-50">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium truncate text-muted-foreground">
          {carrierName}
        </span>
        <Lock className="size-3 text-muted-foreground" />
      </div>
      <div className="flex items-center">
        <Badge variant="secondary" className="text-xs opacity-70">
          Coming Soon
        </Badge>
      </div>
    </div>
  );
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `Promise.all` (fails fast) | `Promise.allSettled` (collects all) | ES2020 / widely adopted | Correct semantic for independent carrier isolation |
| `waitUntil()` from `@vercel/functions` | `after()` from `next/server` | Next.js 15+ | Phase 4 already uses `after()` — idiomatic for App Router |
| Manual retry loops | `p-retry` / `exponential-backoff` npm | Ongoing | For 3-carrier/3-retry scope, inline loop is simpler than adding a dep |

**Deprecated/outdated:**
- Phase 4 Hartford-only filter: Explicitly commented as "Phase 6 removes this" in route.ts
- Single-carrier `after()` loop: Was correct for Phase 4; Phase 6 replaces with `Promise.allSettled` fan-out

---

## Open Questions

1. **TinyFish concurrent session limits**
   - What we know: TinyFish markets "1 to 1,000 parallel agents" capability; no documented per-plan concurrent limit found in public docs
   - What's unclear: Whether the free/starter API plan has a lower concurrency limit than enterprise
   - Recommendation: Proceed with 3 simultaneous agents. If 429 or session-limit errors appear in Playground or live, add 500ms dispatch stagger between carriers in `after()` — this preserves near-parallel behavior while staying within limits.

2. **biBerk goal template — "only available in 28 states" caveat**
   - What we know: biBerk NY page confirms NY is supported; GL direct quote URL exists
   - What's unclear: Whether the Playground run with Mario's Pizza (10001, NY) succeeds or hits a state eligibility wall
   - Recommendation: Test in Playground first. If NY is blocked, use an alternative test ZIP (e.g., CT or TX) for initial template development, then verify NY works before Phase 6 completion.

3. **Hiscox form flow — ZIP-first vs coverage-first**
   - What we know: Hiscox quote form starts with ZIP code; then business type selection; then coverage picker
   - What's unclear: Whether the form requires a Hiscox account login or redirects to a broker at any point
   - Recommendation: Playground validation is the gate. If the form requires login, the goal template cannot be completed without credentials — this triggers the "Coming Soon" fallback.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest (already configured) |
| Config file | `vitest.config.ts` (project root) |
| Quick run command | `npm run test` |
| Full suite command | `npm run test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ORCH-04 | Retry wrapper retries up to 3 times on error | unit | `npm run test -- --reporter verbose src/lib/__tests__/retry.test.ts` | ❌ Wave 0 |
| ORCH-04 | Retry wrapper uses exponential backoff delays | unit | `npm run test -- --reporter verbose src/lib/__tests__/retry.test.ts` | ❌ Wave 0 |
| ORCH-04 | Retry wrapper marks carrier as failed after 3 retries exhausted | unit | `npm run test -- --reporter verbose src/lib/__tests__/retry.test.ts` | ❌ Wave 0 |
| ORCH-11 | TinyFishClient throws TIMEOUT error type on AbortError | unit | `npm run test -- --reporter verbose src/lib/__tests__/tinyfish-client.test.ts` | ❌ Wave 0 |
| CARR-02 | normalizeHiscox extracts monthlyPremium/annualPremium from fixture | unit | `npm run test -- --reporter verbose src/lib/__tests__/normalizers.test.ts` | ❌ Wave 0 |
| CARR-02 | normalizeHiscox returns isPartial: true when monthlyPremium is null | unit | `npm run test -- --reporter verbose src/lib/__tests__/normalizers.test.ts` | ❌ Wave 0 |
| CARR-03 | normalizeBiberk extracts monthlyPremium/annualPremium from fixture | unit | `npm run test -- --reporter verbose src/lib/__tests__/normalizers.test.ts` | ❌ Wave 0 |
| CARR-09 | Playground validation gate | manual | N/A — manual Playground run required | manual-only |

**Manual-only justification for CARR-09:** TinyFish Playground is an external web service. There is no way to automate or mock this validation in a unit test — it requires a human to paste the goal template into the Playground UI and confirm a valid quote extraction.

### Sampling Rate
- **Per task commit:** `npm run test`
- **Per wave merge:** `npm run test`
- **Phase gate:** Full suite green before verification

### Wave 0 Gaps

- [ ] `src/lib/__tests__/retry.test.ts` — covers ORCH-04 (retry logic: 3 attempts max, backoff delays, final failure state)
- [ ] `src/lib/__tests__/tinyfish-client.test.ts` — covers ORCH-11 (AbortController timeout → TIMEOUT error type)
- [ ] `src/lib/__tests__/normalizers.test.ts` — covers CARR-02, CARR-03 (Hiscox + biBerk normalizer field extraction)

---

## Sources

### Primary (HIGH confidence)
- Existing codebase (`src/app/api/quote/route.ts`, `src/lib/tinyfish/client.ts`, `src/types/index.ts`, `src/lib/carriers/normalizers/`, `src/lib/tinyfish/goals/`, `src/components/dashboard/`) — direct code inspection
- `src/lib/__tests__/credits.test.ts` — confirmed Vitest test pattern used in project
- `vitest.config.ts` — confirmed test runner configuration

### Secondary (MEDIUM confidence)
- [TinyFish Web Agent Documentation](https://docs.tinyfish.ai/) — goal template structure, JSON schema output, `browser_profile: "stealth"` for bot-protected sites
- [TinyFish Cookbook (GitHub)](https://github.com/tinyfish-io/tinyfish-cookbook) — parallel agent patterns, TinySkills cookbook confirms parallel API calls work
- [Hiscox Small Business Insurance](https://www.hiscox.com/small-business-insurance) — confirmed quote URL and form entry point
- [biBerk GL Quote Page](https://www.biberk.com/get-a-quote/general-liability-protection-coverage) — confirmed direct GL quote URL
- [biBerk New York Business Insurance](https://www.biberk.com/where-we-insure/new-york-business-insurance) — confirmed NY state availability
- [exponential-backoff npm](https://www.npmjs.com/package/exponential-backoff) — backoff pattern reference; confirmed inline loop is simpler for this scope

### Tertiary (LOW confidence)
- TinyFish concurrent session limit: not found in public documentation — flagged as open question

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new deps; all patterns verified against existing codebase
- Architecture: HIGH — retry wrapper, goal template structure, and normalizer patterns directly derived from existing Hartford implementation
- Pitfalls: HIGH — Pitfalls 1-4 come directly from reading Phase 4 code; Pitfalls 5-6 are MEDIUM (external service behavior)
- Carrier-specific form flows: MEDIUM — carrier URLs confirmed; step-by-step flows require Playground validation

**Research date:** 2026-02-25
**Valid until:** 2026-03-25 (stable domain — only TinyFish API changes would invalidate)
