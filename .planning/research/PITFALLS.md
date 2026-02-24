# Pitfalls Research

**Domain:** Agentic web automation / commercial insurance quoting engine
**Researched:** 2026-02-23
**Confidence:** HIGH (critical infrastructure pitfalls verified against official docs; domain-specific pitfalls from multiple sources)

---

## Critical Pitfalls

### Pitfall 1: Fire-and-Forget Promise.all Silently Dies in Vercel Serverless Functions

**What goes wrong:**
The SPEC defines `Promise.all(carriers.map(...))` as fire-and-forget — dispatched without `await` so the POST `/api/quote` can return immediately while agents run in the background. In Vercel serverless functions, this is fundamentally broken: once the function returns a response, the execution context is terminated immediately. Any background `Promise.all` that hasn't completed is killed with it. Carrier agents that are mid-flight get silently truncated. The client receives a `quoteRunId`, navigates to the dashboard, opens the SSE stream — and nothing ever arrives because the agents never completed.

**Why it happens:**
The fire-and-forget pattern is a valid Node.js idiom for long-running processes. Developers assume serverless functions behave like persistent Node.js servers. They don't. Vercel serverless functions are stateless request-response units that terminate immediately after `return`. The process exits; outstanding promises are garbage-collected.

**How to avoid:**
Use `waitUntil()` from `@vercel/functions` (or Next.js 15's `after()`) to keep the function alive until the background `Promise.all` settles. This is specifically designed for this pattern:

```typescript
import { waitUntil } from '@vercel/functions';

// Inside POST /api/quote handler:
waitUntil(
  Promise.all(
    selectedCarriers.map(async (carrierId) => {
      // ... agent dispatch logic
    })
  ).then(() => markRunComplete(quoteRun._id))
);

return NextResponse.json({ quoteRunId: quoteRun._id }, { status: 201 });
```

`waitUntil` extends the function's lifetime until all promises settle, without blocking the response. Important: `waitUntil` does not guarantee completion on the Hobby plan — the function still has a maximum duration (see Pitfall 2). For runs with 8 carriers taking 90s each, a queue or job system may ultimately be necessary.

**Warning signs:**
- Dashboard opens, SSE stream connects, but no status events ever fire
- CarrierResults in MongoDB stay permanently in `queued` status
- No errors in Vercel logs — the function just returned 201 and stopped

**Phase to address:**
Milestone 1 (before any carrier integration). Validate that the background agent actually completes end-to-end after the API returns. Test explicitly: submit form, check MongoDB 60 seconds later, confirm carrier result was written.

---

### Pitfall 2: Edge Runtime Cannot Access MongoDB — SSE Stream Route is a Compatibility Dead End

**What goes wrong:**
The SPEC marks `/api/quote/[id]/stream` as `export const runtime = "edge"` to bypass Vercel's serverless timeout. Edge Runtime runs in V8 isolates, not Node.js, and explicitly does not support Node.js native APIs. The MongoDB Node.js driver depends on `net`, `crypto`, and other Node.js APIs that are unavailable in Edge Runtime. Attempting to connect to MongoDB from an Edge Runtime route will fail at cold start with errors like `The edge runtime does not support Node.js 'crypto' module`. This means the SSE route cannot poll MongoDB directly.

**Why it happens:**
The SPEC correctly identifies that serverless functions timeout in 10 seconds on Hobby plan, making long-lived SSE impossible. Edge Runtime is the natural fix — but Edge Runtime's compatibility restrictions are easy to miss until you actually deploy. Local development with `next dev` may not surface this error because the local runtime is more permissive.

**How to avoid:**
Two viable approaches:

Option A (recommended for this project): Use Node.js runtime with `maxDuration` instead of Edge Runtime. As of 2025, Vercel Hobby plan allows up to 60 seconds with the Node.js runtime, and up to 300 seconds with Fluid Compute enabled. Since a full 8-carrier run targets under 5 minutes, use Node.js runtime and set `maxDuration`:

```typescript
// src/app/api/quote/[id]/stream/route.ts
export const runtime = "nodejs";
export const maxDuration = 300; // 5 minutes — requires Fluid Compute on Hobby
```

Option B: Keep Edge Runtime for the SSE route but do NOT connect to MongoDB from within it. Instead, use MongoDB Atlas's HTTP Data API (which is HTTP-based and Edge-compatible) for polling, or use a Redis/Upstash intermediary that the agent handlers write to and the Edge route reads from.

Note: Edge Functions must begin sending a response within 25 seconds to maintain streaming beyond that point. Send an initial keepalive comment immediately upon connection.

**Warning signs:**
- `Error: The edge runtime does not support Node.js 'crypto' module` in Vercel build or runtime logs
- SSE route works locally but fails in production
- Build succeeds but the stream route 500s on first request

**Phase to address:**
Milestone 2 (when SSE streaming is introduced). Validate the chosen runtime configuration in a real Vercel deployment before building the streaming timeline UI on top of it.

---

### Pitfall 3: Carrier Site Changes Break Goal Templates with No Warning

**What goes wrong:**
Each carrier's goal template encodes assumptions about that carrier's current form structure, URL paths, field names, step ordering, and copy. Insurance carriers update their quoting flows frequently — A/B tests, regulatory changes, seasonal redesigns, new CAPTCHA implementations. When Hartford changes step 3's question wording or adds a new required field, the goal template that used to work will silently fail or extract wrong data. The agent may "succeed" by TinyFish's definition (it completed the task without erroring) but return garbage extraction or a failed normalization.

**Why it happens:**
Natural language goal templates are inherently coupled to the current state of the target site. Unlike typed API contracts, there is no schema validation at the boundary. A carrier can change their form unilaterally and the template has no mechanism to detect it. The system has no automated regression testing against live carrier sites, so breakage is only discovered when a user reports missing quotes.

**How to avoid:**
- Build a carrier health check script that runs each goal template against the test business (Mario's Pizza) on a schedule, checks for a valid `NormalizedQuote` result with non-null `monthlyPremium`, and alerts on failure. This is distinct from the demo — it's a synthetic monitoring run.
- Store the expected output of each carrier's last known-good extraction and diff against new runs.
- Version goal templates. When a carrier's form changes, create a new template version rather than overwriting the working one. Gate the new version behind a feature flag until it's validated.
- Log the raw TinyFish response alongside every extraction. When normalization fails, the raw response reveals whether the carrier changed their output format.

**Warning signs:**
- `NormalizedQuote.monthlyPremium` is `null` or `0` for a previously-working carrier
- Carrier result status is `completed` but `quote` is absent or partially populated
- TinyFish extraction returns fields with unexpected keys not in the field map

**Phase to address:**
Milestone 1 and Milestone 3. Build raw response logging in Milestone 1. Build health check automation before Demo Day (Milestone 4) so that carrier drift is detected before it's discovered live.

---

### Pitfall 4: TinyFish Credit Budget Exhausted During Development Due to Missing Development Guards

**What goes wrong:**
The project has 17,500 credits — a fixed, non-replenishable budget. Each 8-carrier run consumes ~80 credits. During development, it is easy to accidentally trigger full runs: a loop in test code, repeatedly testing the same carrier without caching, running 8 carriers when only 1 is needed, or neglecting to check remaining credits before demo rehearsals. By demo day, the credit reserve is gone and live demos cannot run.

**Why it happens:**
The budget feels large in the abstract. Without a hard enforcement mechanism, individual decisions ("just one more test run") accumulate. Developers working on UI components often re-trigger agent runs to see data, consuming credits on work that is not agent development.

**How to avoid:**
- Hard gate: Add a pre-flight credit check to `POST /api/quote`. If `remaining < (selectedCarriers.length * estimatedCreditsPerCarrier * 2)`, reject the request with a 402-like response in development mode. Make it impossible to accidentally drain the reserve.
- Development mode: Add a `TINYFISH_MOCK_MODE=true` env var that intercepts TinyFish calls and returns fixture data. All UI and dashboard development should use mock mode.
- Cache successful extractions: When a TinyFish agent succeeds, cache the raw response in MongoDB. For UI development, replay the cached response instead of re-running the agent.
- Track by phase: The credit log already exists — build a simple `/api/credits` endpoint that shows remaining credits and usage by phase. Check it before every multi-carrier test run.

**Warning signs:**
- `remaining < 3,000` before Milestone 3 is complete
- No `TINYFISH_MOCK_MODE` environment variable exists in the codebase
- Team members running 8-carrier test runs for UI work

**Phase to address:**
Milestone 1. Build mock mode and credit pre-flight check before any carrier integration work begins. The discipline of using Playground and then mock mode before touching real API credits must be established on day one.

---

### Pitfall 5: Quote Normalization Fails Silently and Produces Invalid Comparison Data

**What goes wrong:**
The normalizer converts carrier-specific raw JSON into `NormalizedQuote`. Carriers return quotes in inconsistent formats: premiums as strings with dollar signs (`"$127.50/month"`), limits as text (`"$1 Million"`), deductibles embedded in coverage descriptions, or split across multiple JSON keys. A normalizer that naively does `rawResponse[fieldMap.monthlyPremium]` gets `undefined` or a string. The result is a `NormalizedQuote` where `monthlyPremium = NaN` or `0`, which poisons the ranking algorithm — ranking by price with zero-premium entries produces nonsense rankings that surface in the comparison matrix.

**Why it happens:**
It is tempting to build the normalizer assuming carriers return clean numeric data, which is how the SPEC's code examples are written. Real carrier sites return data scraped from rendered HTML, which is messy. The first working extraction from Playground often looks clean; edge cases appear later with different business profiles, states, or coverage types.

**How to avoid:**
- Build defensive extractors from the start. `extractNumber()` must handle: number, string with `$`, string with `,`, `"$1M"`, `"$1,000,000"`, `"one million"`, `null`, and `undefined`. Return `null` (not `0`) when extraction fails — `0` is a valid deductible, `null` means "unknown".
- Make `NormalizedQuote` fields nullable where extraction can fail: `monthlyPremium: number | null`. Display `"N/A"` in the UI when `null`, not `$0/mo`.
- Log every normalization failure with the raw field value and the carrierId. Build the normalizer to surface its own failures, not hide them.
- Write unit tests for the normalizer with fixture raw responses for each carrier. Test the known-messy formats from Playground runs before they reach production.

**Warning signs:**
- ComparisonMatrix shows `$0/month` for a carrier that returned a visible quote in the streaming timeline
- Ranking algorithm places a "completed" carrier last despite it appearing to have the lowest price
- `NormalizedQuote.monthlyPremium` is `NaN` in MongoDB documents

**Phase to address:**
Milestone 3 (when normalizer is built). Add unit tests for each carrier's normalizer function using real fixture data captured from Playground runs before the normalizer code is written.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Hardcode test business data in goal templates | Faster Playground iteration | Templates break for other businesses; demo only works for Mario's Pizza | Never — parameterize from the start |
| Use `Promise.all` without `waitUntil` in serverless | Code looks cleaner | Background agents silently die after response returns | Never in Vercel serverless |
| Skip raw response logging | Less MongoDB storage | Impossible to debug normalization failures post-hoc | Never — storage is free at M0 |
| Run full 8-carrier tests without credit pre-check | Convenience during dev | Budget exhausted before demo day | Never — enforce via code |
| Build normalizer assuming clean numeric data | Fast to write | Fails on real carrier output; NaN poisons rankings | Never — real data is always messy |
| Deploy SSE route to Edge Runtime without MongoDB workaround | Route exists and appears to work locally | Crashes in production with crypto module error | Never — test in prod-like environment first |
| Use same goal template for all business types | One template to maintain | Restaurant goal fails for consulting firm; limits demo to one industry | Acceptable for Phase 1 demo scope |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| TinyFish API | Treating the `run` endpoint as synchronous and fast | `run` can take 30-90 seconds per carrier. Never set short `fetch` timeouts. Use `AbortController` with 120s+ timeout. |
| TinyFish API | Using real API credits during goal template iteration | Use TinyFish Playground (free) for all initial template development. Only switch to the API when the Playground version reliably extracts correct data. |
| TinyFish API | Not handling partial extraction responses | TinyFish may return a result object where some fields are present and others are missing. The normalizer must handle partial data without throwing. |
| MongoDB Atlas M0 | Connection exhaustion in serverless environments | Each Vercel function invocation can open a new MongoDB connection. M0 is capped at 500 connections. Use a singleton pattern with connection reuse: check for an existing connection before creating a new one. |
| MongoDB Atlas M0 | Storing large raw TinyFish responses without size awareness | M0 has a 512 MB total storage limit. Raw HTML-extracted responses can be large. Store only the JSON extraction output, not full page HTML. |
| Vercel SSE | Missing `Cache-Control: no-cache` header | Without `no-cache`, intermediate proxies and CDNs buffer the stream, and the client sees events in bursts rather than real-time. Always include `Cache-Control: no-cache, no-transform`. |
| Vercel SSE | No heartbeat / keepalive mechanism | Load balancers and proxies close idle connections after 30-60 seconds. Send a `: keepalive\n\n` comment event every 15 seconds to keep the connection alive. |
| Carrier sites | Testing only with Mario's Pizza data | Individual carriers may handle the test business fine but fail for businesses with `hasClaimsHistory: true`, higher revenue, or non-restaurant industries. Validate with the alternative test businesses from SPEC Appendix C before demo. |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| SSE polling MongoDB every 1 second for all active carriers | MongoDB M0 connection spike during parallel 8-carrier runs; potential connection limit hit | Increase poll interval to 2-3 seconds; or use exponential backoff (start at 1s, increase to 5s after 30s) | At 8 concurrent SSE connections polling every 1s = 8 queries/second sustained |
| Embedding CarrierResults in QuoteRun document with no size cap | MongoDB documents approach 16 MB BSON limit if raw responses are large | Store only normalized data in the embedded document; store raw TinyFish response in a separate `rawResults` collection or truncate to <10KB | Unlikely to hit at demo scale but raw HTML responses can be 50KB+ each |
| Running all 8 carriers in parallel with no concurrency limit | TinyFish may rate-limit burst requests; Vercel function hits memory limits | Add a `pLimit`-style concurrency cap of 4-6 simultaneous TinyFish requests; verify with TinyFish whether there's a concurrent session limit | Immediately at 8 simultaneous carriers |
| Ranking algorithm runs on every SSE poll event | CPU waste recalculating rankings as each quote arrives | Calculate ranking only when a new `completed` CarrierResult is added; cache the ranked result | At demo scale this is fine; becomes noticeable at 50+ concurrent runs |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Logging raw TinyFish responses that contain extracted business data | Business names, revenues, employee counts stored in logs permanently | Treat extracted business data as PII. Do not log raw TinyFish responses to stdout. Store only in MongoDB where it is intentionally retained. |
| No rate limit on `POST /api/quote` with no auth | Anyone can trigger unlimited carrier agent runs, exhausting the credit budget | Add IP-based rate limiting to the quote endpoint (e.g., 3 quote runs per IP per hour). Use Vercel's WAF rate limiting or a simple in-memory counter with TTL. |
| Trusting `quoteRunId` from client to scope SSE stream | A user could listen to any quote run's SSE stream by guessing IDs | In Phase 1 (no auth) this is acceptable — IDs are MongoDB ObjectIds (random 24-char hex), not guessable. Document the risk and add auth scoping in Phase 2. |
| Exposing `TINYFISH_API_KEY` in client-side code | API key drained by third parties | The key must only be in server-side code (API routes). It must never appear in `NEXT_PUBLIC_` prefixed env vars or client components. |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Showing "Get Quotes" button as immediately clickable again after submission | User double-submits, triggering duplicate quote runs and consuming double credits | Disable the submit button immediately on click. Redirect to `/quote/{id}` before the button can be clicked again. |
| No visible progress before the first SSE event arrives | User sees a blank dashboard for 30-60 seconds before any carrier updates appear; assumes the app is broken | Show animated skeleton loaders in AgentStatusGrid from the moment the dashboard loads. Display a "Connecting..." state while the EventSource is establishing. |
| Streaming timeline auto-scroll conflicts with user scrolling up to read earlier events | User scrolls up; timeline yanks them back to the bottom on every event | Only auto-scroll when the user is already at the bottom of the timeline. Detect scroll position; pause auto-scroll when user has scrolled up. |
| Failed carrier cards show only "Error" with no actionable recovery path | User doesn't know if the carrier is worth retrying or if they can get a quote directly | Show the carrier's direct quote URL as a fallback link. Distinguish retriable errors ("Timed out — try again") from permanent failures ("This carrier requires broker contact"). |
| ComparisonMatrix sorts by score by default when the user cares about price | User is confused why the "best" option isn't the cheapest | Default sort to monthly premium ascending, with the score ranking shown as a secondary badge. Price is the primary decision driver (40% of ranking weight already). |

---

## "Looks Done But Isn't" Checklist

- [ ] **SSE Streaming:** Often appears to work in `next dev` locally (which uses Node.js runtime regardless of `export const runtime = "edge"`) but fails in production Vercel deployment — verify by deploying a preview branch and testing SSE against it before building the full dashboard UI.
- [ ] **Background Agents:** The quote run shows "running" status forever unless the `waitUntil` pattern is implemented correctly — verify by submitting a quote and confirming MongoDB is updated 60 seconds after the API returns 201.
- [ ] **MongoDB Singleton:** Next.js serverless functions in development create a new connection on every hot reload — the connection singleton pattern may appear to work in dev but silently multiplies connections in production. Verify the singleton is working by checking Atlas connection count during a load test.
- [ ] **Credit Tracking:** The `creditLog` collection is written to, but the `creditsUsed` field on `CarrierResult` and the aggregate on `QuoteRun` are separate writes that can go out of sync if an error interrupts the agent handler — verify that `creditsCost` on `QuoteRun` matches the sum of all `CarrierResult.creditsUsed` entries.
- [ ] **Partial Quotes:** A carrier result with `status: "extracting"` that fails mid-extraction may leave the status stuck and never transition to `failed` — verify that the retry/error handler always writes a terminal status (`completed` or `failed`), never leaves a result in a transient state.
- [ ] **Goal Template Coverage:** Testing with Mario's Pizza only verifies the happy path — the goal template may fail for businesses with claims history, for high-revenue businesses, or for states where some carriers don't operate. Test the alternative profiles from SPEC Appendix C before demo day.

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Fire-and-forget agents die silently | HIGH | Add `waitUntil()` to all agent dispatch calls. Retest end-to-end flow. May require rethinking the orchestration architecture if run times exceed Vercel maximums. |
| Edge Runtime MongoDB incompatibility on SSE route | MEDIUM | Switch SSE route runtime to `nodejs` and set `maxDuration`. Test in production preview. No architectural change needed. |
| Carrier site change breaks goal template | LOW per carrier | Run health check, identify which carrier broke, iterate the goal template in Playground (free), deploy updated template. Done in hours. |
| Credit budget exhausted | HIGH | No recovery — the budget is fixed. Mitigation: build mock mode immediately so UI development never consumes real credits. |
| Normalization returns NaN/null for a carrier | LOW | Add defensive parsing to `extractNumber()`, write a unit test for the failing format, redeploy normalizer. Cached raw responses let you replay without re-running the agent. |
| MongoDB connection exhaustion on M0 | MEDIUM | Verify singleton connection pattern is implemented. If connections are still leaking, add explicit connection pooling configuration or upgrade to M2 ($57/month). |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Fire-and-forget agents die silently | Milestone 1 — first carrier | Submit a quote, wait 60s, confirm CarrierResult written to MongoDB |
| Edge Runtime / MongoDB incompatibility | Milestone 2 — SSE stream | Deploy preview branch, open SSE connection, confirm events flow |
| Carrier site changes break templates | Milestone 1 (logging) + Milestone 4 (monitoring) | Run health check script, confirm alert fires when test carrier returns no quote |
| Credit budget exhausted | Milestone 1 — before any API calls | `TINYFISH_MOCK_MODE` env var exists and is used for all UI development |
| Normalization silent failures | Milestone 3 — normalizer build | Unit tests pass for all carriers using Playground fixture data |
| MongoDB connection exhaustion | Milestone 1 — database setup | Atlas connection count stays below 20 under concurrent test load |
| Missing keepalive on SSE | Milestone 2 — SSE stream | Leave dashboard open for 5 minutes without agent activity; confirm stream stays connected |
| No rate limit on quote endpoint | Milestone 4 — demo polish | Attempt 10 rapid form submissions; confirm only first 3 proceed |

---

## Sources

- Vercel official limits documentation: https://vercel.com/docs/limits
- Vercel `waitUntil` documentation: https://vercel.com/changelog/waituntil-is-now-available-for-vercel-functions
- Next.js `after()` API reference: https://nextjs.org/docs/app/api-reference/functions/after
- Vercel community: SSE time limits discussion: https://community.vercel.com/t/sse-time-limits/5954
- GitHub: Server-Sent Events don't work in Next API routes: https://github.com/vercel/next.js/discussions/48427
- GitHub: Mongoose in Edge Runtime incompatibility: https://github.com/vercel/next.js/issues/50246
- GitHub: Fire and forget background tasks in Next.js: https://github.com/vercel/next.js/discussions/62705
- MongoDB Atlas M0 free cluster limitations: https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/
- Vercel Edge Runtime maximum execution duration changelog: https://vercel.com/changelog/new-execution-duration-limit-for-edge-functions
- arxiv: How LLMs fail in agentic scenarios: https://arxiv.org/html/2512.07497v1
- TinyFish web agent article on rate limiting best practices: https://medium.com/continuous-insights/stop-writing-brittle-scrapers-project-blowfish-with-tinyfish-web-agents-643a38a54c78
- DEV Community: SSE are still not production ready: https://dev.to/miketalbot/server-sent-events-are-still-not-production-ready-after-a-decade-a-lesson-for-me-a-warning-for-you-2gie
- Medium: Fixing slow SSE in Next.js and Vercel: https://medium.com/@oyetoketoby80/fixing-slow-sse-server-sent-events-streaming-in-next-js-and-vercel-99f42fbdb996

---
*Pitfalls research for: Agentic commercial insurance quoting engine (QuotePilot)*
*Researched: 2026-02-23*
