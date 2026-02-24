# Phase 4: Single Carrier Pipeline - Research

**Researched:** 2026-02-24
**Domain:** Next.js App Router API routes, SSE streaming, MongoDB write patterns, React client-side navigation
**Confidence:** HIGH (official Next.js 16 docs verified, MongoDB driver docs verified, existing codebase examined)

## Summary

Phase 4 wires together the components built in Phases 1-3 into a working end-to-end pipeline for a single carrier (Hartford). Three API routes must be created: `POST /api/quote` (dispatches Hartford via background task, returns quoteRunId), `GET /api/quote/[id]/stream` (SSE polling loop), and `GET /api/quote/[id]` (fetch final state). A results page at `/quote/[id]` subscribes to the SSE stream and renders the Hartford quote card.

The most critical architectural decisions are already locked from earlier research: Node.js runtime + `maxDuration=300` (NOT Edge Runtime — MongoDB driver is incompatible with Edge), `after()` from `next/server` as the background task mechanism (stable in Next.js 15.1+, replaces `@vercel/functions` `waitUntil` for App Router), and `X-Accel-Buffering: no` header on the SSE route to prevent Nginx/Vercel proxy buffering.

The codebase already has: `TinyFishClient` with `runSSE()`, `buildGoal("hartford", business)`, `normalizeHartford(raw)`, `getCollection<T>()`, `logCredit()`, `checkPreflightBudget()`, typed `QuoteRun`/`CarrierResult` interfaces, mock fixtures, and the `BusinessProfileFormData` Zod schema. Phase 4 builds on all of these — it is integration work, not new library work.

**Primary recommendation:** Use `after()` from `next/server` for the background agent dispatch. It is the idiomatic Next.js 15/16 mechanism for post-response work in route handlers and works on both Vercel and local Node.js dev servers. Use MongoDB `$set` with `arrayFilters` to update individual `CarrierResult` elements within the embedded `carrierResults` array in the `QuoteRun` document.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Post-submit experience:**
- Redirect immediately to `/quote/[id]` after form submission
- Submit button shows spinner + disables during the API call (POST returns quoteRunId near-instantly)
- Results page is fully persistent — shareable URL, works on page refresh, SSE reconnects if still in progress
- "New Quote" button in header navigates back to `/quote/new` — no edit/resubmit from results page

**Streaming status UX:**
- Status card for Hartford showing step progression: queued → running → extracting → completed
- Steps light up as they complete — clear visual indicator of current state
- Elapsed time counter shown (no estimated time — agent timing varies)
- On completion: card animates/expands to reveal the quote result inline — smooth transition
- Purely visual — no sounds, no browser notifications

**Error & timeout behavior:**
- On failure: status card shows "Failed" state (red indicator) with a "Retry" button
- No automatic retry — each TinyFish call costs credits, let user decide
- No hard client-side timeout — server has maxDuration=300 (5 min), show elapsed time so user knows it's still going
- Error display: friendly human-readable message ("Hartford couldn't complete the quote") + expandable "Show details" toggle for technical error info

**Result display:**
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

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| ORCH-01 | System dispatches TinyFish agents to all selected carriers in parallel via Promise.all with waitUntil() | `after()` from `next/server` is the idiomatic mechanism; wraps `Promise.all` over selected carriers |
| ORCH-02 | Each carrier agent uses a natural language goal template to navigate the carrier's quote form | `buildGoal("hartford", business)` already implemented in `src/lib/tinyfish/goals/index.ts` |
| ORCH-03 | Per-carrier status tracks through queued -> running -> extracting -> completed/failed | `CarrierResultStatus` type already defined; MongoDB `$set` + `arrayFilters` update embedded array elements |
| ORCH-12 | POST /api/quote returns quoteRunId immediately; agent execution runs non-blocking in background via waitUntil() | `after()` runs after response is sent; route returns 201 with quoteRunId before agents start |
| STRM-01 | SSE endpoint streams real-time agent status updates to the dashboard | `ReadableStream` in Node.js route handler + MongoDB polling loop |
| STRM-02 | SSE route uses Node.js runtime with maxDuration=300 and Fluid Compute (not Edge Runtime) | `export const runtime = "nodejs"` + `export const maxDuration = 300` route segment config |
| STRM-03 | SSE includes X-Accel-Buffering: no header for Vercel compatibility | Header set explicitly on the `new Response(stream, { headers: {...} })` |
| STRM-04 | Quote results persist in MongoDB and survive page refresh | QuoteRun document in MongoDB; `/quote/[id]` page fetches from DB on load; SSE reconnects if still running |
</phase_requirements>

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `next/server` (`after`) | 16.1.6 (stable since 15.1.0) | Background task dispatch after response is sent | Built into Next.js; no extra dependency; replaces `@vercel/functions` `waitUntil` for App Router |
| `next/navigation` (`useRouter`) | 16.1.6 | Client-side redirect after form submit | Standard App Router client navigation; `router.push()` for programmatic redirect |
| `mongodb` driver | ^7.1.0 (already installed) | Write CarrierResult updates + SSE polling queries | Already used in Phases 1-2; `$set` + `arrayFilters` for embedded array updates |
| `ReadableStream` + `TextEncoder` | Web APIs (Node.js runtime) | SSE stream construction in route handler | No extra library; standard Web API available in Node.js 18+ |
| `EventSource` | Browser Web API | SSE client subscription in React hook | No extra library; browser-native; handles reconnect automatically |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `next/server` (`NextResponse`) | 16.1.6 | JSON responses with status codes | `NextResponse.json(data, { status: 201 })` for POST /api/quote |
| shadcn/ui components | already installed | Quote card, status card, badge, progress indicator | Use existing `Card`, `Badge`, `Button` primitives — no new installs needed |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `after()` from `next/server` | `waitUntil` from `@vercel/functions` | `after()` is the official Next.js 15+ solution, works on any platform (not Vercel-specific). `waitUntil` is lower-level and cross-framework. Use `after()`. |
| MongoDB polling in SSE loop | MongoDB Change Streams | Change Streams require a replica set — Atlas M0 free tier supports it but adds connection complexity. Polling at 1-2s interval is simpler and sufficient for this use case. |
| Custom SSE keepalive | EventSource auto-reconnect | EventSource reconnects automatically on 3xx/5xx or connection drop. A 15s keepalive comment (`:\n\n`) prevents proxy timeouts on intermediaries. |

**Installation:** No new packages needed. All dependencies are already installed.

---

## Architecture Patterns

### Recommended Project Structure (additions for Phase 4)
```
src/
├── app/
│   ├── api/
│   │   └── quote/
│   │       ├── route.ts                  # POST: create QuoteRun, dispatch Hartford via after()
│   │       └── [id]/
│   │           ├── route.ts              # GET: fetch QuoteRun by ID
│   │           └── stream/
│   │               └── route.ts          # GET: SSE stream with MongoDB polling
│   └── quote/
│       └── [id]/
│           └── page.tsx                  # Results page: status cards + quote card
├── components/
│   └── dashboard/
│       ├── CarrierStatusCard.tsx         # queued→running→extracting→completed card with elapsed timer
│       └── QuoteResultCard.tsx           # Premium, limits, deductible, carrier logo, credit indicator
└── hooks/
    └── useQuoteStream.ts                 # EventSource hook for SSE subscription
```

### Pattern 1: POST /api/quote — Background Dispatch with `after()`

**What:** Route validates input, creates QuoteRun, returns 201 immediately, then dispatches Hartford via `after()`.

**Critical detail:** `after()` runs AFTER the response is sent to the client. The `Promise.all` inside it runs the carrier agents concurrently. This works on Vercel with Fluid Compute (extending invocation lifetime) and locally in Node.js dev server.

**Example:**
```typescript
// Source: https://nextjs.org/docs/app/api-reference/functions/after (verified)
// src/app/api/quote/route.ts

import { after } from "next/server";
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getCollection } from "@/lib/db/mongodb";
import { buildGoal } from "@/lib/tinyfish/goals";
import { TinyFishClient } from "@/lib/tinyfish/client";
import { normalizeHartford } from "@/lib/carriers/normalizers/hartford";
import { logCredit, checkPreflightBudget } from "@/lib/credits";
import type { QuoteRun, CarrierResult, BusinessProfile } from "@/types";

export async function POST(request: Request) {
  const body = await request.json();
  // Validate with existing businessProfileSchema (or a subset API schema)
  const { business, carriers } = body as {
    business: BusinessProfile;
    carriers: string[];
  };

  // Phase 4: only Hartford is supported
  const selectedCarriers = carriers.filter((c) => c === "hartford");

  // Pre-flight credit check
  await checkPreflightBudget(selectedCarriers.length);

  // Persist business profile
  const businessProfiles = await getCollection<BusinessProfile>("businessProfiles");
  const { insertedId: businessProfileId } = await businessProfiles.insertOne({
    ...business,
    userId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  // Create QuoteRun with all carriers in "queued" status
  const quoteRuns = await getCollection<QuoteRun>("quoteRuns");
  const carrierResults: CarrierResult[] = selectedCarriers.map((carrierId) => ({
    carrierId,
    carrierName: "The Hartford", // Phase 4: hardcoded; Phase 6 uses registry
    status: "queued",
    retryCount: 0,
    startedAt: new Date(),
    creditsUsed: 0,
  }));

  const { insertedId: quoteRunId } = await quoteRuns.insertOne({
    userId: null,
    businessProfileId,
    business: { ...business, createdAt: new Date(), updatedAt: new Date() },
    selectedCarriers,
    carrierResults,
    status: "pending",
    creditsCost: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  // Dispatch agents AFTER response is sent
  const tinyfishApiKey = process.env.TINYFISH_API_KEY ?? "";
  const mockMode = process.env.TINYFISH_MOCK_MODE === "true";

  after(async () => {
    await Promise.all(
      selectedCarriers.map(async (carrierId) => {
        const runsColl = await getCollection<QuoteRun>("quoteRuns");

        // Transition: queued → running
        await runsColl.updateOne(
          { _id: quoteRunId },
          {
            $set: {
              "carrierResults.$[elem].status": "running",
              "carrierResults.$[elem].startedAt": new Date(),
              updatedAt: new Date(),
            },
          },
          { arrayFilters: [{ "elem.carrierId": carrierId }] }
        );

        try {
          const client = new TinyFishClient(tinyfishApiKey, mockMode);
          const goal = buildGoal(carrierId, business);

          const result = await client.runSSE(
            {
              url: "https://www.thehartford.com/business-insurance",
              goal,
              carrierId,
            },
            // Optional: emit "extracting" on intermediate events
            (event) => {
              if (event.status === "extracting") {
                runsColl.updateOne(
                  { _id: quoteRunId },
                  {
                    $set: {
                      "carrierResults.$[elem].status": "extracting",
                      updatedAt: new Date(),
                    },
                  },
                  { arrayFilters: [{ "elem.carrierId": carrierId }] }
                );
              }
            }
          );

          const quote = normalizeHartford(result.resultJson);
          const creditsUsed = mockMode ? 0 : 10;
          await logCredit(quoteRunId, carrierId, creditsUsed, "run-sse");

          // Transition: → completed
          await runsColl.updateOne(
            { _id: quoteRunId },
            {
              $set: {
                "carrierResults.$[elem].status": "completed",
                "carrierResults.$[elem].quote": quote,
                "carrierResults.$[elem].rawResponse": result.resultJson,
                "carrierResults.$[elem].completedAt": new Date(),
                "carrierResults.$[elem].creditsUsed": creditsUsed,
                status: "completed",
                completedAt: new Date(),
                updatedAt: new Date(),
              },
            },
            { arrayFilters: [{ "elem.carrierId": carrierId }] }
          );
        } catch (err) {
          const errorMsg = err instanceof Error ? err.message : "Unknown error";
          await runsColl.updateOne(
            { _id: quoteRunId },
            {
              $set: {
                "carrierResults.$[elem].status": "failed",
                "carrierResults.$[elem].error": errorMsg,
                "carrierResults.$[elem].completedAt": new Date(),
                status: "failed",
                updatedAt: new Date(),
              },
            },
            { arrayFilters: [{ "elem.carrierId": carrierId }] }
          );
        }
      })
    );
  });

  return NextResponse.json(
    {
      quoteRunId: quoteRunId.toString(),
      status: "pending",
      carrierCount: selectedCarriers.length,
    },
    { status: 201 }
  );
}
```

### Pattern 2: SSE Route — Node.js Runtime, MongoDB Polling, Keepalive

**What:** Long-lived GET route that polls MongoDB every 1-2 seconds and pushes SSE events. Stays open until all carriers are complete or failed.

**Critical details:**
- `export const runtime = "nodejs"` — MUST be explicit because MongoDB driver is Node.js only
- `export const maxDuration = 300` — Vercel Fluid Compute extends invocation lifetime to 5 min
- `export const dynamic = "force-dynamic"` — prevents Next.js from caching the route response
- `X-Accel-Buffering: no` header — prevents Nginx/Vercel proxy from buffering SSE chunks
- Keepalive comment (`: keepalive\n\n`) sent every 15s prevents proxy timeout on idle connections
- `req.signal` `abort` listener handles client disconnect (closes stream, stops polling)
- `params` is a `Promise` in Next.js 15/16 — must `await params`

**Example:**
```typescript
// Source: Next.js docs (verified) + research
// src/app/api/quote/[id]/stream/route.ts

import type { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { getCollection } from "@/lib/db/mongodb";
import type { QuoteRun } from "@/types";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const quoteRunId = new ObjectId(id);

  const encoder = new TextEncoder();
  let closed = false;

  request.signal.addEventListener("abort", () => {
    closed = true;
  });

  const stream = new ReadableStream({
    async start(controller) {
      const enqueue = (event: string, data: unknown) => {
        if (closed) return;
        const chunk = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
        controller.enqueue(encoder.encode(chunk));
      };

      const keepaliveInterval = setInterval(() => {
        if (closed) {
          clearInterval(keepaliveInterval);
          return;
        }
        controller.enqueue(encoder.encode(": keepalive\n\n"));
      }, 15_000);

      try {
        let lastKnownStatuses: Record<string, string> = {};

        while (!closed) {
          const quoteRuns = await getCollection<QuoteRun>("quoteRuns");
          const run = await quoteRuns.findOne({ _id: quoteRunId });

          if (!run) {
            enqueue("error", { message: "Quote run not found" });
            break;
          }

          // Emit status change events for each carrier
          for (const result of run.carrierResults) {
            const prev = lastKnownStatuses[result.carrierId];
            if (prev !== result.status) {
              lastKnownStatuses[result.carrierId] = result.status;

              if (result.status === "completed" && result.quote) {
                enqueue("quote", {
                  carrierId: result.carrierId,
                  status: "completed",
                  quote: result.quote,
                  creditsUsed: result.creditsUsed,
                });
              } else if (result.status === "failed") {
                enqueue("error", {
                  carrierId: result.carrierId,
                  status: "failed",
                  error: result.error,
                  retryCount: result.retryCount,
                });
              } else {
                enqueue("status", {
                  carrierId: result.carrierId,
                  status: result.status,
                });
              }
            }
          }

          // Check if all carriers are terminal
          const allDone = run.carrierResults.every(
            (r) => r.status === "completed" || r.status === "failed"
          );

          if (allDone || run.status === "completed" || run.status === "failed") {
            const completed = run.carrierResults.filter(
              (r) => r.status === "completed"
            ).length;
            const failed = run.carrierResults.filter(
              (r) => r.status === "failed"
            ).length;
            enqueue("complete", {
              quoteRunId: id,
              completed,
              failed,
              totalCarriers: run.carrierResults.length,
            });
            break;
          }

          // Poll interval: 1.5 seconds
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
      } finally {
        clearInterval(keepaliveInterval);
        if (!closed) controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
```

### Pattern 3: GET /api/quote/[id] Route

**What:** Simple fetch-by-ID route for the results page to load initial state on mount/refresh.

```typescript
// src/app/api/quote/[id]/route.ts

import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { getCollection } from "@/lib/db/mongodb";
import type { QuoteRun } from "@/types";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const quoteRuns = await getCollection<QuoteRun>("quoteRuns");
    const run = await quoteRuns.findOne({ _id: new ObjectId(id) });

    if (!run) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json(run);
  } catch {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }
}
```

### Pattern 4: `useQuoteStream` React Hook

**What:** Client-side hook that opens an `EventSource`, handles typed SSE events, and manages connection lifecycle.

**Critical details:**
- `useRef` for EventSource — prevents stale closures and unnecessary re-renders
- Cleanup function closes EventSource on component unmount
- EventSource auto-reconnects on network drops (browser native behavior)
- Named events (`event: status`, `event: quote`, etc.) — use `eventSource.addEventListener("quote", handler)` not `eventSource.onmessage`

```typescript
// src/hooks/useQuoteStream.ts
"use client";

import { useEffect, useRef, useState } from "react";
import type { CarrierResult, QuoteRun } from "@/types";

interface StreamEvent {
  carrierId?: string;
  status?: string;
  quote?: CarrierResult["quote"];
  error?: string;
  creditsUsed?: number;
  completed?: number;
  failed?: number;
  totalCarriers?: number;
}

interface UseQuoteStreamResult {
  carrierStatuses: Record<string, string>;
  quoteData: Record<string, CarrierResult["quote"]>;
  isComplete: boolean;
  errors: Record<string, string>;
  credits: Record<string, number>;
}

export function useQuoteStream(
  quoteRunId: string | null,
  initialRun?: QuoteRun | null
): UseQuoteStreamResult {
  const [carrierStatuses, setCarrierStatuses] = useState<Record<string, string>>(
    () => {
      if (!initialRun) return {};
      return Object.fromEntries(
        initialRun.carrierResults.map((r) => [r.carrierId, r.status])
      );
    }
  );
  const [quoteData, setQuoteData] = useState<Record<string, CarrierResult["quote"]>>(
    () => {
      if (!initialRun) return {};
      return Object.fromEntries(
        initialRun.carrierResults
          .filter((r) => r.quote)
          .map((r) => [r.carrierId, r.quote])
      );
    }
  );
  const [isComplete, setIsComplete] = useState(
    () => initialRun?.status === "completed" || initialRun?.status === "failed"
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [credits, setCredits] = useState<Record<string, number>>({});

  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    // If already complete from initial load, no SSE needed
    if (!quoteRunId || isComplete) return;

    const es = new EventSource(`/api/quote/${quoteRunId}/stream`);
    esRef.current = es;

    es.addEventListener("status", (e) => {
      const data = JSON.parse((e as MessageEvent).data) as StreamEvent;
      if (data.carrierId) {
        setCarrierStatuses((prev) => ({
          ...prev,
          [data.carrierId!]: data.status ?? "unknown",
        }));
      }
    });

    es.addEventListener("quote", (e) => {
      const data = JSON.parse((e as MessageEvent).data) as StreamEvent;
      if (data.carrierId && data.quote) {
        setCarrierStatuses((prev) => ({ ...prev, [data.carrierId!]: "completed" }));
        setQuoteData((prev) => ({ ...prev, [data.carrierId!]: data.quote }));
        if (data.creditsUsed !== undefined) {
          setCredits((prev) => ({ ...prev, [data.carrierId!]: data.creditsUsed! }));
        }
      }
    });

    es.addEventListener("error", (e) => {
      if ((e as MessageEvent).data) {
        const data = JSON.parse((e as MessageEvent).data) as StreamEvent;
        if (data.carrierId) {
          setCarrierStatuses((prev) => ({ ...prev, [data.carrierId!]: "failed" }));
          setErrors((prev) => ({ ...prev, [data.carrierId!]: data.error ?? "Unknown error" }));
        }
      }
    });

    es.addEventListener("complete", () => {
      setIsComplete(true);
      es.close();
    });

    return () => {
      es.close();
      esRef.current = null;
    };
  }, [quoteRunId, isComplete]);

  return { carrierStatuses, quoteData, isComplete, errors, credits };
}
```

### Pattern 5: Results Page — Server + Client Split

**What:** `/quote/[id]/page.tsx` is a server component that fetches the initial `QuoteRun` from MongoDB, then passes it to a `"use client"` child component that subscribes to the SSE stream.

**Critical details:**
- Server component fetches initial state (avoids loading spinner on refresh of completed quotes)
- `params` is async in Next.js 15/16 — `const { id } = await params`
- Client component receives `initialRun` as a prop and initializes hook state from it

```typescript
// src/app/quote/[id]/page.tsx (Server Component)

import { ObjectId } from "mongodb";
import { notFound } from "next/navigation";
import { getCollection } from "@/lib/db/mongodb";
import type { QuoteRun } from "@/types";
import { QuoteResultsView } from "@/components/dashboard/QuoteResultsView";

export default async function QuoteResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let run: QuoteRun | null = null;
  try {
    const quoteRuns = await getCollection<QuoteRun>("quoteRuns");
    run = await quoteRuns.findOne({ _id: new ObjectId(id) });
  } catch {
    // Invalid ObjectId format
  }

  if (!run) notFound();

  return <QuoteResultsView initialRun={run} quoteRunId={id} />;
}
```

### Pattern 6: WizardShell Form Submission Update

**What:** Update `onSubmit` in `WizardShell.tsx` to POST to `/api/quote` and redirect.

```typescript
// In WizardShell.tsx — replace the console.log onSubmit placeholder
import { useRouter } from "next/navigation";

// Inside WizardShell component:
const router = useRouter();
const [isSubmitting, setIsSubmitting] = useState(false);

const onSubmit = async (data: BusinessProfileFormData) => {
  setIsSubmitting(true);
  try {
    const response = await fetch("/api/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        business: {
          name: data.name,
          industry: data.industry,
          entityType: data.entityType,
          zip: data.zip,
          state: data.state,
          annualRevenue: data.annualRevenue,
          employeeCount: data.employeeCount,
          yearsInBusiness: data.yearsInBusiness,
          hasClaimsHistory: data.hasClaimsHistory,
          coverageTypes: data.coverageTypes,
        },
        carriers: data.selectedCarriers,
      }),
    });

    const { quoteRunId } = await response.json();
    router.push(`/quote/${quoteRunId}`);
  } catch {
    setIsSubmitting(false);
    // Show error toast or inline error
  }
};
// Button: disabled={isSubmitting} with spinner when isSubmitting
```

### Anti-Patterns to Avoid

- **Not awaiting `params`:** `params` is a Promise in Next.js 15/16. `const { id } = params` (without await) silently returns a Promise object as the ID string. Always `const { id } = await params`.
- **Using Edge Runtime for SSE route:** MongoDB driver uses Node.js `net` module — incompatible with Edge Runtime. Results in a build-time error or silent runtime failure.
- **Plain `Promise.all` without `after()`:** A bare `Promise.all(...)` without `after()` is killed by Vercel's serverless invocation timeout when the response is sent. The agent never completes.
- **Missing `export const dynamic = "force-dynamic"` on SSE route:** Next.js caches GET route responses by default. Without `force-dynamic`, the SSE response is served from cache (empty or stale) rather than establishing a new streaming connection.
- **Using `eventSource.onmessage` for named events:** Named SSE events (`event: status`, `event: quote`) are NOT delivered to `onmessage`. Must use `eventSource.addEventListener("quote", handler)`.
- **Missing `X-Accel-Buffering: no`:** Vercel and Nginx proxy layers buffer responses until a flush boundary. SSE events never reach the browser in real-time. This header disables that buffering.
- **Using dot-notation index for array updates:** `"carrierResults.0.status"` is brittle — the array index changes if elements are reordered. Use `arrayFilters` with a field matcher: `"carrierResults.$[elem].status"` with `{ arrayFilters: [{ "elem.carrierId": carrierId }] }`.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Background task after response | Custom `Promise` without await | `after()` from `next/server` | `after()` integrates with Vercel Fluid Compute; bare fire-and-forget is killed at function shutdown |
| SSE client reconnect | Custom retry loop | Native `EventSource` | Browser-native; auto-reconnects with standard `Last-Event-ID` header; handles network drops |
| ObjectId validation | Custom regex | `new ObjectId(id)` in try/catch | `ObjectId` constructor throws on invalid format; catch it and return 400 |
| Form POST with loading state | Custom state machine | `useState(isSubmitting)` + `fetch` + `useRouter().push()` | Simple 3-step pattern; no library needed for a single fetch call |
| Elapsed time counter | Complex timer | `useState(startedAt)` + `setInterval` in useEffect | Simple: `Math.floor((Date.now() - startedAt) / 1000)` updated every second |

**Key insight:** SSE + MongoDB polling is a 50-line pattern. No SSE library or real-time database needed for this use case. The complexity is in the plumbing, not in any individual piece.

---

## Common Pitfalls

### Pitfall 1: `after()` Timeout on Large Carrier Pools

**What goes wrong:** `after()` inherits the route's `maxDuration`. If `maxDuration` is not set on the POST route, Vercel defaults to 10s (Hobby plan) — the Hartford agent takes 60-300s and is killed.

**Why it happens:** The `maxDuration` on the POST route controls both the initial response AND the `after()` background work on Vercel.

**How to avoid:** Add `export const maxDuration = 300` to `src/app/api/quote/route.ts` (the POST route), not just the SSE route.

**Warning signs:** Agents appear to start (status transitions to "running") then never complete; logs show function timeout.

### Pitfall 2: SSE Stream Never Starts (Response Buffered)

**What goes wrong:** The browser opens the EventSource connection but never receives events. The "Connected" message is buffered and not flushed.

**Why it happens:** Vercel's proxy layer and Nginx buffer responses until they see enough data or a flush signal. SSE streams must disable this.

**How to avoid:**
1. `X-Accel-Buffering: no` response header
2. `Cache-Control: no-cache, no-transform` (the `no-transform` prevents gzip, which also buffers)
3. `export const dynamic = "force-dynamic"` on the route

**Warning signs:** EventSource `onopen` fires but no `onmessage` events arrive; developer tools show connection established but 0 bytes received until stream closes.

### Pitfall 3: ObjectId Type Mismatch in MongoDB Queries

**What goes wrong:** `quoteRuns.findOne({ _id: id })` where `id` is a string returns `null` even when the document exists.

**Why it happens:** MongoDB stores `_id` as `ObjectId` type. Querying with a plain string does an exact type match — string `≠` ObjectId.

**How to avoid:** Always wrap: `new ObjectId(id)` when querying by `_id`. The `getCollection<QuoteRun>()` helper is already typed; use `{ _id: new ObjectId(id) }`.

**Warning signs:** `findOne` always returns null for valid-looking IDs; no MongoDB errors thrown.

### Pitfall 4: `after()` Not Working in Development

**What goes wrong:** Background work (status updates to MongoDB) does not happen in local `npm run dev`.

**Why it happens:** `after()` requires a compatible server context. In Next.js 16 dev mode with the built-in Node.js server, `after()` is supported. However, if using an older Next.js version or a custom server wrapper, `after()` may silently no-op.

**How to avoid:** Test with `npm run dev` (not a custom server). Verify Next.js version is 15.1+ (project uses 16.1.6 — confirmed compatible).

**Warning signs:** MongoDB documents never update after POST; no errors thrown; works fine on Vercel but not locally.

### Pitfall 5: SSE Named Events vs. `onmessage`

**What goes wrong:** `eventSource.onmessage = (e) => {...}` never fires for `status`, `quote`, `error`, `complete` events.

**Why it happens:** `onmessage` only handles SSE events WITHOUT an `event:` field. Named events (with `event: status\n`) must be handled with `addEventListener`.

**How to avoid:** Use `eventSource.addEventListener("status", handler)` for every named event type. Keep `onmessage` only if you emit unnamed events.

**Warning signs:** EventSource connects, keepalive pings arrive, but no status updates appear in UI.

### Pitfall 6: MongoDB `arrayFilters` Syntax

**What goes wrong:** Update query throws "No array filter found for identifier 'elem'" or silently updates no documents.

**Why it happens:** `arrayFilters` must match the placeholder identifier exactly, including the dot-notation prefix.

**How to avoid:**
```typescript
// CORRECT
await collection.updateOne(
  { _id: quoteRunId },
  { $set: { "carrierResults.$[elem].status": "running" } },
  { arrayFilters: [{ "elem.carrierId": carrierId }] }
);
// WRONG — missing arrayFilters option
await collection.updateOne(
  { _id: quoteRunId },
  { $set: { "carrierResults.$[elem].status": "running" } }
);
```

**Warning signs:** `updateOne` reports `matchedCount: 1, modifiedCount: 0`; carrier status never changes in DB.

---

## Code Examples

Verified patterns from official sources and existing codebase:

### Route Segment Config for SSE Route (verified: Next.js 16.1.6 docs)
```typescript
// src/app/api/quote/[id]/stream/route.ts
export const runtime = "nodejs";       // REQUIRED: MongoDB is Node.js only
export const maxDuration = 300;        // REQUIRED: 5 min for agent execution
export const dynamic = "force-dynamic"; // REQUIRED: prevents caching
```

### Route Segment Config for POST /api/quote (verified: Next.js 16.1.6 docs)
```typescript
// src/app/api/quote/route.ts
export const maxDuration = 300; // after() background work inherits this limit
```

### Async Params Pattern (verified: Next.js 16.1.6 route.js docs)
```typescript
// Next.js 15+ — params is a Promise, must be awaited
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params; // Required — not optional
}
```

### MongoDB arrayFilters for Embedded Array Update (verified: MongoDB Node.js driver docs)
```typescript
await collection.updateOne(
  { _id: quoteRunId },
  {
    $set: {
      "carrierResults.$[elem].status": "completed",
      "carrierResults.$[elem].completedAt": new Date(),
    },
  },
  { arrayFilters: [{ "elem.carrierId": carrierId }] }
);
```

### SSE Named Event Listener (browser Web API)
```typescript
// Server emits: event: quote\ndata: {...}\n\n
// Client must use addEventListener, NOT onmessage:
eventSource.addEventListener("quote", (e: Event) => {
  const data = JSON.parse((e as MessageEvent).data);
});
```

### `after()` in Route Handler (verified: Next.js 16.1.6 docs)
```typescript
import { after } from "next/server";

export async function POST(request: Request) {
  // ... create records ...

  after(async () => {
    // Runs AFTER response is sent to client
    await Promise.all(carriers.map(runCarrierAgent));
  });

  return NextResponse.json({ quoteRunId }, { status: 201 });
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `waitUntil` from `@vercel/functions` | `after()` from `next/server` | Next.js 15.1.0 (stable) | `after()` is framework-integrated, works locally and on any Node.js platform; `@vercel/functions` still works but is Vercel-specific |
| `export const runtime = "edge"` for SSE (SPEC.md says this) | `export const runtime = "nodejs"` + `maxDuration=300` | MEMORY.md research decision | Edge Runtime is incompatible with MongoDB driver; Node.js + Fluid Compute is the correct pattern |
| `context.params.id` (synchronous) | `const { id } = await params` (async) | Next.js 15.0 RC | Codemods available; TypeScript types enforce it — non-awaited params is a type error |
| `Promise.all(...)` fire-and-forget (SPEC.md shows this) | `after(async () => { await Promise.all(...) })` | Research phase | Bare fire-and-forget is killed by serverless invocation shutdown |

**Deprecated/outdated in SPEC.md (written with Next.js 14 assumptions):**
- `runtime = "edge"` for SSE route: WRONG — use Node.js runtime
- `Authorization: Bearer` TinyFish header: WRONG — use `X-API-Key` (already corrected in client.ts)
- Synchronous `params.id`: WRONG in Next.js 15/16 — must await

---

## Open Questions

1. **Hartford carrier URL in POST route**
   - What we know: `buildGoal("hartford", business)` provides the navigation instructions; the URL is embedded in the goal template itself (`https://www.thehartford.com/business-insurance`)
   - What's unclear: Does the `TinyFishClient.runSSE()` call need the URL separately, or is it embedded in the goal?
   - Recommendation: Looking at the existing `TinyFishRequest` interface, `url` is a required field on `TinyFishRequest`. The goal template mentions the URL inside the goal text AND the `url` field should be set. Use `"https://www.thehartford.com/business-insurance"` as the `url` field. Phase 6 can pull this from the carrier registry.

2. **TinyFish intermediate status events for `extracting` transition**
   - What we know: `TinyFishEvent` has `type` and `status` fields; mock mode emits a single `COMPLETE` event
   - What's unclear: Does the live TinyFish API emit intermediate status events that map to "extracting"?
   - Recommendation: In Phase 4 mock mode, manually emit an "extracting" status update after a delay (simulating the real flow). In live mode, check TinyFish event `type` — if it's `"STEP_COMPLETE"` or similar, transition to "extracting". The `CarrierResultStatus` type has "extracting" so the status is supported. Can be a simple timer-based simulation in mock mode.

3. **Retry button implementation scope**
   - What we know: CONTEXT.md says "Failed" state shows a "Retry" button, no automatic retry
   - What's unclear: Does clicking Retry re-call `POST /api/quote` for just Hartford, or is there a dedicated retry endpoint?
   - Recommendation: For Phase 4, Retry button can call `POST /api/quote` with the same business data and just Hartford selected, then navigate to the new quoteRunId. A dedicated retry endpoint (`POST /api/quote/[id]/retry`) is cleaner but is Phase 6+ scope. Use the simple approach.

---

## Sources

### Primary (HIGH confidence)
- Next.js 16.1.6 official docs (`nextjs.org/docs/app/api-reference/functions/after`) — `after()` API, stable since v15.1.0
- Next.js 16.1.6 official docs (`nextjs.org/docs/app/api-reference/file-conventions/route`) — async params, route handler signatures
- Next.js 16.1.6 official docs (`nextjs.org/docs/app/api-reference/file-conventions/route-segment-config`) — `runtime`, `maxDuration`, `dynamic` options
- MongoDB Node.js driver docs (`mongodb.com/docs/drivers/node/current/fundamentals/crud/write-operations/embedded-arrays/`) — `arrayFilters` pattern
- Existing codebase (`src/lib/tinyfish/client.ts`, `src/lib/db/mongodb.ts`, `src/lib/credits.ts`, `src/types/index.ts`) — verified existing interfaces and helpers

### Secondary (MEDIUM confidence)
- Pedro Alonso blog (2025): SSE implementation pattern in Next.js App Router — verified `X-Accel-Buffering: no` + `force-dynamic` requirement against official Next.js routing docs
- Vercel changelog (`vercel.com/changelog/waituntil-is-now-available-for-vercel-functions`) — `waitUntil` availability; supports `after()` architecture decision

### Tertiary (LOW confidence)
- None for critical claims. All architecture decisions are verified against official sources.

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries already in package.json; `after()` verified in Next.js 16.1.6 official docs
- Architecture: HIGH — route handler patterns verified against official Next.js docs; MongoDB arrayFilters verified against official driver docs
- Pitfalls: HIGH — Edge Runtime incompatibility confirmed in MEMORY.md research decisions; async params confirmed in Next.js 15 migration notes; SSE headers confirmed in Pedro Alonso blog + search results

**Research date:** 2026-02-24
**Valid until:** 2026-03-24 (Next.js 16 is stable; patterns are stable)
