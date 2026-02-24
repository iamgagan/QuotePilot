# Project Research Summary

**Project:** QuotePilot
**Domain:** Agentic commercial insurance quoting comparison platform
**Researched:** 2026-02-23
**Confidence:** HIGH (infrastructure and architecture); MEDIUM (features and domain-specific patterns)

## Executive Summary

QuotePilot is a browser-automation orchestration product built on top of the TinyFish API. It dispatches parallel AI agents to navigate insurance carrier sites simultaneously, extracts quotes in real-time, normalizes them into a unified schema, and streams live progress to the user's dashboard via SSE. This is not a traditional web app — the coordination challenge (fan-out to N independent agents, fan-in via a shared durable store, long-lived streaming connections) requires specific infrastructure decisions that differ from standard CRUD applications. The right architecture treats MongoDB as the coordination surface between agent execution and the SSE poller, uses `waitUntil()` to keep background promises alive in Vercel's serverless environment, and relies on Node.js runtime with Vercel Fluid Compute to sustain long-lived SSE connections without Edge Runtime limitations.

The original SPEC.md contains two hard architectural errors that would cause silent failures in production: (1) it marks the SSE stream route as `export const runtime = "edge"`, which is incompatible with the MongoDB Node.js driver — the route would crash with a `crypto` module error on first production request; (2) it dispatches the `Promise.all` agent fan-out without `waitUntil()`, which means agents are silently killed the moment the HTTP response returns in Vercel serverless. Both errors look correct locally (`next dev` is more permissive) and only surface in deployment. These must be corrected before any milestone work begins.

The recommended stack is Next.js 16, React 19, TypeScript 5.9, MongoDB raw driver v7 (not Mongoose), Tailwind v4, shadcn/ui, Zod v4, and react-hook-form. The product has a genuine competitive advantage in two areas no existing aggregator matches: real-time agent transparency (streaming timeline showing what each agent is doing at every step) and true multi-carrier parallel comparison without broker involvement. The primary pre-demo risk is TinyFish credit exhaustion — with a fixed 17,500-credit budget and ~80 credits per 8-carrier run, mock mode must be enforced from day one for all UI development that does not require live agent calls.

## Key Findings

### Recommended Stack

The stack is well-validated and internally consistent. Next.js 16 + React 19 is the correct greenfield starting point — the SPEC.md references Next.js 14, which is two major versions behind. Critical breaking change: Next.js 16 requires all route handler `params` to be awaited as a `Promise<{ id: string }>` — the SPEC's synchronous params patterns will fail at runtime. Zod v4 (57% smaller, 14x faster than v3) and Tailwind v4 (CSS-first `@theme` directive, no `tailwind.config.ts`) represent meaningful upgrades from what the SPEC assumes. The raw `mongodb` driver is the correct choice over Mongoose because carrier responses are unstructured JSON — Mongoose's schema validation fights with the `rawResponse: Record<string, any>` field.

**Core technologies:**
- **Next.js 16.1.6**: Full-stack framework — use this, not 14 as SPEC specifies. Turbopack default, simplified caching, async params required.
- **React 19.2.4**: Required peer dep of Next.js 16. `useActionState` replaces the removed `useFormState`.
- **TypeScript 5.9.3**: Next.js 16 requires TypeScript 5.1+; 5.9.3 has improved inference.
- **MongoDB driver 7.1.0 (raw, not Mongoose)**: Node.js runtime only. Better TypeScript types. Schema-free — correct for variable carrier JSON.
- **TinyFish API v1**: Core automation layer. Auth header is `X-API-Key`, NOT `Authorization: Bearer` as SPEC shows — verify in Playground before writing the client.
- **Tailwind CSS 4.2.1**: CSS-first config via `@theme` directive. shadcn/ui now requires Tailwind v4.
- **shadcn/ui (CLI: npx shadcn@latest)**: Component library copied into project, not a versioned dependency.
- **Zod 4.3.6**: Schema validation on both client and server. Pairs with react-hook-form via `@hookform/resolvers`.
- **react-hook-form 7.71.2**: Multi-step wizard form management. Uncontrolled inputs for performance.
- **Vercel Fluid Compute**: Enabled by default on all new Vercel projects as of April 2025. Provides 300-second function duration on Hobby plan — sufficient for 8-carrier parallel runs. This replaces the need for Edge Runtime on the SSE route.

**Critical version requirement:** Node.js 20.9.0 LTS minimum. Next.js 16 dropped Node 18 support.

### Expected Features

The feature research identifies two interlocked feature spaces: insurance quoting UX (table stakes established by competitors) and agentic dashboard UX (emerging patterns with less established precedent). The table stakes are non-negotiable for credibility. The differentiators are where the product's demo impact and competitive moat live.

**Must have (table stakes):**
- 4-step intake wizard with inline validation — every credible quoting tool uses a guided form
- Progress indicator and per-carrier status tracking — absence makes the product feel like a black box
- Side-by-side price comparison — the core value proposition; missing it breaks the experience
- Graceful partial results — some carriers will fail; the UI must show what succeeded, not zero results
- Parallel carrier execution — sequential execution is unacceptably slow (8 carriers x 90s = 12 minutes)
- Data normalization across carriers — without this, comparison is impossible
- MongoDB persistence — results must survive page refresh; SSE reconnection depends on durable state
- Actionable error states — "something went wrong" is not acceptable; show which carrier failed and why

**Should have (competitive differentiators):**
- Live streaming timeline (event log per agent step) — the "wow factor" no existing aggregator has
- Animated AgentStatusGrid showing all 8 carriers simultaneously — communicates parallelism visually
- Weighted composite ranking with score explanation — analytical credibility beyond price-only sort
- "Best Value" badge on top-ranked result — saves users from interpreting the matrix themselves
- Per-carrier retry button — gives users agency over failed agents
- Credit burn rate display — builds trust, enables budget management during development
- Carrier difficulty metadata — transparency about which carriers are harder to navigate

**Defer (v2+):**
- User authentication — premature complexity for demo; data model is forward-compatible with `userId: null`
- Quote history dashboard — only valuable once auth exists
- Additional coverage types (Workers' Comp, Cyber) — GL is the core; expand after carriers are reliable
- Coverage recommendation engine — requires insurance legal review per state; do not ship without counsel
- Mobile native app — responsive web is sufficient
- PDF/email export — adds infrastructure (Resend, pdf-lib) for marginal demo value

**Anti-features to explicitly exclude:**
- Lead generation / broker referral — destroys the core value proposition (broker-free)
- Policy purchase / quote binding — requires carrier partnerships, broker licensing, 50-state compliance
- User accounts in Phase 1 — anonymous quote runs with shareable URLs are sufficient

### Architecture Approach

QuotePilot's architecture follows the Concurrent Fan-Out / Fan-In (Scatter-Gather) pattern: the POST `/api/quote` handler dispatches N TinyFish agents simultaneously via `Promise.all`, returns a `quoteRunId` immediately (HTTP 201), and uses `waitUntil()` to keep the background execution alive. Agents write results to MongoDB as they complete. The SSE route holds a long-lived connection open, polling MongoDB every 1 second, pushing delta events to the client. MongoDB is not just the database — it is the coordination surface between the execution engine (which may run on a different serverless instance) and the SSE poller. The client uses the browser's native `EventSource` API, which reconnects automatically and replays current state from MongoDB on reconnect.

**Major components:**
1. **POST /api/quote** — validate input, persist QuoteRun, fire `waitUntil(Promise.all(...))`, return run ID
2. **Parallel Execution Engine** — fan out all carrier agents; normalize and save results as they complete
3. **GET /api/quote/[id]/stream** — long-lived SSE endpoint; poll MongoDB at 1s intervals; push typed events
4. **normalizer.ts** — per-carrier field maps; raw JSON → NormalizedQuote; must handle messy string formats
5. **ranker.ts** — cross-carrier composite scoring; run lazily on display, not per-agent on arrival
6. **useQuoteStream hook** — client-side EventSource wrapper; drives all dashboard component state
7. **AgentStatusGrid** — live visual grid; the primary demo "wow" component
8. **ComparisonMatrix** — sortable table that builds progressively as quotes arrive
9. **MongoDB QuoteRun document** — coordination surface; embedded CarrierResults array is the state bus
10. **TinyFish client + goal registry** — per-carrier goal templates; the product's IP moat

**Key pattern: the SSE stream must send `X-Accel-Buffering: no` and a `: keepalive\n\n` comment every 15 seconds.** Without `X-Accel-Buffering: no`, Vercel's nginx proxy buffers the stream and clients see all events at once when the connection closes. Without keepalives, load balancers close idle connections after 30-60 seconds.

### Critical Pitfalls

1. **Fire-and-forget `Promise.all` is silently killed in Vercel serverless** — wrap all background agent dispatch in `waitUntil()` from `@vercel/functions`. Without this, agents die the moment the POST handler returns 201. Symptoms: dashboard opens, SSE connects, no events ever fire, MongoDB stays in `queued` state. Address in Milestone 1 before any carrier integration.

2. **Edge Runtime + MongoDB = hard crash in production** — the MongoDB Node.js driver uses `net` and `crypto` APIs unavailable in Edge Runtime. The SPEC's `export const runtime = "edge"` on the SSE route will crash in production with `The edge runtime does not support Node.js 'crypto' module`. Use Node.js runtime (the default) with `export const maxDuration = 300`. This works because Fluid Compute is now default on Vercel. Address before Milestone 2.

3. **TinyFish credit budget exhausted during development** — 17,500 credits / ~80 per 8-carrier run = 218 full runs total. Without a `TINYFISH_MOCK_MODE` env var and credit pre-flight gate, UI development will drain the budget before demo day. Build mock mode on day one. Use TinyFish Playground (free) for all goal template iteration. Address in Milestone 1.

4. **Normalization failures produce `NaN`/`null` that poisons rankings** — carriers return premiums as strings (`"$127.50/month"`), limits as text (`"$1 Million"`), and nested structures. A naive normalizer produces `NaN` values that make the ranking algorithm nonsensical. Build defensive `extractNumber()` from the start; make `NormalizedQuote` fields nullable (`number | null`); log every normalization failure with raw field value. Address in Milestone 3 with unit tests using real Playground fixture data.

5. **Carrier site changes break goal templates with no warning** — insurance carriers update their form flows regularly. The goal template coupling is invisible until a carrier silently returns bad data. Log raw TinyFish responses always. Build a carrier health check script before demo day. Address logging in Milestone 1; monitoring in Milestone 4.

## Implications for Roadmap

Based on the architecture's dependency graph, the feature prioritization matrix, and the pitfall-to-phase mapping, the following 6-phase structure is recommended. This maps closely to the SPEC's milestone structure but with explicit pitfall prevention gates.

### Phase 1: Foundation and Safety Rails
**Rationale:** The architecture has two correctness landmines (`waitUntil` and Edge Runtime) and one resource risk (credit exhaustion) that must be addressed before writing a single line of agent code. Building foundations here prevents cascading failures in every subsequent phase.
**Delivers:** MongoDB singleton, TypeScript interfaces, TinyFish client wrapper, `TINYFISH_MOCK_MODE` env var and mock fixtures, credit pre-flight gate on POST /api/quote, first carrier goal template (Hartford) iterated in Playground
**Addresses:** MongoDB persistence (table stakes), retry infrastructure setup
**Avoids:** Fire-and-forget agent death (Pitfall 1), credit exhaustion (Pitfall 4), MongoDB connection storms

### Phase 2: Single Carrier End-to-End
**Rationale:** Prove the full pipeline with one carrier before scaling. Every assumption in the architecture — TinyFish auth header, goal template structure, MongoDB write pattern, SSE event shape — must be validated before building on top of it. The SPEC's auth header bug (`Authorization: Bearer` vs `X-API-Key`) will surface here.
**Delivers:** POST /api/quote with `waitUntil` dispatch, GET /api/quote/[id], 4-step intake wizard, basic result display, Node.js runtime SSE stream (not Edge), Hartford end-to-end working
**Uses:** Next.js 16 async params, react-hook-form + Zod v4 wizard, Node.js runtime + `maxDuration = 300`
**Implements:** POST handler orchestration, SSE route with `X-Accel-Buffering: no` and keepalives
**Avoids:** Edge Runtime incompatibility (Pitfall 2), TinyFish wrong auth header

### Phase 3: Parallel Execution and Real-Time Dashboard
**Rationale:** Once one carrier is confirmed working, expand to parallel dispatch and build the live streaming UI that is the product's "wow factor." The AgentStatusGrid and StreamingTimeline are the demo's centerpiece — they need enough time before demo day to be polished.
**Delivers:** `Promise.all` fan-out for 3+ carriers (P0 carriers: Hartford, Hiscox, biBerk), AgentStatusGrid with real-time SSE updates, StreamingTimeline event log, useQuoteStream hook, per-carrier status tracking
**Addresses:** Live streaming timeline (differentiator), animated status grid (differentiator), parallel execution (table stakes)
**Avoids:** In-memory state coordination (Architecture anti-pattern 2), polling instead of EventSource (anti-pattern 5)

### Phase 4: Comparison Engine
**Rationale:** Normalization blocks all comparison features. This phase unlocks QuoteCards, ComparisonMatrix, and the ranking algorithm — the output that justifies the product's existence. Must be built with real Playground fixture data to handle actual carrier response formats.
**Delivers:** normalizer.ts with per-carrier field maps, defensive `extractNumber()` with null returns, ranker.ts with weighted composite scoring, QuoteCard components, ComparisonMatrix (sortable, progressive), "Best Value" badge
**Uses:** `NormalizedQuote` with nullable fields (`number | null`), per-carrier field map registry pattern
**Avoids:** NaN poisoning of rankings (Pitfall 5), monolithic normalizer anti-pattern, rank-per-agent instead of rank-lazily-on-display

### Phase 5: Full Carrier Coverage and Goal Template Refinement
**Rationale:** P0 carriers (Hartford, Hiscox, biBerk) are proven by Phase 4. Expand to P1 (Next Insurance, Thimble, Simply Business) then P2 (Progressive, CoverWallet) carriers. Each carrier requires a goal template iterated in Playground and a field map entry in the normalizer. This phase should run in parallel with Phase 6 polish where possible.
**Delivers:** Goal templates for all 8 carriers, field maps for all 8 carriers, per-carrier retry button, partial data badge for incomplete extractions
**Addresses:** 8-carrier comparison (core differentiator), carrier-specific retry (differentiator), partial data acceptance
**Avoids:** Carrier site drift (Pitfall 3 — log raw responses from day one; monitoring in Phase 6)

### Phase 6: Demo Polish and Monitoring
**Rationale:** Final polish before demo day. Error states, skeleton loaders, keepalive verification, credit display, rate limiting, and the carrier health check script must all be in place before live demonstration. The "looks done but isn't" checklist from PITFALLS.md must be worked through explicitly.
**Delivers:** Per-component error states with actionable recovery, animated skeleton loaders, credit burn rate display, IP-based rate limiting on POST /api/quote, carrier health check monitoring script, auto-scroll logic for StreamingTimeline, SPEC Appendix C alternative business profile testing
**Addresses:** UX pitfalls (double-submit, blank dashboard, scroll conflict), security (API key exposure, rate limiting), credit visibility (differentiator)
**Avoids:** Demo-day surprises from the "looks done but isn't" checklist

### Phase Ordering Rationale

- Foundation before integration: The `waitUntil` pattern and mock mode must exist before the first real TinyFish API call, or both credit exhaustion and silent agent death are possible on the first test run.
- Single carrier before parallel: Every assumption in the parallel execution engine must be verified at 1x before multiplying by 8. TinyFish auth, goal template structure, MongoDB write atomicity, and SSE event parsing should all be confirmed working with one carrier.
- Streaming before normalization: The live dashboard is the product's primary differentiator and the hardest to polish. It needs more time than the comparison engine. Building it in Phase 3 gives more iteration time before demo day.
- Normalization before multi-carrier comparison: ComparisonMatrix and ranking are impossible without normalized data. Phase 4 is correctly sequenced after Phase 3 proves multi-carrier dispatch works.
- Carrier expansion before polish: Goal templates require iterative Playground testing per carrier. Starting P1 and P2 carriers before final polish gives maximum time for template refinement.

### Research Flags

Phases requiring deeper research during implementation planning:
- **Phase 1 (TinyFish Playground workflow):** Goal template iteration methodology needs hands-on discovery in Playground before the coding pattern can be specified. Cannot pre-plan the exact template structure without knowing what TinyFish extraction returns for Hartford specifically.
- **Phase 4 (Carrier response formats):** The actual JSON structure returned by each carrier's TinyFish extraction is unknown until Playground runs succeed. Field maps for the normalizer cannot be written without real sample responses. Plan for a discovery sprint before Phase 4 coding starts.
- **Phase 5 (P1/P2 carrier form structures):** Each new carrier's form flow is unknown until Playground exploration. Estimating Phase 5 timeline requires accounting for per-carrier Playground iteration time (potentially 4-8 hours per carrier).

Phases with standard, well-documented patterns (skip deeper research):
- **Phase 2 (Next.js API routes, Zod validation):** Established patterns, high-quality official documentation, and STACK.md has working code samples.
- **Phase 3 (SSE streaming, EventSource hook):** ARCHITECTURE.md has complete implementation patterns. The SSE mechanism is well-documented in official Vercel sources.
- **Phase 6 (error states, skeleton loaders, rate limiting):** Standard UI patterns with no novel architecture challenges.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Next.js 16, React 19, TypeScript 5.9, Zod v4 — all verified against official npm registry and official docs. TinyFish auth header is MEDIUM — docs fetched but not deeply validated; must verify in Playground on day one. |
| Features | MEDIUM | Insurance UX table stakes are well-established from competitor analysis. Agentic dashboard patterns are emerging (2025-2026 sources); specific feature recommendations carry some uncertainty. Anti-features are HIGH confidence based on regulatory and operational constraints. |
| Architecture | HIGH | Primary source is Microsoft Azure Architecture Center (updated 2026-02-12) for concurrent orchestration patterns. Vercel runtime decisions are from official Vercel docs (confirmed 2026-02-23). SPEC.md errors are corroborated by multiple GitHub issues and official Mongoose docs. |
| Pitfalls | HIGH | Critical infrastructure pitfalls (waitUntil, Edge Runtime, MongoDB singleton) are verified against official Vercel documentation and multiple GitHub discussions. Domain-specific pitfalls (carrier site drift, normalization failures) are from multiple sources with consistent findings. |

**Overall confidence:** HIGH for infrastructure and architecture decisions; MEDIUM for domain-specific feature prioritization and agentic UX patterns.

### Gaps to Address

- **TinyFish auth header:** SPEC uses `Authorization: Bearer`; TinyFish docs show `X-API-Key`. This must be the very first thing verified in Playground before any code is written. If the auth scheme is wrong, every agent call returns 401 silently.
- **TinyFish rate limits and concurrent session limits:** Not disclosed in public TinyFish docs. The PITFALLS research flags a potential need to cap concurrency at 4-6 simultaneous requests with `pLimit`. The actual limit must be determined empirically during Phase 3, and the architecture must be prepared to add a concurrency cap if TinyFish rejects burst requests.
- **MongoDB M0 500-connection limit:** Sourced from community documentation (official Atlas docs page was inaccessible during research). Treat as MEDIUM confidence. Verify via Atlas Atlas dashboard connection count during Phase 1 load testing. If the singleton pattern is implemented correctly, this should not be an issue at demo scale.
- **Carrier JSON response structures:** Unknown until real Playground runs succeed. The normalizer's field maps are the highest-uncertainty deliverable in the roadmap — they cannot be pre-designed without sample data. Budget for discovery time in Phase 4 planning.
- **TinyFish `run` vs `run-sse` mode for parallel dispatch:** The ARCHITECTURE.md recommends using `run` (blocking per-carrier) rather than `run-sse` (streaming) for the parallel execution engine, with SSE handled at the application layer via MongoDB polling. This is the correct pattern but should be validated with TinyFish Playground to confirm `run` mode returns the same extraction data as `run-sse`.

## Sources

### Primary (HIGH confidence)
- [Next.js 16 Release Blog](https://nextjs.org/blog/next-16) — version requirements, breaking changes, async params
- [Vercel Fluid Compute Docs](https://vercel.com/docs/fluid-compute) — 300s Hobby limit, default for new projects since April 2025
- [Vercel Edge Runtime Docs](https://vercel.com/docs/functions/runtimes/edge) — Node.js recommended over Edge for streaming (confirmed 2026-02-23)
- [Mongoose + Next.js Docs](https://mongoosejs.com/docs/nextjs.html) — "Mongoose does not currently support Next.js Edge Runtime"
- [Azure Architecture Center — AI Agent Design Patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns) — updated 2026-02-12; fan-out/fan-in concurrent orchestration
- [Vercel `waitUntil` documentation](https://vercel.com/changelog/waituntil-is-now-available-for-vercel-functions) — background promise extension in serverless
- [shadcn/ui Tailwind v4 Docs](https://ui.shadcn.com/docs/tailwind-v4) — Tailwind v4 support, CSS-first config
- npm registry (live verification) — all package versions confirmed

### Secondary (MEDIUM confidence)
- [TinyFish API Docs](https://docs.tinyfish.ai/) — `X-API-Key` header auth, `run-sse` endpoint; rate limits not disclosed
- [SSE Buffering on Vercel (Jan 2026)](https://medium.com/@oyetoketoby80/fixing-slow-sse-server-sent-events-streaming-in-next-js-and-vercel-99f42fbdb996) — `X-Accel-Buffering: no` requirement
- [Zod v4 InfoQ](https://www.infoq.com/news/2025/08/zod-v4-available/) — v4 stable, 57% smaller, 14x faster
- [Agency Height — Best Insurance Quoting Tools 2026](https://www.agencyheight.com/best-insurance-quoting-tools/) — competitor feature analysis
- [Ampcome — Agentic Dashboards 2026](https://www.ampcome.com/post/agentic-dashboards-2026-what-they-are-how-they-work-architecture-real-examples) — agentic UX patterns
- [EIOPA — Dark patterns in insurance](https://www.eiopa.europa.eu/tools-and-data/behavioural-insights-insurance-and-pensions-supervision/dark-patterns-insurance-practices-exploit-consumer-biases_en) — anti-features based on regulatory findings

### Tertiary (LOW confidence, needs validation)
- [DataDrivenInvestor — AG-UI Real-Time Streaming Guide 2026](https://medium.datadriveninvestor.com/production-grade-agentic-apps-with-ag-ui-real-time-streaming-guide-2026-5331c452684a) — agentic dashboard UX patterns; single source
- MongoDB Atlas M0 500-connection limit — community-sourced; official Atlas docs page was inaccessible during research; treat as directionally correct but verify in Atlas dashboard during implementation

---
*Research completed: 2026-02-23*
*Ready for roadmap: yes*
