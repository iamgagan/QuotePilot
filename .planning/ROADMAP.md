# Roadmap: QuotePilot

## Overview

QuotePilot delivers a working agentic insurance quoting engine. The **demo milestone** (Phases 1-6) takes the product from foundation through 3 P0 carriers executing in parallel with real-time SSE streaming on a visual dashboard. The journey starts with project foundation and safety rails (mock mode, credit gates), builds upward through a single carrier end-to-end pipeline, adds a real-time dashboard, and expands to parallel execution across 3 carriers. Each phase delivers a coherent, verifiable capability. The critical architectural corrections (Node.js runtime instead of Edge, waitUntil instead of fire-and-forget, mock mode from day one) are baked into the earliest phases to prevent cascading failures.

**Demo-ready after Phase 6** — 3 carriers streaming in parallel on a live dashboard. Future phases add comparison engine, full carrier coverage, and polish.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

### Demo Milestone (Phases 1-6)
- [x] **Phase 1: Foundation** - Next.js 16 project scaffolding, TypeScript interfaces, MongoDB singleton, environment configuration
- [x] **Phase 2: TinyFish Integration and Safety Rails** - TinyFish client wrapper, mock mode, credit tracking, credit pre-flight gate, Hartford goal template (completed 2026-02-24)
- [x] **Phase 3: Intake Wizard** - 4-step business info form with validation, carrier selection, demo prefill, ZIP-to-state (completed 2026-02-24)
- [ ] **Phase 4: Single Carrier Pipeline** - POST /api/quote with waitUntil, GET endpoint, SSE stream route, Hartford end-to-end working (2/3 plans complete)
- [x] **Phase 5: Real-Time Dashboard** - AgentStatusGrid, StreamingTimeline, useQuoteStream hook, live status updates (completed 2026-02-25)
- [ ] **Phase 6: Parallel Execution and P0 Carriers** - Promise.all fan-out, Hiscox + biBerk templates, retry with backoff, per-carrier timeout

### Future Phases (Post-Demo)
- [ ] **Phase 7: Comparison Engine** - Normalizer with per-carrier field maps, ranker with weighted scoring, QuoteCards, ComparisonMatrix
- [ ] **Phase 8: Full Carrier Coverage** - P1 and P2 carrier goal templates, all 8 carriers producing quotes, Playground validation gate
- [ ] **Phase 9: Demo Polish and Monitoring** - Error states, responsive layout, quote history, shareable URLs, coverage gap detector, credit display, rate limiting

## Phase Details

### Phase 1: Foundation
**Goal**: A deployable Next.js 16 project exists with TypeScript types, MongoDB connection, and environment configuration -- the skeleton every subsequent phase builds on
**Depends on**: Nothing (first phase)
**Requirements**: INFRA-01, INFRA-02, INFRA-06, INFRA-07
**Success Criteria** (what must be TRUE):
  1. Running `npm run dev` starts the application without errors and displays a landing page
  2. MongoDB connection singleton successfully connects to Atlas M0 and can read/write a test document
  3. All TypeScript interfaces (BusinessProfile, QuoteRun, CarrierResult, NormalizedQuote) compile and are importable from `src/types/`
  4. Environment variables (TINYFISH_API_KEY, MONGODB_URI) load correctly from .env.local
**Plans**: 3 plans

Plans:
- [x] 01-01-PLAN.md — Next.js 16 project scaffolding with Tailwind v4 upgrade and shadcn/ui initialization
- [x] 01-02-PLAN.md — TypeScript interfaces (all domain types with nullable numerics) and MongoDB connection singleton
- [x] 01-03-PLAN.md — Centralized environment configuration, .env files, and landing page shell

### Phase 2: TinyFish Integration and Safety Rails
**Goal**: TinyFish client wrapper works in both live and mock modes, credit consumption is tracked and gated, and the Hartford goal template is validated in Playground
**Depends on**: Phase 1
**Requirements**: INFRA-03, INFRA-08, ORCH-09, ORCH-10, CARR-01
**Success Criteria** (what must be TRUE):
  1. With TINYFISH_MOCK_MODE=true, the TinyFish client returns fixture data without making any API calls
  2. With TINYFISH_MOCK_MODE=false, the TinyFish client successfully calls the TinyFish API using X-API-Key header authentication
  3. Every TinyFish API call is logged to the creditLog collection with quoteRunId, carrierId, creditsUsed, and timestamp
  4. A quote run request is rejected when the remaining credit budget is insufficient (credit pre-flight gate)
  5. Hartford goal template produces a valid quote extraction when run manually in TinyFish Playground with Mario's Pizza test data
**Plans**: 4 plans

Plans:
- [x] 02-01-PLAN.md — TinyFish client wrapper with run()/runSSE(), SSE stream parser, mock mode with fixtures and delay
- [x] 02-02-PLAN.md — Credit tracking TDD: logCredit, getCreditSummary, checkPreflightBudget with unit tests
- [x] 02-03-PLAN.md — Carrier registry with auto-seed, Hartford goal template, Hartford normalizer, and stubs for 7 carriers
- [x] 02-04-PLAN.md — Integration verification, env file updates, and Hartford Playground validation checkpoint

### Phase 3: Intake Wizard
**Goal**: Users can enter their business information through a guided 4-step wizard that validates input and lets them select carriers
**Depends on**: Phase 1
**Requirements**: INTAKE-01, INTAKE-02, INTAKE-03, INTAKE-04, INTAKE-05, INTAKE-06, INTAKE-07, INTAKE-08, INTAKE-09
**Success Criteria** (what must be TRUE):
  1. User can navigate through all 4 wizard steps (basics, details, coverage types, carrier selection) using Next/Back buttons
  2. Entering a ZIP code auto-fills the state field on blur
  3. Submitting the form with invalid data shows inline field-specific error messages (not a generic alert)
  4. Clicking the "Demo Prefill" button populates every field with Mario's Pizza LLC test data in one click
  5. User can see carrier difficulty and estimated steps for each carrier before selecting them
**Plans**: 3 plans

Plans:
- [x] 03-01-PLAN.md — Install deps, Zod schema, constants, WizardShell + Stepper + page route with slide transitions
- [x] 03-02-PLAN.md — Steps 1-2: business basics (name, industry combobox, ZIP auto-fill, entity type) and business details (revenue formatting, employees, years, claims)
- [x] 03-03-PLAN.md — Steps 3-4: coverage type toggle cards, carrier picker grid with difficulty badges + Select All/Deselect All, demo prefill, end-to-end verification checkpoint

### Phase 4: Single Carrier Pipeline
**Goal**: The full quote pipeline works end-to-end for one carrier -- user submits the form, the API dispatches Hartford via waitUntil, results stream back via SSE, and persist in MongoDB
**Depends on**: Phase 2, Phase 3
**Requirements**: ORCH-01, ORCH-02, ORCH-03, ORCH-12, STRM-01, STRM-02, STRM-03, STRM-04
**Success Criteria** (what must be TRUE):
  1. POST /api/quote returns a quoteRunId immediately (HTTP 201) while the Hartford agent continues executing in the background via waitUntil()
  2. GET /api/quote/[id]/stream delivers SSE events showing carrier status transitions (queued -> running -> extracting -> completed)
  3. SSE route uses Node.js runtime with maxDuration=300 and includes X-Accel-Buffering: no header
  4. Quote results are persisted in MongoDB and the dashboard displays correct data after a full page refresh
  5. Per-carrier status tracks through queued, running, extracting, and completed/failed states in the database
**Plans**: 3 plans

Plans:
- [x] 04-01-PLAN.md — POST /api/quote with after() background dispatch, GET /api/quote/[id], WizardShell submission wiring
- [x] 04-02-PLAN.md — SSE stream route (Node.js runtime, MongoDB polling, keepalive, X-Accel-Buffering) + useQuoteStream hook
- [ ] 04-03-PLAN.md — Results page /quote/[id] with CarrierStatusCard, QuoteResultCard, business summary, and end-to-end verification

### Phase 5: Real-Time Dashboard
**Goal**: Users watch live agent progress on a visual dashboard with an animated status grid, streaming event timeline, and clear completion signal
**Depends on**: Phase 4
**Requirements**: ORCH-06, STRM-05, STRM-06, STRM-07
**Success Criteria** (what must be TRUE):
  1. AgentStatusGrid displays an animated 8-cell grid where each cell shows the carrier name and live status (queued/running/extracting/completed/failed)
  2. StreamingTimeline shows a real-time event log with timestamps as agent events arrive via SSE
  3. The dashboard shows a clear "all agents complete" signal (visual indicator + text) when the quote run finishes
  4. Per-carrier elapsed time is visible on the dashboard during and after the run
  5. If SSE connection drops and reconnects, the useQuoteStream hook re-syncs from current MongoDB state without duplicating events
**Plans**: 3 plans

Plans:
- [x] 05-01: useQuoteStream hook -- EventSource wrapper, SSE event parsing, React state management
- [x] 05-02: AgentStatusGrid, AgentStatusCell, CompletionBanner, StreamingTimeline dashboard components
- [x] 05-03: Compose components into QuoteResultsView -- integrate AgentStatusGrid, StreamingTimeline, CompletionBanner into the results page

### Phase 6: Parallel Execution and P0 Carriers
**Goal**: Three P0 carriers (Hartford, Hiscox, biBerk) execute simultaneously with retry logic, per-carrier timeouts, and the dashboard shows all three progressing in real time
**Depends on**: Phase 5
**Requirements**: ORCH-04, ORCH-11, CARR-02, CARR-03, CARR-09
**Success Criteria** (what must be TRUE):
  1. Submitting a quote with all 3 P0 carriers selected dispatches all 3 agents simultaneously -- dashboard shows 3 carriers running in parallel
  2. A carrier agent that fails on the first attempt retries with exponential backoff up to 3 times before marking as failed
  3. A carrier agent that exceeds 5 minutes is marked as failed with a TIMEOUT error
  4. Hiscox and biBerk goal templates produce valid quote extractions when run in TinyFish Playground with Mario's Pizza test data
  5. All goal templates used in live API calls have been validated in TinyFish Playground first (Playground validation gate)
**Plans**: 3 plans

Plans:
- [ ] 06-01-PLAN.md — Parallel execution engine: Promise.allSettled fan-out, runCarrierWithRetry (3 retries, exponential backoff), staggered mock delays, SSE retryCount propagation
- [ ] 06-02-PLAN.md — Hiscox + biBerk goal templates and normalizers with unit tests
- [ ] 06-03-PLAN.md — 8-slot AgentStatusGrid with Coming Soon cells, retry badge, animated quote cards, end-to-end mock verification

### Phase 7: Comparison Engine
**Goal**: Carrier quotes are normalized into a unified schema, ranked by a weighted composite score, and displayed in interactive QuoteCards and a sortable ComparisonMatrix
**Depends on**: Phase 6
**Requirements**: COMP-01, COMP-02, COMP-03, COMP-04, COMP-05, COMP-06, COMP-08, COMP-09, COMP-11
**Success Criteria** (what must be TRUE):
  1. Raw carrier JSON responses are normalized into a unified NormalizedQuote schema with monthlyPremium, annualPremium, limits, deductible, and coverages
  2. ComparisonMatrix displays a sortable side-by-side table of all completed quotes with carrier name and logo on each row
  3. Ranker produces a weighted composite score (price 40%, coverage 30%, deductible 15%, reputation 15%) and the top-ranked quote displays a "Best Value" badge
  4. QuoteCards slide in as each agent completes, showing premium, coverage, and deductible with plain-language labels
  5. Quotes with partially extracted data display a "partial" badge rather than being hidden
**Plans**: TBD

Plans:
- [ ] 07-01: Normalizer -- per-carrier field maps, defensive extractNumber(), NormalizedQuote with nullable fields
- [ ] 07-02: Ranker -- weighted composite scoring, "Best Value" badge logic, locked weights
- [ ] 07-03: QuoteCards component -- slide-in animation, premium/coverage/deductible display, carrier branding, partial badge
- [ ] 07-04: ComparisonMatrix component -- sortable table, progressive build as quotes arrive, plain-language coverage labels

### Phase 8: Full Carrier Coverage
**Goal**: All 8 carriers have working goal templates and field maps, expanding QuotePilot from 3-carrier to full 8-carrier comparison
**Depends on**: Phase 7
**Requirements**: INFRA-04, CARR-04, CARR-05, CARR-06, CARR-07, CARR-08, CARR-09
**Success Criteria** (what must be TRUE):
  1. Next Insurance, Thimble, and Simply Business (P1) goal templates produce valid quote extractions in TinyFish Playground with Mario's Pizza test data
  2. Progressive and CoverWallet (P2) goal templates produce valid quote extractions in TinyFish Playground with Mario's Pizza test data. **Fallback: If a P2 carrier fails Playground validation after 3 attempts, it is removed from the carrier picker and marked as "Coming Soon" — this is not a phase blocker.**
  3. A full 8-carrier quote run completes with the majority of carriers returning normalized quotes displayed in the ComparisonMatrix
  4. Each new carrier has a corresponding field map entry in the normalizer that correctly maps its response format
  5. All goal templates used in live API calls have been validated in TinyFish Playground first (Playground validation gate per CARR-09)
**Plans**: TBD

Plans:
- [ ] 08-01: P1 carrier templates -- Next Insurance, Thimble, Simply Business goal templates and field maps
- [ ] 08-02: P2 carrier templates -- Progressive, CoverWallet goal templates and field maps
- [ ] 08-03: Full 8-carrier integration testing and field map refinement

### Phase 9: Demo Polish and Monitoring
**Goal**: The application is demo-ready with polished error handling, mobile responsiveness, quote history, shareable URLs, credit visibility, and rate limiting
**Depends on**: Phase 8
**Requirements**: ORCH-05, ORCH-07, ORCH-08, COMP-07, COMP-10, COMP-12, COMP-13
**Success Criteria** (what must be TRUE):
  1. User can manually retry a failed carrier from the dashboard and the carrier re-executes
  2. Landing page shows the last 5 quote runs, and each quote run has a unique shareable URL at /quote/[id] accessible by anyone with the link
  3. Credit burn rate (used/total) is visible in the UI, and per-quote-run credit consumption is tracked in the creditLog
  4. Coverage gap detector highlights where carriers differ significantly in inclusions/exclusions on the ComparisonMatrix
  5. All dashboard and comparison components render correctly on mobile viewports (responsive layout verified)
**Plans**: TBD

Plans:
- [ ] 09-01: Error recovery -- per-carrier retry from dashboard, actionable error states, skeleton loaders
- [ ] 09-02: Quote history and shareable URLs -- landing page recent runs, /quote/[id] public access
- [ ] 09-03: Credit display, coverage gap detector, and rate limiting
- [ ] 09-04: Mobile responsive polish and demo-day verification
- [ ] 09-05: Deploy to Vercel production with custom domain and environment variables
- [ ] 09-06: Record 90-second demo video with Mario's Pizza -- 8 agents firing, comparison building live -- for X post and accelerator application

## Progress

**Execution Order (Demo Milestone):**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5 -> 6

Note: Phases 2 and 3 can execute in parallel (independent dependencies on Phase 1).

**Demo Milestone**
| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 3/3 | Complete    | 2026-02-24 |
| 2. TinyFish Integration and Safety Rails | 4/4 | Complete    | 2026-02-24 |
| 3. Intake Wizard | 3/3 | Complete    | 2026-02-24 |
| 4. Single Carrier Pipeline | 2/3 | In Progress | - |
| 5. Real-Time Dashboard | 3/3 | Complete    | 2026-02-25 |
| 6. Parallel Execution and P0 Carriers | 0/3 | Not started | - |

**Future Phases (Post-Demo)**
| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 7. Comparison Engine | 0/4 | Not started | - |
| 8. Full Carrier Coverage | 0/3 | Not started | - |
| 9. Demo Polish and Monitoring | 0/6 | Not started | - |
