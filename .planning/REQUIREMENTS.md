# Requirements: QuotePilot

**Defined:** 2026-02-23
**Core Value:** A small business owner enters their info once and watches real insurance quotes stream in from multiple carriers simultaneously, culminating in a side-by-side comparison they can actually understand.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Intake

- [ ] **INTAKE-01**: User can enter business basics (name, industry, entity type, ZIP) in a guided wizard step
- [ ] **INTAKE-02**: State auto-fills from ZIP code on blur
- [ ] **INTAKE-03**: User can enter business details (revenue, employees, years in business, claims history)
- [ ] **INTAKE-04**: User can select coverage types (GL, BOP, Workers Comp, Professional Liability, Cyber)
- [ ] **INTAKE-05**: User can select/deselect carriers with Select All / Deselect All controls
- [ ] **INTAKE-06**: Form validates inline with field-specific error messages
- [ ] **INTAKE-07**: User can see carrier difficulty and estimated steps before selecting
- [ ] **INTAKE-08**: Demo prefill button populates all fields with Mario's Pizza LLC test data (one-click demo setup)
- [ ] **INTAKE-09**: Industry selector uses a controlled list of 20 common industries validated to work across all 8 carriers

### Orchestration

- [ ] **ORCH-01**: System dispatches TinyFish agents to all selected carriers in parallel via Promise.all with waitUntil()
- [ ] **ORCH-02**: Each carrier agent uses a natural language goal template to navigate the carrier's quote form
- [ ] **ORCH-03**: Per-carrier status tracks through queued -> running -> extracting -> completed/failed
- [ ] **ORCH-04**: Failed carrier agents retry with exponential backoff (max 3 attempts)
- [ ] **ORCH-05**: System tracks TinyFish credit consumption per quote run in creditLog collection
- [ ] **ORCH-06**: User can see per-carrier elapsed time on the dashboard
- [ ] **ORCH-07**: User can manually retry a failed carrier from the dashboard
- [ ] **ORCH-08**: User can see credit burn rate (used/total) in the UI
- [ ] **ORCH-09**: Development mock mode (TINYFISH_MOCK_MODE) returns fixture data without consuming credits
- [ ] **ORCH-10**: Credit pre-flight check prevents quote runs when budget is exhausted
- [ ] **ORCH-11**: Per-carrier timeout of 5 minutes -- mark as failed with TIMEOUT error if exceeded
- [ ] **ORCH-12**: POST /api/quote returns quoteRunId immediately; agent execution runs non-blocking in background via waitUntil()

### Streaming

- [ ] **STRM-01**: SSE endpoint streams real-time agent status updates to the dashboard
- [ ] **STRM-02**: SSE route uses Node.js runtime with maxDuration=300 and Fluid Compute (not Edge Runtime)
- [ ] **STRM-03**: SSE includes X-Accel-Buffering: no header for Vercel compatibility
- [ ] **STRM-04**: Quote results persist in MongoDB and survive page refresh
- [ ] **STRM-05**: Dashboard shows clear "all agents complete" signal when run finishes
- [ ] **STRM-06**: StreamingTimeline component shows real-time event log with timestamps
- [ ] **STRM-07**: AgentStatusGrid shows animated 8-cell grid with live carrier status

### Comparison

- [ ] **COMP-01**: Normalizer maps varied carrier JSON responses to unified NormalizedQuote schema
- [ ] **COMP-02**: ComparisonMatrix displays side-by-side sortable table of all completed quotes
- [ ] **COMP-03**: Ranker scores quotes using weighted composite (price 40%, coverage 30%, deductible 15%, reputation 15%)
- [ ] **COMP-04**: "Best Value" badge highlights the top-ranked quote
- [ ] **COMP-05**: QuoteCards slide in as each agent completes with premium, coverage, and deductible
- [ ] **COMP-06**: Carrier name and logo visible on every card and matrix row
- [ ] **COMP-07**: Quote run history shows last 5 runs stored in MongoDB on landing page, accessible by direct URL only -- no user accounts required
- [ ] **COMP-08**: Coverage descriptions use plain-language labels (not insurance jargon)
- [ ] **COMP-09**: Partial data shown with "partial" badge when agent extracts some but not all fields
- [ ] **COMP-10**: All dashboard and comparison components are mobile-responsive
- [ ] **COMP-11**: Ranker weights locked: price 40%, coverage breadth 30%, deductible 15%, carrier reputation 15%
- [ ] **COMP-12**: Every quote run generates a unique shareable URL at /quote/[id] accessible by anyone with the link
- [ ] **COMP-13**: Coverage gap detector highlights fields where carriers differ significantly in inclusions/exclusions

### Infrastructure

- [ ] **INFRA-01**: Next.js 16 (App Router) project with TypeScript and Tailwind v4 + shadcn/ui
- [ ] **INFRA-02**: MongoDB Atlas M0 connection singleton with proper reuse pattern
- [ ] **INFRA-03**: TinyFish client wrapper with run() and runSSE() methods
- [ ] **INFRA-04**: Goal templates for 8 carriers (Hartford, Hiscox, biBerk, Next Insurance, Thimble, Simply Business, Progressive, CoverWallet)
- [ ] **INFRA-05**: Vercel deployment with Fluid Compute enabled and proper SSE configuration
- [ ] **INFRA-06**: Environment variable configuration (.env.local + Vercel dashboard)
- [ ] **INFRA-07**: NormalizedQuote interface defines monthlyPremium, annualPremium, perOccurrenceLimit, aggregateLimit, deductible, includedCoverages[], exclusions[], quoteId, validUntil
- [ ] **INFRA-08**: creditLog collection records every TinyFish API call with quoteRunId, carrierId, creditsUsed, timestamp -- running total always visible

### Carriers

- [ ] **CARR-01**: Hartford (P0) goal template -- thehartford.com/business-insurance -- tested and producing valid quotes
- [ ] **CARR-02**: Hiscox (P0) goal template -- hiscox.com/small-business-insurance -- tested and producing valid quotes
- [ ] **CARR-03**: biBerk (P0) goal template -- biberk.com -- tested and producing valid quotes
- [ ] **CARR-04**: Next Insurance (P1) goal template -- nextinsurance.com -- tested and producing valid quotes
- [ ] **CARR-05**: Thimble (P1) goal template -- thimble.com -- tested and producing valid quotes
- [ ] **CARR-06**: Simply Business (P1) goal template -- simplybusiness.com -- tested and producing valid quotes
- [ ] **CARR-07**: Progressive (P2) goal template -- progressivecommercial.com -- tested and producing valid quotes
- [ ] **CARR-08**: CoverWallet (P2) goal template -- coverwallet.com -- tested and producing valid quotes
- [ ] **CARR-09**: Every goal template must be validated in TinyFish Playground before Phase 3 execution -- no exceptions

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Authentication

- **AUTH-01**: User can sign up via magic link (email-based, passwordless)
- **AUTH-02**: User session persists via JWT in httpOnly cookie
- **AUTH-03**: All queries scoped by userId
- **AUTH-04**: Rate limiting per user

### Multi-Tenancy

- **TENANT-01**: Organization model with team members
- **TENANT-02**: Shared quote runs within an organization
- **TENANT-03**: Role-based access (owner, viewer, admin)
- **TENANT-04**: API key generation for programmatic access

### Export & Sharing

- **EXPORT-01**: PDF export of comparison matrix
- **EXPORT-02**: Email share of quote results link

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Lead generation / broker referral | Destroys user trust -- the explicit pain point QuotePilot solves |
| Policy purchase / quote binding | Requires broker licensing across 50 states; not achievable in v1 |
| Coverage recommendations ("buy this one") | Insurance advice regulations in most states require broker license |
| Carrier credential storage | Security liability and carrier ToS violation |
| Real-time chat / human support | Operational cost and complexity; not needed for demo |
| WebSocket infrastructure | SSE is sufficient for one-way streaming; WebSocket adds complexity |
| Mobile native app | Responsive web is sufficient; separate codebase not justified |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| INTAKE-01 | Phase 3: Intake Wizard | Pending |
| INTAKE-02 | Phase 3: Intake Wizard | Pending |
| INTAKE-03 | Phase 3: Intake Wizard | Pending |
| INTAKE-04 | Phase 3: Intake Wizard | Pending |
| INTAKE-05 | Phase 3: Intake Wizard | Pending |
| INTAKE-06 | Phase 3: Intake Wizard | Pending |
| INTAKE-07 | Phase 3: Intake Wizard | Pending |
| INTAKE-08 | Phase 3: Intake Wizard | Pending |
| INTAKE-09 | Phase 3: Intake Wizard | Pending |
| ORCH-01 | Phase 4: Single Carrier Pipeline | Pending |
| ORCH-02 | Phase 4: Single Carrier Pipeline | Pending |
| ORCH-03 | Phase 4: Single Carrier Pipeline | Pending |
| ORCH-04 | Phase 6: Parallel Execution and P0 Carriers | Pending |
| ORCH-05 | Phase 9: Demo Polish and Monitoring | Pending |
| ORCH-06 | Phase 5: Real-Time Dashboard | Pending |
| ORCH-07 | Phase 9: Demo Polish and Monitoring | Pending |
| ORCH-08 | Phase 9: Demo Polish and Monitoring | Pending |
| ORCH-09 | Phase 2: TinyFish Integration and Safety Rails | Pending |
| ORCH-10 | Phase 2: TinyFish Integration and Safety Rails | Pending |
| ORCH-11 | Phase 6: Parallel Execution and P0 Carriers | Pending |
| ORCH-12 | Phase 4: Single Carrier Pipeline | Pending |
| STRM-01 | Phase 4: Single Carrier Pipeline | Pending |
| STRM-02 | Phase 4: Single Carrier Pipeline | Pending |
| STRM-03 | Phase 4: Single Carrier Pipeline | Pending |
| STRM-04 | Phase 4: Single Carrier Pipeline | Pending |
| STRM-05 | Phase 5: Real-Time Dashboard | Pending |
| STRM-06 | Phase 5: Real-Time Dashboard | Pending |
| STRM-07 | Phase 5: Real-Time Dashboard | Pending |
| COMP-01 | Phase 7: Comparison Engine | Pending |
| COMP-02 | Phase 7: Comparison Engine | Pending |
| COMP-03 | Phase 7: Comparison Engine | Pending |
| COMP-04 | Phase 7: Comparison Engine | Pending |
| COMP-05 | Phase 7: Comparison Engine | Pending |
| COMP-06 | Phase 7: Comparison Engine | Pending |
| COMP-07 | Phase 9: Demo Polish and Monitoring | Pending |
| COMP-08 | Phase 7: Comparison Engine | Pending |
| COMP-09 | Phase 7: Comparison Engine | Pending |
| COMP-10 | Phase 9: Demo Polish and Monitoring | Pending |
| COMP-11 | Phase 7: Comparison Engine | Pending |
| COMP-12 | Phase 9: Demo Polish and Monitoring | Pending |
| COMP-13 | Phase 9: Demo Polish and Monitoring | Pending |
| INFRA-01 | Phase 1: Foundation | Pending |
| INFRA-02 | Phase 1: Foundation | Pending |
| INFRA-03 | Phase 2: TinyFish Integration and Safety Rails | Pending |
| INFRA-04 | Phase 8: Full Carrier Coverage | Pending |
| INFRA-05 | Phase 4: Single Carrier Pipeline | Pending |
| INFRA-06 | Phase 1: Foundation | Pending |
| INFRA-07 | Phase 1: Foundation | Pending |
| INFRA-08 | Phase 2: TinyFish Integration and Safety Rails | Pending |
| CARR-01 | Phase 2: TinyFish Integration and Safety Rails | Pending |
| CARR-02 | Phase 6: Parallel Execution and P0 Carriers | Pending |
| CARR-03 | Phase 6: Parallel Execution and P0 Carriers | Pending |
| CARR-04 | Phase 8: Full Carrier Coverage | Pending |
| CARR-05 | Phase 8: Full Carrier Coverage | Pending |
| CARR-06 | Phase 8: Full Carrier Coverage | Pending |
| CARR-07 | Phase 8: Full Carrier Coverage | Pending |
| CARR-08 | Phase 8: Full Carrier Coverage | Pending |
| CARR-09 | Phase 6 + Phase 8: Playground validation gate | Pending |

**Coverage:**
- v1 requirements: 58 total
- Mapped to phases: 58
- Unmapped: 0

---
*Requirements defined: 2026-02-23*
*Last updated: 2026-02-23 -- traceability table populated with phase assignments for all 58 v1 requirements*
