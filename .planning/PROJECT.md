# QuotePilot

## What This Is

An agentic commercial insurance quoting engine that orchestrates TinyFish Web Agents to simultaneously navigate 8 public insurance carrier quote pages, fill in business information, and extract real premium quotes — displaying results on a live comparison dashboard. Built for small business owners who need GL insurance quotes but don't have time to fill out 8 forms. No broker credentials, no auth, anonymous single-user.

## Core Value

A small business owner enters their info once and watches real insurance quotes stream in from multiple carriers simultaneously, culminating in a side-by-side comparison they can actually understand.

## Requirements

### Validated

<!-- Shipped and confirmed valuable. -->

(None yet — ship to validate)

### Active

<!-- Current scope. Building toward these. -->

- [ ] Business info intake via 4-step wizard (basics, details, coverage types, carrier selection)
- [ ] TinyFish goal templates for 8 carriers (Hartford, Hiscox, biBerk, Next Insurance, Thimble, Progressive, Simply Business, CoverWallet)
- [ ] Parallel carrier execution via Promise.all (fire-and-forget, non-blocking)
- [ ] SSE streaming for real-time agent progress updates to dashboard
- [ ] Live quote dashboard with AgentStatusGrid, QuoteCards, ComparisonMatrix, StreamingTimeline
- [ ] Data normalization of varied carrier responses into unified NormalizedQuote schema
- [ ] Weighted ranking algorithm (price 40%, coverage 30%, deductible 15%, reputation 15%)
- [ ] MongoDB persistence for quote runs, carrier results, and business profiles
- [ ] TinyFish credit tracking and budget management (17,500 credits)
- [ ] Error handling with retry logic and graceful failure states per carrier

### Out of Scope

<!-- Explicit boundaries. Includes reasoning to prevent re-adding. -->

- Authentication / user accounts — Phase 1 is anonymous single-user; auth is a future phase after demo
- Broker credentials or carrier partnerships — uses public quote pages only
- Mobile native app — web-first, responsive design sufficient
- Payment processing — no monetization in demo phase
- Real-time chat / support — not needed for demo
- Quote binding / policy purchase — QuotePilot compares quotes, doesn't sell policies

## Context

- **Purpose:** Accelerator demo day showcase — the "wow" is live quotes streaming in from real carrier sites, culminating in a comparison matrix
- **Dual goal:** Compelling demo AND viable path to real product launch
- **TinyFish API:** 17,500 credits allocated. Use Playground (free) for goal template iteration before consuming API credits
- **Zero infrastructure cost:** Vercel free tier + MongoDB Atlas free tier + pre-allocated TinyFish credits = $0/month
- **Existing artifacts:** `SPEC.md` contains full product + engineering specification; `QuotePilot_Architecture_Blueprint.docx` is the original blueprint
- **Test business:** Mario's Pizza LLC (Restaurant, NYC 10001, $500K revenue, 8 employees, 3 years, no claims) — works on all 8 carriers
- **Goal templates are the IP moat:** Each carrier's form is different; natural language goal templates require iterative refinement per carrier

## Constraints

- **Tech stack:** Next.js 16 (App Router), TypeScript, Tailwind CSS v4 + shadcn/ui, TinyFish API, MongoDB Atlas, Vercel — decided and documented in SPEC.md
- **Budget:** $0/month infrastructure. 17,500 TinyFish credits total (7,900 for dev, 9,600 reserve)
- **Hosting:** Vercel free tier — SSE routes use Node.js runtime with maxDuration=300 + Fluid Compute (NOT Edge Runtime — incompatible with MongoDB driver)
- **No auth:** Phase 1 is single-user anonymous. Data model includes userId field (null) for future auth support
- **Carriers:** 8 public quote pages. P0: Hartford, Hiscox, biBerk. P1: Next Insurance, Thimble, Simply Business. P2: Progressive, CoverWallet

## Key Decisions

<!-- Decisions that constrain future work. Add throughout project lifecycle. -->

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| TinyFish over Puppeteer/Playwright | TinyFish handles proxies, CAPTCHAs, stealth, browser infra — we just send goals | — Pending |
| MongoDB over PostgreSQL | Carrier responses are unpredictable JSON — schemaless storage avoids migration pain | — Pending |
| SSE over WebSocket | One-way streaming is sufficient, works with Edge Runtime, no socket server needed | — Pending |
| Node.js runtime + Fluid Compute for SSE route | Edge Runtime incompatible with MongoDB driver; Fluid Compute provides 300s duration on Hobby plan | — Pending |
| No auth in Phase 1 | Avoid premature complexity; demo doesn't need user accounts | — Pending |
| Embedded CarrierResults in QuoteRun | Always accessed together; avoids joins in MongoDB | — Pending |

---
*Last updated: 2026-02-23 after initialization*
