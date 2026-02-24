# Phase 2: TinyFish Integration and Safety Rails - Research

**Researched:** 2026-02-24
**Domain:** TinyFish Web Agent API, HTTP SSE client, MongoDB credit tracking, carrier registry
**Confidence:** MEDIUM (TinyFish is a newer platform; docs partially accessible — core API patterns verified via official cookbook and playbooks skill definition)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Mock mode behavior**
- Realistic fixture data matching real carrier response shapes with plausible premium/coverage values for Mario's Pizza test business
- Simulate delays (configurable, 2-5 seconds) so SSE streaming and loading states can be tested realistically
- Configurable failure modes via env var (e.g. TINYFISH_MOCK_FAIL=hartford) to simulate specific carrier failures for error path testing
- Mock calls log 0-credit entries to creditLog so the credit tracking pipeline is exercised end-to-end; budget gate still applies

**Credit budget policy**
- Global budget of 17,500 credits total (not daily, not per-carrier)
- Each TinyFish API call costs 10 credits (flat estimate)
- Pre-flight gate runs BEFORE dispatching ANY agents: remainingCredits = 17500 - sum(creditLog.creditsUsed), then checks remainingCredits >= selectedCarrierCount * 10
- Hard reject entire quote run if insufficient credits — no partial runs allowed
- Error message shows credits remaining vs credits needed
- Warning banner (yellow) on dashboard when credits drop below 500 (50 calls remaining)
- Disable submit button entirely when credits hit zero
- Credit tracking writes to creditLog MongoDB collection on every API call regardless of success or failure — failed calls still burn credits
- Budget amount configurable via TINYFISH_CREDIT_BUDGET env var (default 17500)

**Hartford goal template**
- Highly detailed natural-language instructions — step-by-step, not vague
- Goal string explicitly tells the agent: which URL to navigate to (thehartford.com/business-insurance), what to select on each step (General Liability, matching industry, business entity type), every field to fill (business name, ZIP, revenue, employee count, years in business), to click Next/Continue on every form page
- Stop at the quote results page — do NOT click Buy or Purchase
- End the goal with the exact JSON schema to return: carrier, monthlyPremium, annualPremium, perOccurrenceLimit, aggregateLimit, deductible, includedCoverages array, exclusions array, quoteId, validUntil
- monthlyPremium and annualPremium are must-extract fields — if nothing else extracts, those two must
- Include literal instruction "Return result in JSON format" — TinyFish needs this to return structured data instead of plain text
- Single goal string format (not multi-step structured) — one long natural-language string with all instructions
- Goal template is a function: buildHartfordGoal(business: BusinessProfile): string — interpolates business data into the goal string
- Validation via manual Playground test: copy goal into TinyFish Playground, run with Mario's Pizza data, verify JSON output matches schema

**Error and timeout handling**
- Three failure categories:
  1. NETWORK_ERROR — TinyFish API unreachable: retry once after 3 seconds, then mark as failed
  2. AGENT_FAILED — TinyFish agent runs but can't complete form: no retry, store partial message
  3. TIMEOUT — No response after 5 minutes: abort via AbortController and mark as failed
- Failed carriers set status: 'failed' and error: { type, message } in CarrierResult document
- No UI retry button in Phase 2 (Phase 9)
- No exponential backoff in Phase 2 (Phase 6)
- Application-level AbortController with 5-minute signal on fetch calls

**Carrier registry**
- Database-driven registry in MongoDB carriers collection (not static file)
- Auto-seed on startup: if carriers collection is empty, insert 8 default carriers on first server boot
- Core fields per carrier: id, name, slug, priority (P0/P1/P2), portalUrl, enabled (boolean), coverageTypes (array)
- Extensible later with additional fields in Phase 7+

**Field-map stubs**
- Typed stub functions: one file per carrier exporting normalizeXxx() function
- Hartford's normalizer is implemented; other 7 carriers throw "not implemented"
- Type-safe contracts — each normalizer takes raw TinyFish response and returns NormalizedQuote

### Claude's Discretion
- Exact mock fixture data values (plausible premiums, coverage amounts)
- User-friendly error messages wording
- Auto-seed implementation details (timing, error handling if seed fails)

### Deferred Ideas (OUT OF SCOPE)
- UI retry button for failed carriers — Phase 9
- Exponential backoff retry policy — Phase 6
- Extended carrier metadata (logo, description, state restrictions) — Phase 7+
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| INFRA-03 | TinyFish client wrapper with run() and runSSE() methods | API endpoint, auth header, SSE event parsing, mock interceptor pattern documented below |
| INFRA-08 | creditLog collection records every TinyFish API call with quoteRunId, carrierId, creditsUsed, timestamp | MongoDB getCollection helper from Phase 1 covers this; aggregation pipeline for budget query documented below |
| ORCH-09 | Development mock mode (TINYFISH_MOCK_MODE) returns fixture data without consuming credits | env.ts from Phase 1 already parses TINYFISH_MOCK_MODE=true; interceptor pattern and 0-credit log entry documented below |
| ORCH-10 | Credit pre-flight check prevents quote runs when budget is exhausted | MongoDB aggregate sum pattern documented; user decision specifies exact gate logic |
| CARR-01 | Hartford (P0) goal template — thehartford.com/business-insurance — tested and producing valid quotes | Goal template structure, "Return result in JSON format" requirement, field schema all documented; Playground validation is manual step |
</phase_requirements>

---

## Summary

Phase 2 builds the infrastructure layer between QuotePilot's orchestration logic and the TinyFish Web Agent API. The three technical pillars are: (1) a TinyFish HTTP client wrapper that handles both live SSE streaming and mock-mode interception; (2) a credit tracking and pre-flight gate backed by MongoDB; and (3) the Hartford goal template ready for Playground validation.

TinyFish's actual API (as of early 2026) differs from the SPEC.md draft in two important ways: the authentication header is `X-API-Key` (not `Authorization: Bearer`), and the base URL is `https://agent.tinyfish.ai/v1/automation/run-sse` (not `https://api.tinyfish.io/v1/automation`). The SPEC.md was written speculatively — actual API behavior verified via official cookbook and the TinyFish skill definition must take precedence. The client wrapper must use the verified values.

TinyFish uses step-based pricing ($0.012–$0.015/step depending on plan tier), not flat 10-credits-per-call as modeled in CONTEXT.md. However, the user has decided to model budget as a flat 10-credit-per-call estimate for simplicity — this is an intentional abstraction over the real pricing, suitable for the demo/development context. The `creditLog.creditsUsed` field records this synthetic 10-credit value.

**Primary recommendation:** Build the client wrapper to be a thin adapter over fetch() with an explicit mock gate at the top of each method. The SSE event parsing is straightforward — buffer chunks, split on `\n`, parse lines starting with `data: `, filter for `type === "COMPLETE"`. Credit tracking is a simple MongoDB write after every call. The Hartford goal template is the most research-intensive task and must be validated manually in Playground before Phase 3.

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Built-in fetch() | Node 18+ / Web API | HTTP calls to TinyFish API with SSE streaming | No dependency needed; ReadableStream API available in Next.js 16 App Router Node.js routes |
| mongodb driver | ^7.1.0 (installed) | creditLog writes, carrier registry reads, budget aggregation | Already installed in Phase 1 |
| AbortController | Web API (built-in) | 5-minute timeout on TinyFish fetch calls | Built-in, no install needed |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| TextDecoder | Web API (built-in) | Decode Uint8Array chunks from ReadableStream into strings | Used inside runSSE() stream parser |
| zod | ^3.25.76 (installed) | Validate TinyFish response shape before normalizer | Optional in Phase 2; validate at least that resultJson is an object |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Raw fetch() | eventsource-parser npm package | eventsource-parser is cleaner but adds a dependency; raw fetch is sufficient for the simple TinyFish SSE format (only one event type matters: COMPLETE) |
| Flat credit estimate (10/call) | Real step-count tracking | Real step tracking requires TinyFish to report step counts in response; flat estimate is simpler and sufficient for demo budget gate |

**Installation:** No new packages required for Phase 2. All dependencies already installed.

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── lib/
│   ├── tinyfish/
│   │   ├── client.ts          # TinyFishClient class with run() + runSSE() + mock gate
│   │   ├── stream-parser.ts   # parseSSEStream() — chunk buffering + event extraction
│   │   ├── mock/
│   │   │   ├── fixtures.ts    # Realistic fixture data per carrier for Mario's Pizza
│   │   │   └── delay.ts       # configurable delay helper (2-5s default)
│   │   └── goals/
│   │       ├── index.ts       # goalBuilders registry + buildGoal()
│   │       ├── hartford.ts    # buildHartfordGoal(business) — Phase 2 only fully-implemented
│   │       ├── hiscox.ts      # stub — throws "not implemented"
│   │       ├── biberk.ts      # stub — throws "not implemented"
│   │       ├── next-insurance.ts  # stub
│   │       ├── thimble.ts     # stub
│   │       ├── simply-business.ts # stub
│   │       ├── progressive.ts # stub
│   │       └── coverwallet.ts # stub
│   ├── carriers/
│   │   ├── registry.ts        # getCarriers() — fetch from MongoDB carriers collection
│   │   ├── seed.ts            # seedCarriers() — auto-seed 8 defaults on empty collection
│   │   └── normalizers/
│   │       ├── index.ts       # normalize(carrierId, raw) dispatcher
│   │       ├── hartford.ts    # normalizeHartford(raw): NormalizedQuote — implemented
│   │       ├── hiscox.ts      # stub — throws "not implemented"
│   │       └── ... (6 more stubs)
│   ├── db/
│   │   └── mongodb.ts         # Already exists from Phase 1
│   ├── credits.ts             # getCreditSummary(), logCredit(), checkPreflightBudget()
│   └── env.ts                 # Already exists from Phase 1 (reads TINYFISH_MOCK_MODE)
```

### Pattern 1: TinyFish Client with Mock Gate

**What:** A class that checks `TINYFISH_MOCK_MODE` at the top of each method and returns fixture data without making any HTTP call.

**When to use:** Always — this is the primary client for all TinyFish interactions.

```typescript
// src/lib/tinyfish/client.ts
// Source: verified against TinyFish official cookbook and playbooks skill definition

const TINYFISH_BASE_URL = "https://agent.tinyfish.ai/v1/automation/run-sse";
const TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes per CONTEXT.md

export interface TinyFishRequest {
  url: string;
  goal: string;
  browser_profile?: "stealth" | "lite";
  proxy_config?: { enabled: boolean; country_code: string };
  timeout?: number;
}

export interface TinyFishResult {
  resultJson: Record<string, unknown>;
  rawEvents: TinyFishEvent[];
}

export interface TinyFishEvent {
  type: string;
  status?: string;
  resultJson?: Record<string, unknown>;
  error?: string;
}

export class TinyFishClient {
  private apiKey: string;
  private mockMode: boolean;

  constructor(apiKey: string, mockMode: boolean) {
    this.apiKey = apiKey;
    this.mockMode = mockMode;
  }

  async runSSE(
    request: TinyFishRequest,
    onEvent?: (event: TinyFishEvent) => void
  ): Promise<TinyFishResult> {
    if (this.mockMode) {
      return this.runMock(request, onEvent);
    }
    return this.runLive(request, onEvent);
  }

  // run() is a convenience wrapper that calls runSSE() without streaming callback
  async run(request: TinyFishRequest): Promise<TinyFishResult> {
    return this.runSSE(request);
  }

  private async runLive(
    request: TinyFishRequest,
    onEvent?: (event: TinyFishEvent) => void
  ): Promise<TinyFishResult> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const response = await fetch(TINYFISH_BASE_URL, {
        method: "POST",
        headers: {
          "X-API-Key": this.apiKey,   // IMPORTANT: X-API-Key, NOT Authorization: Bearer
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          url: request.url,
          goal: request.goal,
          ...(request.browser_profile && { browser_profile: request.browser_profile }),
          ...(request.proxy_config && { proxy_config: request.proxy_config }),
          ...(request.timeout && { timeout: request.timeout }),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`TinyFish API error: ${response.status} ${response.statusText}`);
      }

      return await parseSSEStream(response, onEvent);
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        throw Object.assign(new Error("TinyFish agent timed out after 5 minutes"), {
          type: "TIMEOUT",
        });
      }
      throw Object.assign(err as Error, { type: "NETWORK_ERROR" });
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private async runMock(
    request: TinyFishRequest,
    onEvent?: (event: TinyFishEvent) => void
  ): Promise<TinyFishResult> {
    // Imported from src/lib/tinyfish/mock/fixtures.ts
    const { getMockFixture, getMockDelay } = await import("./mock/fixtures");
    await getMockDelay(request.url); // 2-5 second configurable delay
    const fixture = getMockFixture(request.url);
    const event: TinyFishEvent = {
      type: "COMPLETE",
      status: "COMPLETED",
      resultJson: fixture,
    };
    onEvent?.(event);
    return { resultJson: fixture, rawEvents: [event] };
  }
}
```

### Pattern 2: SSE Stream Parser

**What:** Reads a fetch() response body as a ReadableStream, buffers chunks into lines, parses `data: ` prefixed JSON, and extracts the COMPLETE event.

**When to use:** Inside TinyFishClient.runLive() exclusively.

```typescript
// src/lib/tinyfish/stream-parser.ts
// Source: pattern derived from TinyFish cookbook TypeScript examples

export async function parseSSEStream(
  response: Response,
  onEvent?: (event: TinyFishEvent) => void
): Promise<TinyFishResult> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  const rawEvents: TinyFishEvent[] = [];
  let buffer = "";
  let result: TinyFishResult | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    // Keep the last partial line in the buffer
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      try {
        const event: TinyFishEvent = JSON.parse(line.slice(6));
        rawEvents.push(event);
        onEvent?.(event);
        if (event.type === "COMPLETE" && event.status === "COMPLETED") {
          result = {
            resultJson: event.resultJson ?? {},
            rawEvents,
          };
        }
      } catch {
        // Non-JSON SSE lines (comments, keep-alives) — skip silently
      }
    }
  }

  if (!result) {
    throw Object.assign(
      new Error("TinyFish agent completed but no COMPLETE event received"),
      { type: "AGENT_FAILED" }
    );
  }
  return result;
}
```

**Critical note on chunk buffering:** Do NOT call `JSON.parse` on each raw chunk from the reader. Chunks can split mid-line. Always buffer and split on `\n`. This is the most common SSE parsing bug.

### Pattern 3: Credit Tracking

**What:** Write a CreditLogEntry to MongoDB after every TinyFish call (success or failure). For mock mode, write with creditsUsed: 0.

**When to use:** Immediately after every runSSE() call, before returning the result.

```typescript
// src/lib/credits.ts
// Source: SPEC.md §11 credit management, adapted for CONTEXT.md decisions

import { getCollection } from "@/lib/db/mongodb";
import { getEnv } from "@/lib/env";
import type { CreditLogEntry } from "@/types";
import type { ObjectId } from "mongodb";

const CREDITS_PER_CALL = 10; // Flat estimate per CONTEXT.md

export async function logCredit(
  quoteRunId: ObjectId,
  carrierId: string,
  creditsUsed: number,
  endpoint: "run" | "run-sse"
): Promise<void> {
  const collection = await getCollection<CreditLogEntry>("creditLog");
  await collection.insertOne({
    quoteRunId,
    carrierId,
    creditsUsed,
    endpoint,
    timestamp: new Date(),
  });
}

export interface CreditSummary {
  totalBudget: number;
  totalUsed: number;
  remaining: number;
}

export async function getCreditSummary(): Promise<CreditSummary> {
  const budget = parseInt(getEnv("TINYFISH_CREDIT_BUDGET", "17500"), 10);
  const collection = await getCollection<CreditLogEntry>("creditLog");
  const [result] = await collection
    .aggregate<{ totalUsed: number }>([
      { $group: { _id: null, totalUsed: { $sum: "$creditsUsed" } } },
    ])
    .toArray();
  const totalUsed = result?.totalUsed ?? 0;
  return { totalBudget: budget, totalUsed, remaining: budget - totalUsed };
}

export async function checkPreflightBudget(
  carrierCount: number
): Promise<void> {
  const summary = await getCreditSummary();
  const needed = carrierCount * CREDITS_PER_CALL;
  if (summary.remaining < needed) {
    throw new Error(
      `Insufficient credits: need ${needed}, have ${summary.remaining} remaining`
    );
  }
}
```

### Pattern 4: Carrier Registry with Auto-Seed

**What:** Read carrier config from MongoDB `carriers` collection. On first boot (empty collection), seed 8 defaults.

**When to use:** Called from API routes that need carrier metadata (Phase 4+). The auto-seed call should be triggered from a startup hook or lazily on first getCarriers() call.

```typescript
// src/lib/carriers/seed.ts

const DEFAULT_CARRIERS = [
  { id: "hartford", name: "The Hartford", slug: "hartford",
    priority: "P0", portalUrl: "https://www.thehartford.com/business-insurance",
    enabled: true, coverageTypes: ["gl", "bop"] },
  { id: "hiscox", name: "Hiscox", slug: "hiscox",
    priority: "P0", portalUrl: "https://www.hiscox.com/small-business-insurance",
    enabled: true, coverageTypes: ["gl", "bop", "professional_liability"] },
  { id: "biberk", name: "biBerk", slug: "biberk",
    priority: "P0", portalUrl: "https://www.biberk.com",
    enabled: true, coverageTypes: ["gl", "bop", "workers_comp"] },
  { id: "next-insurance", name: "Next Insurance", slug: "next-insurance",
    priority: "P1", portalUrl: "https://www.nextinsurance.com",
    enabled: true, coverageTypes: ["gl", "bop", "workers_comp"] },
  { id: "thimble", name: "Thimble", slug: "thimble",
    priority: "P1", portalUrl: "https://www.thimble.com",
    enabled: true, coverageTypes: ["gl"] },
  { id: "simply-business", name: "Simply Business", slug: "simply-business",
    priority: "P1", portalUrl: "https://www.simplybusiness.com",
    enabled: true, coverageTypes: ["gl", "bop"] },
  { id: "progressive", name: "Progressive Commercial", slug: "progressive",
    priority: "P2", portalUrl: "https://www.progressivecommercial.com",
    enabled: true, coverageTypes: ["gl", "bop"] },
  { id: "coverwallet", name: "CoverWallet", slug: "coverwallet",
    priority: "P2", portalUrl: "https://www.coverwallet.com",
    enabled: true, coverageTypes: ["gl", "bop", "workers_comp"] },
];

export async function seedCarriersIfEmpty(): Promise<void> {
  const collection = await getCollection("carriers");
  const count = await collection.countDocuments();
  if (count === 0) {
    await collection.insertMany(DEFAULT_CARRIERS);
  }
}
```

### Pattern 5: Hartford Goal Template

**What:** A function that returns a long, step-by-step natural language string with business data interpolated and explicit JSON schema at the end.

**When to use:** Called by the orchestration layer for every Hartford quote run.

```typescript
// src/lib/tinyfish/goals/hartford.ts
// Key requirements from CONTEXT.md:
// - Explicit URL: thehartford.com/business-insurance
// - Step-by-step (not vague)
// - "Return result in JSON format" — literal phrase required
// - Stop at quote results, do NOT click Buy

export function buildHartfordGoal(business: BusinessProfile): string {
  return `
Navigate to https://www.thehartford.com/business-insurance

Select "General Liability" as the coverage type.

Fill in the business information form with these exact values:
- Business Name: ${business.name}
- Industry/Business Type: Restaurant or Food Service (select closest match)
- Business Entity: ${entityLabel(business.entityType)}
- ZIP Code: ${business.zip}
- Annual Revenue: $${business.annualRevenue.toLocaleString()}
- Number of Employees: ${business.employeeCount}
- Years in Business: ${business.yearsInBusiness}
- Claims in past 3 years: ${business.hasClaimsHistory ? "Yes" : "No"}

Click "Next" or "Continue" on every form step until you reach the quote results page.
Do NOT click "Buy", "Purchase", or "Get Policy" — stop at the quote results page.

Once you see the quote results page with premium amounts, extract the information and return result in JSON format:
{
  "carrier": "hartford",
  "monthlyPremium": <number — dollars per month, REQUIRED>,
  "annualPremium": <number — dollars per year, REQUIRED>,
  "perOccurrenceLimit": <number or null>,
  "aggregateLimit": <number or null>,
  "deductible": <number or null>,
  "includedCoverages": [<list of coverage names as strings>],
  "exclusions": [<list of excluded items as strings, empty array if none listed>],
  "quoteId": "<string if visible on page, otherwise null>",
  "validUntil": "<ISO date string if visible, otherwise null>"
}

monthlyPremium and annualPremium are required — extract them even if other fields are not visible.
If the form asks for information not listed above, use reasonable defaults for a small NYC restaurant.
`.trim();
}

function entityLabel(entityType: string): string {
  const map: Record<string, string> = {
    llc: "Limited Liability Company (LLC)",
    corporation: "Corporation",
    sole_proprietorship: "Sole Proprietorship",
    partnership: "Partnership",
  };
  return map[entityType] ?? entityType;
}
```

### Anti-Patterns to Avoid

- **Splitting SSE on chunk boundaries:** `JSON.parse(decoder.decode(value))` fails when a chunk cuts mid-line. Always buffer across chunks and split on `\n`.
- **Using `Authorization: Bearer` header:** TinyFish uses `X-API-Key`. The SPEC.md draft has the wrong auth header — the cookbook and official playbooks skill definition confirm `X-API-Key`.
- **Calling `https://api.tinyfish.io`:** The live API endpoint is `https://agent.tinyfish.ai/v1/automation/run-sse`. The SPEC.md base URL is outdated/wrong.
- **Vague goal templates:** "Fill out the form and get a quote" — TinyFish agents need explicit step-by-step instructions. Each click, each field, each navigation step.
- **Missing "Return result in JSON format":** Without this literal phrase, TinyFish returns plain English summaries instead of parseable JSON. This is a TinyFish-specific requirement.
- **Single-field credit aggregation query:** Use `$group` with `$sum` in a MongoDB aggregation pipeline, not a `find()` loop summing in JavaScript — avoids N+1 and is correct under concurrent writes.
- **Skipping credit log on failed calls:** Per CONTEXT.md, failed TinyFish calls still consume credits (or their mock-equivalent 0 credits) and must be logged.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| HTTP request with timeout | Custom timeout wrapper with Promise.race | AbortController + signal passed to fetch() | AbortController is the Web standard; Promise.race doesn't actually cancel the network request |
| SSE reconnection | Custom retry loop | Not needed in Phase 2 — AbortController handles timeout, one-shot per carrier | Phase 6 adds retry; keep it simple now |
| MongoDB connection | New MongoClient per request | Existing getCollection() from Phase 1 | Connection pooling already handled in mongodb.ts |
| Credit total calculation | JavaScript sum over find() cursor | MongoDB $group aggregation pipeline | Correct under concurrent writes; avoids loading all docs into memory |

**Key insight:** The TinyFish API is itself a "don't hand-roll" — it handles browser automation, proxies, CAPTCHA solving, and stealth. QuotePilot's job is only to format the goal string correctly and parse the COMPLETE event's resultJson.

---

## Common Pitfalls

### Pitfall 1: Wrong TinyFish API URL and Auth Header

**What goes wrong:** Using `Authorization: Bearer` with `https://api.tinyfish.io` (from SPEC.md draft) results in 401/404 errors on every call.

**Why it happens:** The SPEC.md was written speculatively. The actual live API uses `X-API-Key` header and `https://agent.tinyfish.ai/v1/automation/run-sse`.

**How to avoid:** The client.ts must hardcode the verified URL and use `X-API-Key`. Extract to env var `TINYFISH_BASE_URL` for override in tests (pattern from SPEC.md Appendix D), defaulting to the verified URL.

**Warning signs:** HTTP 401 response from TinyFish in live mode.

### Pitfall 2: SSE Chunk Boundary Parsing Bug

**What goes wrong:** Calling `JSON.parse` directly on the decoded chunk value. Fails when a TinyFish event spans two chunks (common with large resultJson payloads like carrier quote data).

**Why it happens:** TCP/HTTP streaming does not guarantee chunk alignment with application-level messages.

**How to avoid:** Buffer the decoder output, split on `\n`, accumulate incomplete lines, only parse complete lines that start with `data: `.

**Warning signs:** Intermittent JSON parse errors that disappear on re-run with shorter goal strings.

### Pitfall 3: Mock Mode Not Exercising the Credit Pipeline

**What goes wrong:** Mock mode short-circuits before logging to creditLog. Now the credit tracking code is untested, and the pre-flight gate is never exercised.

**Why it happens:** Easy to return fixture data early without calling logCredit().

**How to avoid:** Per CONTEXT.md decision: mock calls log 0-credit entries. The credit logging call must happen in the calling code (orchestration layer or Phase 4's route), not inside the TinyFishClient. The client returns a result; the caller writes the credit log. This keeps concerns separated.

**Warning signs:** creditLog collection stays empty during development.

### Pitfall 4: Auto-Seed Race Condition

**What goes wrong:** Two concurrent requests at startup both see an empty carriers collection and both insert 8 documents, resulting in 16 carrier records.

**Why it happens:** countDocuments + insertMany is not atomic.

**How to avoid:** Add a unique index on `id` field in the carriers collection. Duplicate seed inserts will throw on the second call. Wrap seedCarriersIfEmpty() in a try/catch that ignores duplicate key errors.

**Warning signs:** Duplicate carrier entries in database during local development restart.

### Pitfall 5: env.ts Import Throws at Server Start Without Credentials

**What goes wrong:** Phase 1 specifically deferred `env.ts` imports until Phase 2. When Phase 2 starts importing `env.ts` in server-side modules, the server throws at startup if `TINYFISH_API_KEY` is not set in `.env.local`.

**Why it happens:** `env.ts` calls `getEnv("TINYFISH_API_KEY")` at module load time (fail-fast by design). This is correct behavior, but the developer must configure `.env.local` before `npm run dev`.

**How to avoid:** Update STATE.md's pending todos — user must set `TINYFISH_API_KEY` in `.env.local` before running Phase 2 code. In mock mode, the API key is validated at import time but never sent to TinyFish. Consider wrapping the key check in TinyFishClient constructor to throw only on construction, not on import.

**Warning signs:** Server startup error: `Environment variable "TINYFISH_API_KEY" is required`.

### Pitfall 6: TinyFish Playground vs. API Response Differences

**What goes wrong:** Goal template works in Playground but returns plain text (not JSON) via API.

**Why it happens:** Playground may handle "Return result in JSON format" slightly differently from the API. The literal phrase is load-bearing.

**How to avoid:** Always end goal templates with "Return result in JSON format" as the last instruction. Verify resultJson is a non-null object, not a string, before passing to normalizer.

**Warning signs:** `resultJson` is a string like `"The quote was $127/month..."` instead of `{"monthlyPremium": 127}`.

### Pitfall 7: TinyFish Pricing Reality vs. 10-Credits Model

**What goes wrong:** Developer assumes 10 credits = 10 API calls remaining and is surprised when the budget drains faster than expected.

**Why it happens:** TinyFish actually bills per step ($0.012-$0.015/step). A complex multi-step form fill (Hartford has 5-8 form steps) may cost 50-80 "real" steps, not 10. The 10-credit model is an intentional abstraction.

**How to avoid:** This is a known, accepted abstraction per CONTEXT.md. Document it in code comments. The creditLog.creditsUsed field records the synthetic value, not real step counts. Real spend is tracked via TinyFish dashboard, not MongoDB.

---

## Code Examples

### Verified SSE Parsing Pattern

```typescript
// Source: TinyFish official cookbook TypeScript examples (verified via GitHub)
// Adapted with buffer fix for chunk boundary safety

const reader = response.body!.getReader();
const decoder = new TextDecoder();
let buffer = "";

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  buffer += decoder.decode(value, { stream: true });
  const lines = buffer.split("\n");
  buffer = lines.pop() ?? "";  // Keep incomplete last line

  for (const line of lines) {
    if (line.startsWith("data: ")) {
      const event = JSON.parse(line.slice(6));
      if (event.type === "COMPLETE" && event.status === "COMPLETED") {
        return event.resultJson;  // The extracted quote data
      }
    }
  }
}
```

### Verified TinyFish Request Structure

```typescript
// Source: TinyFish official cookbook README + playbooks.com skill definition
// Authentication: X-API-Key header (NOT Authorization: Bearer)
// Endpoint: https://agent.tinyfish.ai/v1/automation/run-sse

const response = await fetch("https://agent.tinyfish.ai/v1/automation/run-sse", {
  method: "POST",
  headers: {
    "X-API-Key": apiKey,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    url: "https://www.thehartford.com/business-insurance",
    goal: "... your goal string ...",
    // Optional fields:
    browser_profile: "stealth",  // For bot-protected sites
    proxy_config: { enabled: true, country_code: "US" },  // For geo-restricted sites
    timeout: 300000,  // 5 minutes in ms
  }),
});
```

### MongoDB Credit Aggregation

```typescript
// Source: MongoDB driver v7 aggregation API
const [result] = await collection
  .aggregate<{ totalUsed: number }>([
    { $group: { _id: null, totalUsed: { $sum: "$creditsUsed" } } },
  ])
  .toArray();
const totalUsed = result?.totalUsed ?? 0;
```

### Mock Fixture Structure (Mario's Pizza — Hartford)

```typescript
// Example plausible fixture values — Claude's discretion per CONTEXT.md
const HARTFORD_MARIO_FIXTURE = {
  carrier: "hartford",
  monthlyPremium: 124.50,
  annualPremium: 1494.00,
  perOccurrenceLimit: 1000000,
  aggregateLimit: 2000000,
  deductible: 500,
  includedCoverages: [
    "Bodily Injury and Property Damage",
    "Personal and Advertising Injury",
    "Medical Payments",
    "Products-Completed Operations",
  ],
  exclusions: ["Intentional Acts", "Professional Liability", "Workers Compensation"],
  quoteId: "HIG-MOCK-2024-001",
  validUntil: "2024-04-15",
};
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| SPEC.md draft: `Authorization: Bearer` + `api.tinyfish.io` | Live: `X-API-Key` + `agent.tinyfish.ai/v1/automation/run-sse` | SPEC.md pre-dates verified API access | Client must use verified values, not SPEC.md draft |
| Flat credit/call model | Step-based pricing ($0.012-0.015/step) | TinyFish current pricing (Feb 2026) | The 10-credit-per-call model is an intentional abstraction, not reality — accepted per CONTEXT.md |
| Edge Runtime for SSE | Node.js runtime + Fluid Compute (maxDuration=300) | Known from Phase 1 research | SSE route will be Node.js runtime in Phase 4; client.ts is a lib module, not a route |

**Deprecated/outdated:**
- SPEC.md §11 base URL `https://api.tinyfish.io/v1/automation`: incorrect. Use `https://agent.tinyfish.ai/v1/automation/run-sse`.
- SPEC.md §11 `Authorization: Bearer` header: incorrect. Use `X-API-Key`.
- SPEC.md §11 separate `run` and `run-sse` endpoints: only `run-sse` is confirmed in official docs. The synchronous `run` endpoint may exist but is not verified. Phase 2 client should use `run-sse` for both run() and runSSE() — run() simply doesn't pass an onEvent callback.

---

## Open Questions

1. **Does a separate synchronous `/run` endpoint exist?**
   - What we know: TinyFish docs mention "synchronous execution" and "SSE streaming" as separate modes. Only `run-sse` is confirmed working in cookbook examples.
   - What's unclear: Whether `/run` is a separate endpoint with a different URL path, or the same endpoint with a different parameter.
   - Recommendation: Implement both `run()` and `runSSE()` as wrappers around `run-sse` (the only verified endpoint). `run()` simply ignores the streaming events and returns the final result. This satisfies INFRA-03 without depending on an unverified endpoint.

2. **What SSE event types exist beyond COMPLETE?**
   - What we know: `{ type: "COMPLETE", status: "COMPLETED", resultJson: {...} }` is confirmed. One cookbook handler also checks `event.type === "ERROR"`.
   - What's unclear: Whether there are intermediate progress events (step-by-step) and their payload shapes.
   - Recommendation: Handle `COMPLETE` and `ERROR` as first-class cases. Log all other event types to console but don't error. Phase 4 (dashboard streaming) can refine intermediate event handling.

3. **TinyFish Playground authentication**
   - What we know: Playground is mentioned as "free" and used for goal template validation. Access via tinyfish.ai.
   - What's unclear: Whether Playground requires a paid account or is publicly accessible. User must verify this to complete CARR-01 success criteria.
   - Recommendation: Flag as a manual prerequisite for Plan 02-03. The developer must access Playground with their API account before validation.

4. **Hartford form structure (for goal template)**
   - What we know: URL is thehartford.com/business-insurance. Form asks for industry, entity type, ZIP, revenue, employee count, years in business, claims history.
   - What's unclear: Exact field labels, select option text (Hartford uses specific industry category names), number of form pages, whether CAPTCHA appears.
   - Recommendation: The goal template (Plan 02-03) should use `browser_profile: "stealth"` for Hartford. The developer must manually test in Playground with Mario's Pizza data and iterate the goal string based on what the agent actually encounters. Budget ~3-5 Playground runs for iteration.

5. **Carrier registry concurrent seed race condition severity**
   - What we know: MongoDB does not have native upsert-many with conflict-safe semantics by default.
   - What's unclear: Whether Next.js development server spawns multiple parallel routes that could both hit seedCarriersIfEmpty simultaneously on first start.
   - Recommendation: Create a unique index on `carriers.id` field during seed. Wrap the insertMany in try/catch ignoring error code 11000 (duplicate key). This is safe and idempotent.

---

## Sources

### Primary (HIGH confidence)
- TinyFish official cookbook README (github.com/tinyfish-io/tinyfish-cookbook) — endpoint URL, auth header, SSE COMPLETE event structure, TypeScript fetch pattern
- TinyFish playbooks.com skill definition (playbooks.com/skills/tinyfish-io/skills/tinyfish-web-agent) — request body fields including optional browser_profile and proxy_config
- SPEC.md §11 TinyFish Integration — client architecture, goal template pattern, credit management, folder structure (NOTE: API URL and auth header in SPEC.md are incorrect per cookbook verification)
- Phase 1 source files — env.ts (TINYFISH_MOCK_MODE already parsed), types/index.ts (CreditLogEntry interface already defined), db/mongodb.ts (getCollection helper ready to use)

### Secondary (MEDIUM confidence)
- TinyFish pricing page (tinyfish.ai/pricing) — step-based pricing tiers confirmed; Pay As You Go = 2 concurrent agents, Standard = 4, Pro = 20
- WebSearch results — COMPLETE event structure with type/status/resultJson confirmed across multiple sources
- loan-decision-copilot README (tinyfish cookbook) — `timeout: 300000` field in request body confirmed

### Tertiary (LOW confidence)
- Separate `run` (synchronous) endpoint — mentioned in official docs overview but no code examples found; treating run() as a wrapper around run-sse
- Intermediate SSE event types beyond COMPLETE — `ERROR` event type mentioned in one cookbook handler but payload structure not confirmed
- Concurrent session limits — Pay As You Go tier has 2 concurrent agents; Pro has 20. Exact behavior when limit is exceeded (queue vs. reject) not documented

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — Phase 1 installed everything needed; no new packages required
- TinyFish API endpoint and auth: MEDIUM — verified via official cookbook and playbooks skill, not official docs page (404'd)
- SSE COMPLETE event structure: HIGH — consistent across multiple independent sources
- Credit tracking architecture: HIGH — MongoDB getCollection pattern from Phase 1 is directly applicable
- Hartford goal template effectiveness: LOW — requires manual Playground validation; cannot be predicted without running it
- Carrier registry auto-seed pattern: HIGH — standard MongoDB patterns, unique index approach is well-established

**Research date:** 2026-02-24
**Valid until:** 2026-03-24 (TinyFish is an active platform; pricing and API may change)
