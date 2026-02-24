# Feature Research

**Domain:** Agentic commercial insurance quoting comparison platform
**Researched:** 2026-02-23
**Confidence:** MEDIUM — core insurance UX patterns are well-established; agentic dashboard patterns are emerging (2025-2026 sources), so specific recommendations carry some uncertainty

---

## Feature Landscape

This document covers two intertwined feature spaces for QuotePilot:

1. **Insurance quoting comparison platform features** — what users expect from a multi-carrier quoting tool (intake, comparison, results)
2. **Agentic automation dashboard features** — what users expect when watching AI agents do work in real-time (progress, status, timeline, error handling)

Both spaces have meaningful table stakes and genuine differentiators.

---

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete or broken.

#### User-Facing / Intake Side

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Single-page or wizard intake form | Every quoting tool (Hiscox, Next Insurance, biBerk) uses a guided form. Users don't expect to fill out 8 separate forms. | MEDIUM | 4-step wizard already specified: basics → details → coverage → carriers. Inline validation is non-negotiable. |
| ZIP-to-state auto-fill | All modern forms do this. Missing it signals low quality. | LOW | Derive state from ZIP on blur. API or static lookup table. |
| Progress indicator during quote run | Users expect visual feedback that something is happening. A blank screen = perceived hang. | LOW | At minimum a spinner. QuotePilot's AgentStatusGrid exceeds this. |
| Error messages that are actionable | "Something went wrong" is not acceptable. Users need to know which carrier failed and why (or at least what to do next). | MEDIUM | Per-carrier error states with "Retry" CTA. Already in SPEC. |
| Results that can be understood without insurance expertise | Plain-language coverage descriptions (e.g., "covers injuries to customers on your property"). Competitors fail at this — pure jargon confuses users. | MEDIUM | "Included coverages" array in NormalizedQuote enables this. Needs plain-English field labels in UI. |
| Side-by-side price comparison | The core value. Users will abandon if they have to mentally compare across separate screens. | MEDIUM | ComparisonMatrix in SPEC covers this. Sortable by premium is the minimum. |
| Carrier name and branding visible | Users need to recognize which carrier they're looking at. Anonymous "Carrier A" results are distrusted. | LOW | Carrier logos + names on each card. Already in Milestone 4 tasks. |
| Mobile-responsive layout | Most SMB owners check things on their phone. A desktop-only result page loses a significant segment. | MEDIUM | Grid and table must reflow. Already in Milestone 4. |
| Feedback when all agents are done | Users need a clear "complete" signal. Without it they wait indefinitely or refresh. | LOW | `complete` SSE event triggers final state. Already designed. |
| Graceful handling of partial results | Some carriers will fail. The platform must still show results from the ones that succeeded — not show zero results. | MEDIUM | `partial` QuoteRunStatus already exists. UI must explain failed carriers without hiding successful ones. |

#### Automation / Agent Orchestration Side

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Parallel carrier execution | Sequential execution is unacceptably slow (8 carriers x 90 seconds = 12 minutes). Users expect parallelism. | MEDIUM | `Promise.all` dispatch already designed. Fire-and-forget pattern is correct. |
| Per-carrier status tracking | Users watching the dashboard expect to know which agents are working and which are done. Not a nice-to-have — absence makes the product feel like a black box. | MEDIUM | `queued → running → extracting → completed/failed` states already specified. |
| Retry logic on failure | Transient agent failures (network blips, form quirks) are inevitable. An agent that fails immediately without retrying loses user trust. | MEDIUM | `withRetry()` pattern with exponential backoff already in SPEC. Max 3 attempts. |
| Credit/resource consumption tracking | Any time a resource is consumed (TinyFish credits), the system must track it. Running out of budget mid-demo is a critical failure. | LOW | `creditLog` collection + `credits.ts` module already designed. |
| Data normalization across carriers | Each carrier returns different field names, formats, and structures. Without normalization, comparison is impossible. | HIGH | `normalizer.ts` with `fieldMap` per carrier. This is foundational — blocks the comparison features. |
| Persistence of results | Quote results must survive page refresh. If a user refreshes mid-run, they should reconnect to the live run — not lose everything. | MEDIUM | QuoteRun in MongoDB with embedded CarrierResults. SSE reconnection via EventSource built-in. |

---

### Differentiators (Competitive Advantage)

Features that set the product apart. Not required by user expectations, but create genuine competitive moat or demo impact.

#### User-Facing Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Live streaming timeline (event log) | Transforms a wait into a show. Watching "Hartford agent: Filling business information (step 2/5)..." builds trust and creates the demo's "wow" moment. No existing SMB insurance aggregator does this. | MEDIUM | StreamingTimeline component. Already in SPEC. Critical for demo day. |
| Animated agent progress grid | Visual grid showing 8 carriers simultaneously — some running, some done, some failed — is visually compelling and communicates parallelism instantly. No existing aggregator shows this live. | MEDIUM | AgentStatusGrid with real-time status updates via SSE. Already designed. |
| Weighted ranking with score explanation | Most comparison tools sort by price only. Showing a composite score (price 40%, coverage 30%, deductible 15%, reputation 15%) with a "why" explanation adds analytical credibility. | MEDIUM | `ranker.ts` already specified. Adding score explanation tooltip is LOW complexity. |
| "Best Value" badge on winner | Saves users from having to interpret the matrix. Simple but effective trust signal. | LOW | Flag on QuoteCard + highlighted row in ComparisonMatrix. Already in SPEC. |
| Quote run history (recent runs on landing page) | Shows returning users their previous runs. Demonstrates data persistence and makes the platform feel like a tool, not a one-shot form. | LOW | `RecentQuotesList` on landing page. Already in SPEC. |
| Carrier difficulty metadata exposed | Showing users "Hartford: medium difficulty, 5-7 steps" sets expectations and builds transparency. No aggregator currently surfaces this. | LOW | `difficulty` and `estimatedSteps` fields already in carrier registry. |
| SSE-based real-time updates without WebSocket infrastructure | Technical differentiator from a cost/complexity standpoint. Enables unlimited concurrent runs on Vercel free tier. Users don't see this, but it enables the live experience at $0/month. | MEDIUM | Already designed via Edge Runtime SSE. |
| Natural language goal templates as IP moat | Each carrier's form quirks are encoded in a goal template. These templates are hard to replicate without the same iterative effort. The better the templates, the higher the carrier success rate — a compounding advantage. | HIGH | Per-carrier goal files in `src/lib/tinyfish/goals/`. Iterative refinement via Playground is the correct workflow. |

#### Automation / Agent Orchestration Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Per-carrier elapsed time display | Shows users how long each agent has been running. Creates urgency/anticipation for slow carriers. Sets expectation for completion. | LOW | Add `startedAt` elapsed timer to AgentStatusGrid cards. |
| Partial data acceptance with "partial" badge | When an agent extracts the premium but misses the deductible, show the quote with a "partial data" badge rather than treating it as a failure. More data is always better than less. | MEDIUM | `partial` CarrierResultStatus needed. Not fully specified in SPEC — needs attention. |
| Manual retry button per carrier | Letting users initiate a retry on a failed carrier gives them agency over the process. Transforms a failure from "loss" into "user-controlled retry." | MEDIUM | "Retry" button on failed AgentStatusGrid card. Referenced in SPEC error handling table but implementation detail is underspecified. |
| Credit burn rate display | Show users "3,200 of 17,500 credits used" in real-time. Builds trust and allows budget management. | LOW | Aggregate from `creditLog`. Already planned but not surfaced in UI spec. |

---

### Anti-Features (Commonly Requested, Often Problematic)

Features to explicitly NOT build.

| Anti-Feature | Why Requested | Why Problematic | Alternative |
|--------------|---------------|-----------------|-------------|
| Lead generation / broker referral | Monetization pressure. Selling leads is how most aggregators (QuoteWizard, EverQuote) make money. | Destroys user trust immediately. Users are trying to avoid brokers calling them. This is the explicit pain point Maria Chen has. QuotePilot's value is broker-free comparison. | Keep the model clean. Monetize through future subscription (broker dashboard SaaS) not lead gen. |
| Real-time chat / human support | Seems like a good trust signal. Users expect support. | Adds operational cost, complexity, and scope. Demo phase doesn't need it. Existing carriers already have support for users who want to call. | Clear "Contact carrier directly" links on each QuoteCard. |
| Policy purchase / quote binding | "Why not let users buy directly?" Natural product extension ask. | Requires carrier partnerships, broker licensing, regulatory compliance across 50 states. Not achievable in Phase 1. Could invalidate the public-form approach if carriers restrict it. | Show "View on carrier's site" CTA. Direct link to carrier page is sufficient and legally safe. |
| User accounts / authentication | Personalization, history, return visits. | Premature complexity. Adds auth, session management, email flows, password reset. Demo phase is single-user anonymous. Data model already has `userId: null` placeholder for future auth. | Anonymous quote runs with shareable URL. Users bookmark the result URL. |
| Quote comparison email / PDF export | "Users want to save their comparison." Natural ask. | Adds email infrastructure (Resend, SendGrid), PDF generation (Puppeteer or pdf-lib), GDPR/data handling concerns. | Share link pattern — the `/quote/[id]` URL is persistent and shareable. Users can bookmark or send the link. |
| Coverage recommendations engine | "Tell me which policy I should buy." Feels like valuable AI feature. | Requires licensed insurance advice. In most states, recommending a specific policy without a broker license is illegal. | Show ranked score with neutral language ("highest composite score") not "we recommend." Never say "buy this one." |
| Real-time everything via WebSocket | "WebSocket is more powerful than SSE." Technically true. | Server-to-client is one-directional; WebSocket adds infrastructure cost, complexity, and doesn't work well on Edge Runtime. For this use case, SSE is the correct choice. | SSE via Edge Runtime. Already decided. |
| Carrier credential storage / login automation | "Some carriers need accounts to get better quotes." | Storing credentials is a security liability and terms-of-service violation for carriers. Not viable. | Public quote pages only. This is a core constraint. |
| Mobile native app | Reach more users, push notifications. | Separate codebase, app store review cycles, maintenance overhead. For a demo, web-first with responsive design is sufficient. | Responsive web. Already in scope. |

---

## Feature Dependencies

```
[Business Info Intake Form]
    └──requires──> [Form Validation]
    └──requires──> [Carrier Selection UI]
                       └──requires──> [Carrier Registry]

[Quote Run Initiation (POST /api/quote)]
    └──requires──> [Business Info Intake Form]
    └──requires──> [MongoDB QuoteRun persistence]
    └──requires──> [TinyFish Client]
                       └──requires──> [Goal Templates (per carrier)]

[Parallel Execution Engine]
    └──requires──> [TinyFish Client]
    └──requires──> [Quote Run Initiation]

[SSE Stream (/api/quote/[id]/stream)]
    └──requires──> [MongoDB QuoteRun persistence]
    └──requires──> [Edge Runtime config]

[Live Dashboard]
    └──requires──> [SSE Stream]
    └──requires──> [useQuoteStream hook]
    └──requires──> [AgentStatusGrid component]

[QuoteCards]
    └──requires──> [Data Normalization (normalizer.ts)]
                       └──requires──> [Raw carrier JSON from TinyFish]

[ComparisonMatrix]
    └──requires──> [Data Normalization]
    └──requires──> [Ranking Algorithm (ranker.ts)]
                       └──requires──> [Multiple completed NormalizedQuotes]

[StreamingTimeline]
    └──requires──> [SSE Stream]

["Best Value" badge]
    └──requires──> [Ranking Algorithm]

[Retry button per carrier]
    └──requires──> [Per-carrier status tracking]
    └──requires──> [Retry logic (withRetry)]

[Credit display]
    └──requires──> [CreditLog collection]
    └──requires──> [credits.ts]

[Partial data badge]
    └──requires──> [Normalizer detecting missing fields]
    └──requires──> [NormalizedQuote schema accepting optional fields]
```

### Dependency Notes

- **Goal Templates block everything**: Without working goal templates, no agent can navigate a carrier form. P0 carriers (Hartford, Hiscox, biBerk) must have refined templates before Milestone 2 can proceed.
- **Normalizer blocks comparison**: ComparisonMatrix and QuoteCards cannot render until `normalizer.ts` maps raw carrier responses to `NormalizedQuote`. This is a high-complexity blocker.
- **Ranker depends on multiple quotes**: The ranking algorithm only produces meaningful output when 2+ quotes exist. It can't be meaningfully tested on a single carrier run.
- **Edge Runtime enables the live experience**: Without Edge Runtime on the SSE route, Vercel's 10s serverless timeout kills the streaming connection before agents complete. Everything live depends on this config.
- **SSE stream depends on MongoDB polling**: The stream route polls MongoDB at 1-second intervals. This means the MongoDB write (carrier result save) must happen before the SSE client sees the update. Write performance matters.

---

## MVP Definition

### Launch With (v1 — Milestone 1-2)

Minimum viable product to validate the core concept: does the agentic quoting approach work?

- [x] **4-step intake wizard** — Without this, there's no input. Must include all BusinessProfile fields and carrier selection.
- [x] **Single carrier (Hartford) end-to-end** — Prove the full loop: form → TinyFish → quote → display. Derisk before scaling.
- [x] **AgentStatusGrid with live status** — The "wow factor" requires real-time status. Even for 1 carrier.
- [x] **Basic QuoteCard display** — Show the extracted quote. Even unstyled output validates the extraction works.
- [x] **MongoDB persistence** — Results must survive page refresh. Required for SSE polling pattern.
- [x] **SSE streaming via Edge Runtime** — Without this, the live experience collapses to a polling refresh.

### Add After Validation (v1.x — Milestone 3)

Features to add once 3-carrier parallel execution is proven.

- [ ] **Data normalization (normalizer.ts)** — Trigger: when 3+ carriers are running and responses differ in structure. Required before ComparisonMatrix can work.
- [ ] **Ranking algorithm (ranker.ts)** — Trigger: when normalizer is working and 2+ quotes exist. "Best Value" badge depends on this.
- [ ] **ComparisonMatrix** — Trigger: when normalizer + ranker are in place.
- [ ] **Full 8-carrier goal templates** — Trigger: P0 carriers working, expand to P1 (Next, Thimble, Simply Business), then P2 (Progressive, CoverWallet).
- [ ] **Per-carrier retry button** — Trigger: when you observe agent failures in testing. Reduces manual re-run friction.

### Future Consideration (v2+)

Features to defer until product-market fit is established.

- [ ] **User authentication (NextAuth)** — Defer until demo validates user return interest. Data model is already forward-compatible.
- [ ] **Quote history dashboard** — Defer until auth exists. Anonymous history is low-value; user-scoped history is high-value.
- [ ] **NPS / post-quote survey** — Defer until real users. Vanity metric during demo.
- [ ] **Additional coverage types (Workers' Comp, Cyber)** — GL is the core. Expand coverage types after carriers are reliable.
- [ ] **Coverage recommendation engine** — Requires legal review of insurance advice regulations per state. Do not ship without legal counsel.
- [ ] **Mobile native app** — Defer indefinitely unless web-first responsive proves insufficient.

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| 4-step intake wizard | HIGH | MEDIUM | P1 |
| TinyFish goal templates (P0 carriers) | HIGH | HIGH | P1 |
| Parallel execution (Promise.all) | HIGH | MEDIUM | P1 |
| SSE streaming + Edge Runtime | HIGH | MEDIUM | P1 |
| AgentStatusGrid (live status) | HIGH | MEDIUM | P1 |
| MongoDB persistence | HIGH | LOW | P1 |
| Data normalization | HIGH | HIGH | P1 |
| QuoteCard display | HIGH | MEDIUM | P1 |
| Retry logic (withRetry) | HIGH | LOW | P1 |
| ComparisonMatrix (sortable) | HIGH | MEDIUM | P2 |
| Ranking algorithm | MEDIUM | MEDIUM | P2 |
| StreamingTimeline (event log) | HIGH | MEDIUM | P2 |
| "Best Value" badge | MEDIUM | LOW | P2 |
| Carrier logos + branding | MEDIUM | LOW | P2 |
| Goal templates (P1-P2 carriers) | HIGH | HIGH | P2 |
| Error states per component | MEDIUM | MEDIUM | P2 |
| Credit tracking display | LOW | LOW | P2 |
| Per-carrier retry button | MEDIUM | MEDIUM | P2 |
| Partial data badge | LOW | LOW | P3 |
| Quote run history (landing page) | LOW | LOW | P3 |
| Mobile responsive polish | MEDIUM | MEDIUM | P3 |
| User authentication | MEDIUM | HIGH | P3 |

**Priority key:**
- P1: Must have for Milestone 1-2. Blocks demo if missing.
- P2: Should have for Milestone 3-4. Required for full demo impact.
- P3: Nice to have. Post-demo or v2.

---

## Competitor Feature Analysis

| Feature | Traditional Aggregators (QuoteWizard, EverQuote) | Digital-First Carriers (Next Insurance, Hiscox, biBerk) | Our Approach (QuotePilot) |
|---------|--------------------------------------------------|--------------------------------------------------------|--------------------------|
| Multi-carrier comparison | YES — but via lead gen / broker referral. User gets called. | NO — single carrier only. | YES — real quotes from 8 carriers in one session. No lead gen. |
| Real-time agent progress | NO — form submitted, wait for email. | NO — instant quote from single carrier, no progress needed. | YES — live streaming timeline shows agent activity per carrier. Unique in this space. |
| Quote normalization | PARTIAL — generic categories, not detailed. | NO — each carrier shows their own format. | YES — unified NormalizedQuote schema: monthly premium, limits, deductible, inclusions in one view. |
| Time to comparison | DAYS — broker calls, gathers quotes manually. | MINUTES — single carrier instant. | MINUTES — 8 carriers in parallel. Same time as 1. |
| Broker involvement | YES — required. Commissions baked in. | NO — direct to carrier. | NO — uses public pages. No broker, no commission. |
| Form steps required from user | 1 long form (leads shared) | 1 form per carrier (user does it) | 1 form total (agents do the rest) |
| Weighted ranking | NO | NO | YES — composite score with price, coverage, deductible, reputation weights. |
| Intake UX quality | Low — generic lead-gen forms. | Medium — carrier-specific, well-designed but single-carrier. | High — purpose-built 4-step wizard with all fields pre-designed for insurance context. |
| Persistence / history | NO (or email-gated) | YES — policy dashboard in carrier account. | YES — MongoDB persistence, shareable URL, landing page history. |
| Transparency of automation | N/A | N/A | HIGH — StreamingTimeline shows exactly what each agent is doing. |

---

## Sources

- Competitor platforms analyzed: Next Insurance / Ergo Next, Hiscox, biBerk, CoverWallet, Embroker, QuoteWizard, EverQuote, The Zebra
- [Best Insurance Quoting Tools 2026 — Agency Height](https://www.agencyheight.com/best-insurance-quoting-tools/) — MEDIUM confidence (WebSearch + WebFetch verified)
- [Agentic Dashboards 2026: Features, Architecture & Tools — Ampcome](https://www.ampcome.com/post/agentic-dashboards-2026-what-they-are-how-they-work-architecture-real-examples) — MEDIUM confidence
- [Rethinking UX for Agentic Workflows — Daito Design](https://www.daitodesign.com/blog/agentic-patterns) — MEDIUM confidence
- [Top 7 Insurance Quoting Software Solutions for Agents 2025 — Netguru](https://www.netguru.com/blog/insurance-quoting-software) — MEDIUM confidence
- [AI-Powered Commercial Insurance Quote Comparison — Patra](https://www.patracorp.com/insurance-outsourcing-services/insurance-quote-comparison/) — MEDIUM confidence
- [Production-Grade Agentic Apps with AG-UI: Real-Time Streaming Guide 2026 — DataDrivenInvestor](https://medium.datadriveninvestor.com/production-grade-agentic-apps-with-ag-ui-real-time-streaming-guide-2026-5331c452684a) — LOW confidence (single source, training data alignment)
- [CoverWallet Alternative — Embroker](https://www.embroker.com/blog/coverwallet-or-embroker/) — MEDIUM confidence
- [Next Insurance vs Embroker — insura.ai](https://insura.ai/articles/next-insurance-vs-embroker-comparative-guide) — LOW confidence (third-party analysis)
- [Dark patterns in insurance — EIOPA](https://www.eiopa.europa.eu/tools-and-data/behavioural-insights-insurance-and-pensions-supervision/dark-patterns-insurance-practices-exploit-consumer-biases_en) — HIGH confidence (regulatory body)
- SPEC.md and PROJECT.md (primary project context) — HIGH confidence

---

*Feature research for: Agentic commercial insurance quoting comparison platform*
*Researched: 2026-02-23*
