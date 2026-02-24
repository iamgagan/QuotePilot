# Architecture Research

**Domain:** Agentic orchestration system with real-time streaming dashboard
**Researched:** 2026-02-23
**Confidence:** HIGH — primary sources are Microsoft Azure Architecture Center (official, updated 2026-02-12), Vercel official documentation, and the project's own SPEC.md

---

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         BROWSER (Client Layer)                      │
│                                                                     │
│  ┌──────────────┐  ┌──────────────────────────────────────────────┐ │
│  │  Intake Form │  │              Live Dashboard                   │ │
│  │  /quote/new  │  │  AgentStatusGrid  QuoteCards  ComparisonMatrix│ │
│  │  (4-step     │  │  StreamingTimeline                            │ │
│  │   wizard)    │  │                                               │ │
│  └──────┬───────┘  └──────────────────────────────────┬───────────┘ │
│         │ POST /api/quote                              │ SSE + GET   │
└─────────┼────────────────────────────────────────────┼─────────────┘
          │                                             │
          ▼                                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     NEXT.JS API LAYER (Server)                      │
│                                                                     │
│  ┌──────────────────┐  ┌──────────────┐  ┌────────────────────┐    │
│  │ POST /api/quote  │  │ GET          │  │ GET /api/quote/    │    │
│  │ - Validate input │  │ /api/quote/  │  │   [id]/stream      │    │
│  │ - Save QuoteRun  │  │   [id]       │  │ Node.js runtime    │    │
│  │ - Fire agents    │  │ - Fetch run  │  │ (streaming capable)│    │
│  │ - Return ID      │  │   state      │  │ Poll → SSE push    │    │
│  └──────┬───────────┘  └──────────────┘  └────────────────────┘    │
│         │                                                            │
│         ▼                                                            │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │              Parallel Execution Engine                        │   │
│  │  Promise.all([carrier1, carrier2, ..., carrier8])            │   │
│  │  Fire-and-forget: does not block HTTP response               │   │
│  └──────┬───────────────────────────────────────────────────────┘   │
│         │                                                            │
│         ▼                                                            │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │   Comparison Pipeline (per carrier, on result receipt)       │   │
│  │   normalizer.ts → ranker.ts → write NormalizedQuote          │   │
│  └──────────────────────────────────────────────────────────────┘   │
└──────────────────────────┬──────────────────────────────────────────┘
                           │
         ┌─────────────────┼──────────────────┐
         ▼                 ▼                  ▼
┌─────────────────┐ ┌────────────────┐ ┌──────────────────────┐
│  TinyFish API   │ │  MongoDB Atlas │ │  Carrier Sites (8x)  │
│                 │ │                │ │                      │
│ /v1/automation  │ │ quoteRuns      │ │  Hartford            │
│   /run          │ │ (embedded      │ │  Hiscox              │
│   /run-sse      │ │  CarrierResults│ │  biBerk              │
│                 │ │  array)        │ │  Next Insurance      │
│  Web Agents →   │ │ businessProfs  │ │  Thimble             │
│  8 parallel     │ │ creditLog      │ │  Progressive         │
│  browser        │ │                │ │  Simply Business     │
│  sessions       │ │                │ │  CoverWallet         │
└─────────────────┘ └────────────────┘ └──────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| Intake Form | Collect business data via 4-step wizard; validate client-side; POST to API | React components, shadcn/ui form primitives, Zod validation |
| POST /api/quote | Orchestrate the full quote run: validate, persist, dispatch agents, return run ID immediately | Next.js App Router Route Handler, Node.js runtime |
| Parallel Execution Engine | Fan out all carrier agents simultaneously; capture results asynchronously; not blocking the HTTP response | `Promise.all()` with fire-and-forget (unresolved promise chain continues after response is sent) |
| TinyFish Client | Wrap TinyFish API calls; handle two modes: batch `run` and streaming `run-sse`; parse SSE from TinyFish | `src/lib/tinyfish/client.ts` |
| Goal Registry | Map carrier IDs to natural-language goal template builder functions | `src/lib/tinyfish/goals/index.ts` — one file per carrier |
| Comparison Pipeline | Normalize raw carrier JSON to unified schema; score and rank normalized quotes | `normalizer.ts` + `ranker.ts` in `src/lib/comparison/` |
| GET /api/quote/[id]/stream | Long-lived SSE endpoint; poll MongoDB at 1-second intervals; push status/quote/error/complete events | Next.js Route Handler with streaming response (see runtime note below) |
| useQuoteStream hook | Client-side SSE subscription; parse events; update React state driving all dashboard components | `EventSource` API wrapped in a custom hook |
| AgentStatusGrid | Display live per-carrier status (queued/running/extracting/completed/failed); update as SSE events arrive | React component subscribed to hook state |
| QuoteCard | Slide in as each carrier completes; show premium, limits, deductible, rank badge | React component, animated with CSS transitions |
| ComparisonMatrix | Sortable table that builds progressively; highlights best value row | React component, sortable by any column |
| StreamingTimeline | Append-only event log; auto-scroll; provides the demo "wow factor" | React component consuming raw SSE event text |
| MongoDB (QuoteRun) | Persistent store of quote run state; embedded CarrierResults array is the coordination surface between the execution engine and the SSE poller | MongoDB Atlas M0, accessed via `mongodb` driver |
| Credit Tracker | Log TinyFish credit usage per carrier per run; surface remaining budget | `src/lib/credits.ts`, `creditLog` collection |

---

## Recommended Project Structure

```
src/
├── app/
│   ├── page.tsx                    # Landing page
│   ├── layout.tsx                  # Root layout
│   ├── quote/
│   │   ├── new/page.tsx            # 4-step intake wizard
│   │   └── [id]/page.tsx           # Live dashboard
│   └── api/
│       ├── quote/
│       │   ├── route.ts            # POST: create run, dispatch agents
│       │   └── [id]/
│       │       ├── route.ts        # GET: fetch run state
│       │       └── stream/route.ts # GET: SSE stream
│       └── carriers/route.ts       # GET: carrier list
├── lib/
│   ├── tinyfish/
│   │   ├── client.ts               # API wrapper (run + run-sse modes)
│   │   ├── stream-parser.ts        # Parse SSE chunks from TinyFish
│   │   └── goals/                  # One file per carrier + index registry
│   ├── carriers/
│   │   ├── registry.ts             # Carrier metadata, URLs, priority
│   │   └── field-map.ts            # Carrier-specific field name mappings
│   ├── db/
│   │   ├── mongodb.ts              # Connection singleton (module-level caching)
│   │   └── models/                 # TypeScript model helpers per collection
│   ├── comparison/
│   │   ├── normalizer.ts           # Raw JSON → NormalizedQuote
│   │   └── ranker.ts               # NormalizedQuote[] → scored + ranked
│   └── credits.ts                  # Credit tracking and budget management
├── components/
│   ├── quote-form/                 # Wizard step components, carrier picker
│   ├── dashboard/                  # AgentStatusGrid, QuoteCard, etc.
│   └── ui/                         # shadcn/ui primitives (not a dependency)
├── types/                          # Shared TypeScript interfaces
└── hooks/
    └── useQuoteStream.ts           # EventSource subscription hook
```

### Structure Rationale

- **`lib/tinyfish/goals/`:** One file per carrier isolates each goal template. Changes to Hartford's form flow do not touch Hiscox's file. This is also where the product's IP moat lives.
- **`lib/comparison/`:** Normalizer and ranker are separate modules because normalization is per-carrier logic (field mapping) while ranking is cross-carrier logic (relative scoring). They can evolve independently.
- **`lib/db/`:** MongoDB connection singleton is module-level cached to avoid exhausting Atlas M0's connection limit in serverless environments where the module may be re-imported across warm invocations.
- **`components/dashboard/` vs `components/quote-form/`:** Dashboard components are only mounted after a run starts; separating them keeps the form bundle lean.

---

## Architectural Patterns

### Pattern 1: Concurrent Fan-Out / Fan-In (Scatter-Gather)

**What:** One orchestrator dispatches N independent agents simultaneously. Each agent works in isolation on the same input (business profile). Results are aggregated into a shared data store as they arrive. The fan-in is implicit — MongoDB is the aggregation point.

**When to use:** When agents are embarrassingly parallel (no inter-agent dependencies), when reducing total latency is critical, and when partial results are valid and valuable. All 8 carriers are independent — Hartford's quote does not affect Hiscox's navigation.

**Trade-offs:**
- Reduces total time from N * T to approximately T (one carrier's time) — the primary performance advantage
- Requires a conflict-safe result store (MongoDB's per-carrier embedded document updates satisfy this)
- Error in one agent does not affect others (graceful partial completion)
- Resource-intensive: 8 simultaneous browser sessions consume TinyFish credits in parallel

**Example:**
```typescript
// Fire all agents simultaneously; return the quote run ID immediately
// The Promise.all chain continues after the HTTP response is sent
Promise.all(
  selectedCarriers.map(async (carrierId) => {
    try {
      const goal = buildGoal(carrierId, business);
      await updateCarrierStatus(quoteRunId, carrierId, "running");
      const result = await tinyfish.run(goal, getCarrierUrl(carrierId));
      const normalized = normalizeQuote(carrierId, result);
      await saveCarrierResult(quoteRunId, carrierId, normalized);
    } catch (error) {
      await saveCarrierError(quoteRunId, carrierId, error);
    }
  })
).then(() => markRunComplete(quoteRunId));

// Do NOT await the Promise.all above — return 201 immediately
return NextResponse.json({ quoteRunId }, { status: 201 });
```

---

### Pattern 2: MongoDB as Coordination Surface (Shared State via Durable Store)

**What:** Rather than in-memory coordination (which is impossible across serverless function instances), all agent progress is written to MongoDB. The SSE poller reads from MongoDB. This makes the coordination surface durable and queryable.

**When to use:** Whenever agents run asynchronously across potentially different serverless instances and cannot share in-process memory. This is required on Vercel's serverless architecture.

**Trade-offs:**
- Durable: a client reconnecting to the SSE stream gets current state, not a missed buffer
- Adds latency equal to MongoDB round-trip + poll interval (1 second default, acceptable)
- Poll-based rather than push-based — 1-second resolution is the minimum granularity of status updates
- No message broker required (simplifies architecture for demo scale)

**Example:**
```typescript
// SSE route: poll MongoDB, push delta events to client
while (!isComplete) {
  const run = await db.collection("quoteRuns").findOne({ _id: runId });
  // Push status events for each carrier that changed since last poll
  for (const result of run.carrierResults) {
    if (result.status !== lastKnownStatus[result.carrierId]) {
      controller.enqueue(encoder.encode(formatSSEEvent("status", result)));
      lastKnownStatus[result.carrierId] = result.status;
    }
  }
  if (run.status === "completed" || run.status === "failed") {
    controller.enqueue(encoder.encode(formatSSEEvent("complete", run)));
    isComplete = true;
  }
  if (!isComplete) await sleep(1000);
}
```

---

### Pattern 3: Canonical Schema Normalization (Adapter Pattern)

**What:** Each carrier returns quote data in a different JSON structure. A per-carrier adapter maps raw fields to a unified `NormalizedQuote` schema. Downstream components (ranker, dashboard, comparison matrix) only ever see `NormalizedQuote` — they have zero knowledge of carrier-specific field names.

**When to use:** Whenever N heterogeneous external APIs must feed a single downstream pipeline. Insurance carriers are a textbook case — each has different field names, units, and nesting.

**Trade-offs:**
- Isolates carrier-specific quirks to one file per carrier in `lib/carriers/field-map.ts`
- When a carrier changes its response format, only that carrier's field map needs updating
- Normalization cannot recover data that was never extracted — partial extraction must be handled explicitly

**Example:**
```typescript
// Each carrier has a field map entry; normalizer is carrier-agnostic
const fieldMaps: Record<string, FieldMap> = {
  hartford: { monthlyPremium: "monthlyPayment", aggregateLimit: "totalLimit" },
  hiscox:   { monthlyPremium: "premium_monthly", aggregateLimit: "aggregate" },
  // ...
};

export function normalizeQuote(carrierId: string, raw: Record<string, any>): NormalizedQuote {
  const map = fieldMaps[carrierId];
  return {
    monthlyPremium: extractNumber(raw, map.monthlyPremium),
    aggregateLimit: extractNumber(raw, map.aggregateLimit),
    // ...
  };
}
```

---

### Pattern 4: SSE via Streaming HTTP Response

**What:** Server-Sent Events are implemented as a long-lived HTTP connection returning `Content-Type: text/event-stream`. The server holds the connection open, writing formatted event strings as they become available. The client uses the `EventSource` browser API to subscribe.

**When to use:** Whenever the server needs to push updates to the client without the client polling, and data flows only one direction (server to client). One-way streaming is sufficient for QuotePilot — the client only needs to receive updates, not send them mid-stream.

**Trade-offs:**
- Simpler than WebSockets: no upgrade handshake, no socket server, no bidirectional message routing
- Works over standard HTTP/1.1 and HTTP/2
- `EventSource` automatically reconnects on connection drop — resilient by default
- Must use Node.js runtime (or Edge runtime) with streaming response support; standard serverless with a 10-second timeout will terminate the connection before agents finish

**Example:**
```typescript
// route.ts for /api/quote/[id]/stream
export async function GET(request: Request, { params }: { params: { id: string } }) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      // polling loop writes events to controller
      // controller.close() when run is complete
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
    },
  });
}
```

---

## Data Flow

### Primary Request Flow (Quote Submission)

```
User submits form (POST /api/quote)
    ↓
Validate BusinessProfile fields (server-side)
    ↓
Save BusinessProfile → MongoDB (businessProfiles)
    ↓
Create QuoteRun (status: "pending") → MongoDB (quoteRuns)
    ↓
Return { quoteRunId } to client immediately (HTTP 201)
    ↓ (concurrent, fire-and-forget)
Promise.all dispatches N TinyFish agents simultaneously
    ↓ (per agent, in parallel)
TinyFish navigates carrier site → fills form → extracts quote
    ↓ (on completion or failure, per carrier)
normalizer.ts maps raw JSON → NormalizedQuote
    ↓
ranker.ts scores NormalizedQuote (requires all completed quotes)
    ↓
saveCarrierResult() writes to carrierResults[] in QuoteRun document
    ↓ (after all agents finish)
markRunComplete() sets QuoteRun.status = "completed" | "partial"
```

### SSE Stream Flow (Real-Time Updates)

```
Client navigates to /quote/[id]
    ↓
useQuoteStream hook opens EventSource to /api/quote/[id]/stream
    ↓ (server-side, long-lived connection)
SSE route polls MongoDB every 1 second
    ↓ (on each poll)
Compare current carrierResults against last-known state
    ↓ (for each changed carrier)
Write SSE event to ReadableStream controller:
  - event: status  (queued → running → extracting)
  - event: quote   (status: completed, includes NormalizedQuote)
  - event: error   (status: failed, includes error message)
  - event: complete (all agents done)
    ↓ (client-side)
EventSource receives event → hook parses → React state updates
    ↓
Dashboard components re-render:
  AgentStatusGrid updates carrier card visual state
  QuoteCard slides in when event: quote received
  ComparisonMatrix adds/updates row
  StreamingTimeline appends event log entry
```

### State Management

```
MongoDB QuoteRun document (source of truth)
    ↓ (polled every 1s by SSE route)
SSE event stream (server → client transport)
    ↓ (consumed by)
useQuoteStream hook state (React in-memory)
    ↓ (drives)
Dashboard component renders (AgentStatusGrid, QuoteCard, ComparisonMatrix, StreamingTimeline)
```

### Key Data Flows

1. **Business data → goal template:** `BusinessProfile` fields are interpolated into natural-language goal strings. Each carrier has its own builder function. Goal string is the only input to TinyFish.
2. **Raw extraction → normalized quote:** TinyFish returns carrier-specific JSON. Normalizer maps it to `NormalizedQuote`. Ranker scores across all completed normalized quotes.
3. **MongoDB write → SSE push:** Agent completion writes to MongoDB. SSE poll reads MongoDB delta. Client receives SSE event. This is a poll-based pub/sub via a shared store.
4. **Credit consumption → budget tracking:** Every TinyFish call writes to `creditLog`. Credit budget is surfaced on the dashboard to prevent cost overruns during development.

---

## Build Order (Suggested Dependency Sequence)

This directly maps to the milestone structure in SPEC.md and respects component dependencies.

```
Phase 1: Foundation (no dependencies)
├── MongoDB connection singleton (lib/db/mongodb.ts)
├── TypeScript interfaces (types/)
├── TinyFish client wrapper (lib/tinyfish/client.ts)
└── First carrier goal template (lib/tinyfish/goals/hartford.ts)

Phase 2: Single Carrier End-to-End (depends on Phase 1)
├── POST /api/quote (depends on: db, tinyfish client, goals)
├── GET /api/quote/[id] (depends on: db)
├── Business intake form /quote/new (depends on: POST /api/quote)
└── Basic result display /quote/[id] (depends on: GET /api/quote/[id])

Phase 3: Streaming + Parallel Execution (depends on Phase 2)
├── Promise.all dispatch in POST /api/quote (extends Phase 2's route)
├── SSE stream route /api/quote/[id]/stream (depends on: db)
├── useQuoteStream hook (depends on: SSE route)
├── AgentStatusGrid (depends on: hook)
└── StreamingTimeline (depends on: hook)

Phase 4: Comparison Engine (depends on Phase 3)
├── Carrier field maps (lib/carriers/field-map.ts)
├── Normalizer (lib/comparison/normalizer.ts) (depends on: field maps)
├── Ranker (lib/comparison/ranker.ts) (depends on: normalizer)
├── QuoteCard (depends on: NormalizedQuote type)
└── ComparisonMatrix (depends on: ranker output)

Phase 5: Remaining Carriers (depends on Phase 4)
├── Goal templates for carriers 2-8 (lib/tinyfish/goals/*.ts)
└── Carrier-specific field maps for each new carrier

Phase 6: Polish (depends on all prior phases)
├── Error states per component
├── Retry logic in execution engine
├── Credit tracker UI
└── Loading animations / skeleton states
```

**Build order rationale:**
- MongoDB singleton must exist before any API route can persist data
- TypeScript interfaces define the contract between all layers — define early
- Goal templates must be testable in TinyFish Playground (free) before consuming API credits
- SSE route cannot be built meaningfully until the execution engine writes real data to MongoDB — otherwise the stream has nothing to poll
- Normalizer and ranker require actual carrier response samples to build accurate field maps — cannot be completed until at least one real agent run succeeds
- Remaining carrier goal templates can be built in parallel once the pipeline is proven with Hartford

---

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| TinyFish API | REST POST with goal string + startUrl; response is raw JSON or SSE stream | Two modes: `run` (blocking, returns final result) and `run-sse` (streaming, progress events). For parallel execution, use `run` mode and handle SSE at the application layer via MongoDB polling. |
| MongoDB Atlas | `mongodb` Node.js driver; connection singleton cached at module level | Module-level caching is required to reuse connections across warm serverless invocations. Atlas M0 has a 500 connection limit — the singleton prevents exhaustion. |
| Vercel | Next.js App Router deployed to Vercel; streaming response for SSE route | See runtime note below. Vercel now recommends Node.js runtime over Edge for streaming. Both support streaming; Node.js has broader API compatibility (filesystem, Node modules). |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| POST /api/quote ↔ Parallel Engine | In-process function call; Promise chain | The execution engine is not a separate service — it's code within the route handler that detaches from the HTTP response lifecycle |
| Execution Engine ↔ SSE Route | MongoDB (shared document) | The only coordination between agent execution and the stream poller is the QuoteRun document in MongoDB — no in-memory state is shared |
| SSE Route ↔ Dashboard | HTTP SSE (text/event-stream) | EventSource auto-reconnects; server-side route must handle reconnect by replaying current state from MongoDB |
| Normalizer ↔ Ranker | Direct TypeScript function call; `NormalizedQuote[]` array | Normalizer produces per-carrier normalized quote; ranker scores across the full array. Ranker must wait until all completed quotes are available for accurate relative scoring. |
| Goal Registry ↔ TinyFish Client | String (natural-language goal) | The goal registry has no knowledge of TinyFish internals. The client has no knowledge of goal contents. Clean separation. |

---

## Anti-Patterns

### Anti-Pattern 1: Awaiting the Agent Promise.all Before Responding

**What people do:** `const results = await Promise.all(agentCalls); return NextResponse.json(results);`

**Why it's wrong:** TinyFish agents take 30-90 seconds each. The HTTP connection times out long before all agents complete. On Vercel Hobby, even the Node.js runtime has a 10-second response initiation limit. The client never gets a response.

**Do this instead:** Fire the `Promise.all` without `await`, return the `quoteRunId` immediately, and let the SSE stream carry results to the client as they arrive.

---

### Anti-Pattern 2: Storing Agent Progress in Server Memory

**What people do:** `const progressMap = new Map<string, AgentStatus>();` as a module-level variable, updated by agents, read by SSE route.

**Why it's wrong:** Vercel serverless functions are stateless and potentially run in multiple instances. The SSE route instance may be different from the instance running the agent. The in-memory map is not shared across instances — the SSE route sees an empty map.

**Do this instead:** Use MongoDB as the coordination surface. Every agent progress update is a database write. The SSE route reads from MongoDB.

---

### Anti-Pattern 3: One Normalizer Function for All Carriers

**What people do:** A giant `switch/case` or `if/else` block inside a single normalize function, mapping all 8 carriers' field names.

**Why it's wrong:** Each new carrier doubles the complexity of the function. Field map changes for one carrier risk breaking others. Testing becomes entangled.

**Do this instead:** A `fieldMaps` registry (Record<carrierId, FieldMap>) with one entry per carrier. The normalizer is a generic function that accepts a field map. Adding a new carrier means adding one registry entry.

---

### Anti-Pattern 4: Running Normalization and Ranking Per-Agent

**What people do:** Normalize AND rank after each individual agent completes.

**Why it's wrong:** Ranking is inherently relative — a quote's rank changes as more quotes arrive. Ranking Hartford's quote when it's the only completed result gives rank 1, but that rank is meaningless and misleading. It will need to be recalculated as each new quote arrives.

**Do this instead:** Normalize per-agent (normalization is not relative). Rank lazily — only when the comparison matrix is displayed, using whatever completed quotes are available at that moment. Alternatively, rank the full set once the run is complete and do not surface rankings during the run.

---

### Anti-Pattern 5: Polling the SSE Route Instead of Using EventSource

**What people do:** `setInterval(() => fetch('/api/quote/[id]'), 1000)` to check status.

**Why it's wrong:** Each poll opens and closes a new HTTP connection. This hammers MongoDB with repeated reads. It does not leverage the browser's native SSE reconnect, backpressure, or event parsing. It also means each poll re-fetches the entire QuoteRun document instead of receiving only the delta.

**Do this instead:** Use `EventSource` (or a thin hook wrapper). The SSE route maintains one long-lived connection per client and only sends events when state changes.

---

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 0-10 concurrent users (demo) | Current architecture is sufficient. MongoDB M0 handles single-digit concurrent connections easily. TinyFish credit budget is the binding constraint, not infrastructure. |
| 10-100 concurrent users (early product) | MongoDB M0 may hit connection limits (500 max). Upgrade to M10 paid tier. TinyFish credits become a cost center — implement per-user rate limiting. SSE poll interval may need tuning. |
| 100-1000 concurrent users | MongoDB Atlas serverless or dedicated M30+. Consider a message queue (Redis Streams or MongoDB Change Streams) instead of polling for SSE — eliminates the 1-second lag and reduces database read load. Consider TinyFish credit pooling and queuing. |
| 1000+ concurrent users | Move Parallel Execution Engine to a dedicated worker service (separate from Next.js API routes). Consider background job queues (BullMQ, Inngest) for agent dispatch. SSE requires a pub/sub layer (Redis Pub/Sub, Ably) to fan out events across horizontally scaled servers. |

### Scaling Priorities

1. **First bottleneck:** MongoDB connection pool on M0 (500 connection limit shared across serverless instances). Fix: upgrade to M10 ($57/month) or implement connection pooling via a dedicated server process.
2. **Second bottleneck:** TinyFish credit cost. Each 8-carrier run costs approximately 80 credits. At 100 concurrent users running full quote runs, that is 8,000 credits per run cycle. Requires TinyFish commercial plan.
3. **Third bottleneck:** SSE polling load on MongoDB (N active SSE connections × 1 read/second each). Fix: replace polling with MongoDB Change Streams or a pub/sub layer.

---

## Important Runtime Decision

**MEDIUM confidence — Vercel official docs, February 2026.**

Vercel's current documentation explicitly states: "We recommend migrating from edge to Node.js for improved performance and reliability." Both runtimes now run on Fluid compute and support streaming.

**Implication for QuotePilot:** The SPEC specifies `export const runtime = "edge"` on the SSE stream route to avoid the 10-second serverless timeout. This constraint still applies (the SSE connection must stay open for minutes). However, the recommended solution is now Node.js runtime with streaming response support, not Edge runtime.

**Practical action:** When building the SSE stream route, use Node.js runtime (the default) with a streaming `ReadableStream` response rather than switching to Edge. Edge runtime also works but has API limitations (no native Node.js modules, no filesystem, no `require`) that may complicate future additions. The SPEC's example code is structurally correct regardless of which runtime is chosen — both support `ReadableStream`.

**Source:** [Vercel Edge Runtime documentation](https://vercel.com/docs/functions/runtimes/edge) — confirmed 2026-02-23.

---

## Sources

- [AI Agent Orchestration Patterns — Azure Architecture Center, Microsoft](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns) — Updated 2026-02-12. PRIMARY SOURCE for concurrent orchestration pattern (fan-out/fan-in, scatter-gather). HIGH confidence.
- [Edge Runtime — Vercel Official Documentation](https://vercel.com/docs/functions/runtimes/edge) — Confirmed 2026-02-23. Key finding: Vercel now recommends Node.js over Edge for streaming. HIGH confidence.
- [An Introduction to Streaming on the Web — Vercel Blog](https://vercel.com/blog/an-introduction-to-streaming-on-the-web) — SSE component boundaries and streaming architecture. HIGH confidence.
- [QuotePilot SPEC.md](../SPEC.md) — Full system architecture, data models, API routes, and patterns for this specific project. HIGH confidence (authoritative project source).
- [QuotePilot PROJECT.md](../PROJECT.md) — Constraints, key decisions, and context. HIGH confidence.

---

*Architecture research for: agentic orchestration system with real-time streaming dashboard (QuotePilot)*
*Researched: 2026-02-23*
