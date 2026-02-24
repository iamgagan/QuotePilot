# QuotePilot: Project Specification

> Canonical reference for building QuotePilot. Covers product requirements, engineering details, and implementation milestones.
>
> Companion document: `QuotePilot_Architecture_Blueprint.docx` (original blueprint)

---

## Table of Contents

### Part I: Product Requirements
- [1. Executive Summary](#1-executive-summary)
- [2. Problem Statement](#2-problem-statement)
- [3. Target User Persona](#3-target-user-persona)
- [4. User Flows](#4-user-flows)
- [5. Value Proposition & Success Metrics](#5-value-proposition--success-metrics)
- [6. Future: Auth & Multi-Tenancy](#6-future-auth--multi-tenancy)

### Part II: Engineering Specification
- [7. Tech Stack](#7-tech-stack)
- [8. System Architecture](#8-system-architecture)
- [9. Data Models](#9-data-models)
- [10. API Routes](#10-api-routes)
- [11. TinyFish Integration](#11-tinyfish-integration)
- [12. Folder Structure](#12-folder-structure)
- [13. Key Patterns](#13-key-patterns)
- [14. Error Handling](#14-error-handling)
- [15. Deployment](#15-deployment)
- [16. Milestones](#16-milestones)

### Part III: Appendices
- [Appendix A: Carrier Reference Table](#appendix-a-carrier-reference-table)
- [Appendix B: TinyFish Credit Budget](#appendix-b-tinyfish-credit-budget)
- [Appendix C: Test Business Data](#appendix-c-test-business-data)
- [Appendix D: Environment Variables](#appendix-d-environment-variables)
- [Appendix E: Glossary](#appendix-e-glossary)

---

# Part I: Product Requirements

---

## 1. Executive Summary

**QuotePilot** is an agentic commercial insurance quoting engine. It orchestrates TinyFish Web Agents to simultaneously navigate public insurance carrier quote pages, fill in business information, and extract real premium quotes — all without broker credentials or carrier partnerships.

### What it does

A small business owner enters their business details once. QuotePilot dispatches AI-powered browser agents to up to 8 insurance carriers in parallel. Within minutes, the owner sees a live dashboard with real quotes appearing as each agent completes, culminating in a side-by-side comparison matrix.

### Who it serves

Small business owners (restaurants, retail shops, consultancies) who need commercial insurance but lack the time, knowledge, or patience to navigate 8 different carrier websites manually.

### Dual purpose

| Purpose | Description |
|---------|-------------|
| **Demo / Portfolio** | A compelling accelerator demo: real insurance quotes appearing live on screen. Showcases AI agent orchestration, real-time streaming, and practical automation. |
| **Product Launch** | A viable path toward a real product serving SMBs who are underserved by traditional brokers and overwhelmed by DIY quoting. |

### Zero-cost infrastructure

QuotePilot runs on entirely free infrastructure:

- **Vercel** free tier for hosting and edge functions
- **MongoDB Atlas** free tier (512 MB) for data storage
- **TinyFish API** with 17,500 pre-allocated credits for development and demos
- **Total monthly cost: $0**

### Core principle

> "You build the orchestration, TinyFish does the browser work."

Developers never write Puppeteer or Playwright code. TinyFish handles browser automation, proxy rotation, CAPTCHA solving, and stealth. QuotePilot's job is to orchestrate, normalize, and present.

---

## 2. Problem Statement

### The pain: quoting commercial insurance is broken for small businesses

Getting a commercial insurance quote is one of the most frustrating experiences for a small business owner. The process today:

1. **Manual and repetitive** — Each carrier website requires entering the same business information (name, address, industry, revenue, employee count, claims history). For 8 carriers, that means **re-entering the same data 8 times**.
2. **Time-consuming** — Each carrier's form has 4-8 steps, conditional logic, and different terminology. A single quote takes 10-20 minutes. Eight quotes takes a full afternoon.
3. **Confusing** — Each carrier presents quotes differently. Comparing premiums, coverage limits, deductibles, and exclusions across carriers requires manually building a spreadsheet.
4. **Intimidating** — Small business owners are not insurance experts. Terms like "general aggregate limit," "per-occurrence limit," and "BOP" are opaque.

### Why existing solutions fall short

| Solution | Problem |
|----------|---------|
| **Insurance brokers** | Expensive (15-20% commission baked into premiums). Limited carrier access (most brokers represent 3-5 carriers). Slow (days to get quotes back). Misaligned incentives (brokers push carriers that pay highest commission). |
| **Online aggregators** (Covr, Embroker) | Still require lengthy forms. Limited carrier panels. Often just lead-gen that sells your info to brokers who call you. No real-time comparison. |
| **DIY quoting** | The status quo pain described above. 8 carriers = 8 forms = hours of work. No comparison tools. |

### The QuotePilot solution

QuotePilot eliminates the repetition by collecting business information **once** and dispatching AI agents to do the tedious form-filling across all carriers simultaneously. The result: a real-time comparison dashboard that builds progressively as each agent completes its work.

**Key differentiators:**
- **No broker credentials needed** — uses public quote pages available to any business owner
- **Real-time progress** — watch agents work via Server-Sent Events streaming
- **Side-by-side comparison** — normalized quotes across all carriers in one matrix
- **Minutes, not hours** — parallel execution means 8 carriers take the same time as 1

---

## 3. Target User Persona

### Maria Chen — Small Business Owner

| Attribute | Detail |
|-----------|--------|
| **Name** | Maria Chen |
| **Role** | Owner, Chen's Kitchen (fast-casual restaurant) |
| **Location** | Brooklyn, NY (ZIP 11201) |
| **Business Size** | $450K annual revenue, 6 employees, 4 years in operation |
| **Insurance Need** | General Liability + Business Owner's Policy (BOP) |
| **Tech Comfort** | Uses Square POS, Yelp, basic QuickBooks. Comfortable with web forms but not technical. |
| **Time Available** | Runs the business 60+ hours/week. Has maybe 30 minutes to deal with insurance. |
| **Current Pain** | Got quotes from 2 carriers last year by filling out forms manually. Knows she's probably overpaying but doesn't have time to shop around. |
| **Price Sensitivity** | High. Every dollar counts. Would switch carriers for a 10% savings. |

### What Maria wants

1. **Enter her info once** — not 8 times across 8 websites
2. **See all her options** — side-by-side comparison she can understand
3. **Understand what she's buying** — plain-language coverage descriptions
4. **Move fast** — get quotes in minutes, not days
5. **Feel confident** — know she's getting competitive pricing

### What Maria does NOT want

- Phone calls from brokers
- Spam emails from lead-gen sites
- Insurance jargon she can't parse
- Surprise fees or commissions

---

## 4. User Flows

### Flow 1: Landing Page (`/`)

**Purpose:** Introduce QuotePilot, display recent quotes, and direct users to start a new quote.

| Step | Action | System Response |
|------|--------|-----------------|
| 1 | User lands on homepage | Display hero section: "Get 8 Insurance Quotes in Minutes" |
| 2 | User sees recent quote runs (if any) | Show cards with business name, date, carrier count, best price |
| 3 | User clicks "Get Quotes" CTA | Navigate to `/quote/new` |

**Components:** Hero section, RecentQuotesList, CTA button

---

### Flow 2: Business Info Intake (`/quote/new`)

**Purpose:** Collect business information in a guided 4-step wizard.

#### Step 1: Business Basics

| Field | Type | Validation | Example |
|-------|------|------------|---------|
| Business Name | text | required, 2-100 chars | "Chen's Kitchen" |
| Industry | select | required, from predefined list | "Restaurant / Food Service" |
| Entity Type | select | required | "LLC" |
| ZIP Code | text | required, 5-digit US ZIP | "11201" |
| State | auto-fill | derived from ZIP | "NY" |

#### Step 2: Business Details

| Field | Type | Validation | Example |
|-------|------|------------|---------|
| Annual Revenue | currency | required, $1 - $50M | "$450,000" |
| Number of Employees | number | required, 1-500 | "6" |
| Years in Business | number | required, 0-100 | "4" |
| Claims History | boolean | required | "No" |

#### Step 3: Coverage Types

| Coverage | Description | Default |
|----------|-------------|---------|
| General Liability (GL) | Covers third-party bodily injury and property damage | Selected |
| Business Owner's Policy (BOP) | Bundles GL + property + business interruption | Unselected |
| Workers' Compensation | Covers employee injuries on the job | Unselected |
| Professional Liability | Covers errors and omissions (E&O) | Unselected |
| Cyber Liability | Covers data breaches and cyber incidents | Unselected |

User must select at least one coverage type.

#### Step 4: Select Carriers

| Carrier | Status | Default |
|---------|--------|---------|
| Hartford | Available | Selected |
| Hiscox | Available | Selected |
| biBerk | Available | Selected |
| Next Insurance | Available | Selected |
| Thimble | Available | Selected |
| Progressive | Available | Selected |
| Simply Business | Available | Selected |
| CoverWallet | Available | Selected |

User can toggle carriers on/off. Must select at least one. "Select All" / "Deselect All" buttons available.

#### Submission

| Step | Action | System Response |
|------|--------|-----------------|
| 1 | User clicks "Get My Quotes" | Validate all steps. Show any errors inline. |
| 2 | Form is valid | POST to `/api/quote` with full BusinessProfile + selected carriers |
| 3 | API returns `{ quoteRunId }` | Navigate to `/quote/{quoteRunId}` |

---

### Flow 3: Live Quote Dashboard (`/quote/[id]`)

**Purpose:** Show real-time progress as agents fetch quotes, building into a comparison view.

#### Component: AgentStatusGrid

An 8-cell grid (4x2 on desktop, 2x4 on mobile) showing each selected carrier's agent status.

| Status | Visual | Description |
|--------|--------|-------------|
| `queued` | Gray card, clock icon | Agent is queued, waiting to start |
| `running` | Blue card, animated spinner | Agent is actively navigating the carrier's site |
| `extracting` | Yellow card, document icon | Agent found the quote page, extracting data |
| `completed` | Green card, checkmark icon | Quote successfully extracted |
| `failed` | Red card, X icon | Agent encountered an error (with retry option) |

Each card shows: carrier logo, carrier name, status badge, elapsed time, and (when completed) the headline premium.

#### Component: QuoteCard

Slides in from the right as each agent completes. Shows:

- Carrier name and logo
- Monthly and annual premium
- Coverage type and limits
- Deductible
- Key inclusions (2-3 bullets)
- "View Full Details" expand button
- "Best Value" badge (if applicable, based on ranking algorithm)

#### Component: ComparisonMatrix

A sortable table that builds progressively as quotes arrive.

| Column | Description |
|--------|-------------|
| Carrier | Name + logo |
| Monthly Premium | Sorted ascending by default |
| Annual Premium | Calculated |
| Per-Occurrence Limit | e.g., $1M |
| Aggregate Limit | e.g., $2M |
| Deductible | e.g., $500 |
| Coverage Score | Composite score from ranking algorithm |
| Action | "Select" button (future: leads to application) |

Sortable by any column. Highlight the best value row with a subtle green background.

#### Component: StreamingTimeline

A vertical event log showing real-time progress updates. Provides the "wow factor" during demos.

| Event | Format |
|-------|--------|
| Quote run started | `[12:03:01] Starting quote run for Chen's Kitchen...` |
| Agent dispatched | `[12:03:02] Dispatching agent to Hartford...` |
| Agent navigating | `[12:03:05] Hartford agent: Filling business information (step 2/5)...` |
| Quote extracted | `[12:03:42] Hartford agent: Quote received! GL: $127/mo` |
| Agent failed | `[12:03:38] Progressive agent: Error — form validation failed. Retrying...` |
| Run complete | `[12:04:15] All agents complete. 6/8 carriers returned quotes.` |

Auto-scrolls to latest event. Collapsible to minimize screen space.

#### Dashboard State Transitions

```
Loading → Agents Running → Quotes Arriving → All Complete
   │           │                  │                │
   └──empty──→ └──grid updates──→ └──cards slide──→ └──matrix sortable
              timeline streams    matrix builds     summary shown
```

---

## 5. Value Proposition & Success Metrics

### Value statement

> QuotePilot turns an afternoon of repetitive form-filling into a 3-minute automated experience, giving small business owners the confidence that they're seeing competitive insurance pricing across the market.

### Demo-phase metrics (Milestone 1-4)

These metrics validate that the product works and demos well.

| Metric | Target | How Measured |
|--------|--------|--------------|
| Carrier success rate | >= 75% of dispatched agents return a valid quote | `completed / (completed + failed)` per run |
| Quote extraction time | < 90 seconds per carrier (average) | `completedAt - startedAt` per CarrierResult |
| End-to-end time | < 5 minutes for 8 carriers | `lastCarrierComplete - quoteRunCreated` |
| Demo reliability | 3 consecutive successful 8-carrier runs without manual intervention | Manual testing before demo day |
| Normalization accuracy | Extracted premiums match carrier page within 5% | Manual spot-check against carrier screenshots |

### Product-launch metrics (Post-demo)

These metrics validate product-market fit if QuotePilot pursues a real launch.

| Metric | Target | How Measured |
|--------|--------|--------------|
| Monthly Active Users (MAU) | 100 in first 3 months | Unique BusinessProfile submissions per month |
| Quote completion rate | >= 60% of started quote runs reach "all complete" | `allComplete / totalStarted` |
| Carrier coverage | >= 6 of 8 carriers operational at any time | Automated health checks |
| Net Promoter Score (NPS) | >= 40 | Post-quote survey (future feature) |
| Return usage | >= 20% of users return within 30 days | Session tracking (future feature) |

---

## 6. Future: Auth & Multi-Tenancy

QuotePilot launches without authentication (Phase 1) but is designed for incremental auth adoption.

### Phase 1: No Auth (Current)

- Anyone can create quote runs
- No user accounts, no login
- All data visible to anyone with the quote run URL
- Acceptable for demo and early testing
- Data model includes `userId` field (set to `null`) to avoid future migration

### Phase 2: Basic Auth

| Component | Implementation |
|-----------|---------------|
| **Auth Provider** | NextAuth.js with MongoDB adapter |
| **Login Method** | Magic link (email-based, passwordless) |
| **Session** | JWT stored in httpOnly cookie |
| **User Model** | `{ _id, email, name, createdAt }` |
| **Scoping** | All queries add `userId` filter |

**Data model additions:**

```typescript
interface User {
  _id: ObjectId;
  email: string;
  name: string;
  createdAt: Date;
}

// QuoteRun gains:
interface QuoteRun {
  // ... existing fields
  userId: ObjectId | null;  // null for legacy/anonymous runs
}
```

**Query scoping pattern:**

```typescript
// Before (Phase 1):
const run = await db.collection('quoteRuns').findOne({ _id: runId });

// After (Phase 2):
const run = await db.collection('quoteRuns').findOne({
  _id: runId,
  userId: session.user.id,
});
```

### Phase 3: Roles & API Keys

| Feature | Description |
|---------|-------------|
| **Roles** | `owner` (full access), `viewer` (read-only), `admin` (manage users) |
| **API Keys** | Allow programmatic access for power users and integrations |
| **Rate Limiting** | Per-user rate limits based on plan tier |
| **Multi-tenancy** | Organization model with team members and shared quote runs |

**Implementation outline:**

1. Add `role` field to User model
2. Create API key generation and validation middleware
3. Implement rate limiting middleware (token bucket per user)
4. Add Organization model linking multiple users
5. Update query scoping to support organization-level access

This phased approach avoids premature complexity while ensuring the data model supports future expansion.

---

# Part II: Engineering Specification

---

## 7. Tech Stack

| Layer | Technology | Version | Justification |
|-------|-----------|---------|---------------|
| **Framework** | Next.js | 14 (App Router) | Full-stack in one repo. API routes, SSR, streaming, and frontend in a single deployment. App Router provides layouts, loading states, and server components. |
| **Styling** | Tailwind CSS + shadcn/ui | Tailwind 3.x | Rapid professional UI. shadcn/ui provides accessible, customizable component primitives (cards, tables, badges, forms). Not a dependency — components are copied into the project. |
| **Web Agents** | TinyFish API | v1 | Handles browser automation, proxy rotation, CAPTCHA solving, and stealth. Two endpoints: `run` (batch) and `run-sse` (streaming). Eliminates need for Puppeteer/Playwright. |
| **Database** | MongoDB Atlas | 7.x (free tier) | Flexible schema ideal for varied carrier responses. Each carrier returns different JSON structures. Free tier provides 512 MB storage. |
| **Hosting** | Vercel | - | Zero-config deployment for Next.js. Edge Runtime support for SSE routes (avoids 10-second serverless timeout). Automatic HTTPS, preview deployments. |
| **Real-time** | Server-Sent Events | Native | One-way streaming from server to client. No WebSocket infrastructure needed. Built on standard HTTP. Supported by all modern browsers. |
| **Language** | TypeScript | 5.x | Type safety across the full stack. Shared interfaces between API routes and frontend components. |

### Alternatives considered

| Choice | Alternative | Why Not |
|--------|------------|---------|
| Next.js | Remix, SvelteKit | Next.js has best Vercel integration, largest ecosystem, App Router streaming support |
| MongoDB | PostgreSQL | Carrier responses are unpredictable JSON — schemaless storage avoids migration pain |
| SSE | WebSocket | SSE is simpler (one-way is sufficient), works with Edge Runtime, no socket server needed |
| TinyFish | Puppeteer / Playwright | TinyFish handles proxies, CAPTCHAs, stealth, and browser infrastructure — we just send goals |
| Vercel | Railway, Fly.io | Vercel has native Next.js support, edge functions, and a generous free tier |

### Cost breakdown

| Service | Tier | Monthly Cost | Limits |
|---------|------|--------------|--------|
| Vercel | Hobby | $0 | 100 GB bandwidth, 100 hrs edge compute |
| MongoDB Atlas | M0 (Free) | $0 | 512 MB storage, shared cluster |
| TinyFish | Pre-allocated | $0 | 17,500 credits (one-time budget) |
| Domain (optional) | - | ~$12/year | Custom domain for demo |
| **Total** | | **$0/month** | |

---

## 8. System Architecture

### Architecture diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         BROWSER (Client)                            │
│                                                                     │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────────────┐ │
│  │  BusinessInfo │  │   Quote      │  │   Live Dashboard          │ │
│  │  Form         │  │   Dashboard  │  │   - AgentStatusGrid       │ │
│  │  (/quote/new) │  │   (/quote/id)│  │   - QuoteCards            │ │
│  │              │  │              │  │   - ComparisonMatrix       │ │
│  │              │  │              │  │   - StreamingTimeline      │ │
│  └──────┬───────┘  └──────┬───────┘  └────────────┬──────────────┘ │
│         │                 │                        │                │
│         │ POST            │ GET                    │ SSE            │
└─────────┼─────────────────┼────────────────────────┼────────────────┘
          │                 │                        │
          ▼                 ▼                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      VERCEL (Next.js API Routes)                    │
│                                                                     │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────────────┐ │
│  │ POST         │  │ GET          │  │ GET                       │ │
│  │ /api/quote   │  │ /api/quote/  │  │ /api/quote/[id]/stream    │ │
│  │              │  │   [id]       │  │ (Edge Runtime)            │ │
│  └──────┬───────┘  └──────┬───────┘  └────────────┬──────────────┘ │
│         │                 │                        │                │
│         ▼                 │                        │                │
│  ┌──────────────┐         │                        │                │
│  │  Parallel     │         │                        │                │
│  │  Execution    │         │                        │                │
│  │  Engine       │         │                        │                │
│  │  (Promise.all)│         │                        │                │
│  └──────┬───────┘         │                        │                │
│         │                 │                        │                │
└─────────┼─────────────────┼────────────────────────┼────────────────┘
          │                 │                        │
          ▼                 ▼                        │
┌─────────────────────┐  ┌─────────────────────┐    │
│   TinyFish API      │  │   MongoDB Atlas      │    │
│                     │  │                     │    │
│  ┌───────────────┐  │  │  ┌───────────────┐  │    │
│  │ /v1/automation │  │  │  │ quoteRuns     │◄─┼────┘
│  │   /run         │  │  │  ├───────────────┤  │
│  │   /run-sse     │  │  │  │ carrierResults│  │
│  └───────┬───────┘  │  │  ├───────────────┤  │
│          │          │  │  │ businessProfiles│ │
│          ▼          │  │  ├───────────────┤  │
│  ┌───────────────┐  │  │  │ creditLog     │  │
│  │  Web Agents    │  │  │  └───────────────┘  │
│  │  (8 carriers)  │  │  │                     │
│  └───────────────┘  │  └─────────────────────┘
└─────────────────────┘
```

### Request flow sequence

1. **User submits form** — `POST /api/quote` with BusinessProfile + selected carriers
2. **Create QuoteRun** — Insert record in MongoDB with status `pending`
3. **Dispatch agents** — `Promise.all(carriers.map(c => runTinyFish(c, business)))` — non-blocking
4. **Return immediately** — Respond with `{ quoteRunId }` while agents run in background
5. **Agents navigate** — Each TinyFish agent fills carrier forms, navigates steps, extracts quotes
6. **Results stream in** — Each completed agent writes CarrierResult to MongoDB
7. **SSE broadcasts** — `/api/quote/[id]/stream` polls MongoDB and pushes updates to client
8. **Dashboard updates** — Client receives SSE events, updates AgentStatusGrid, slides in QuoteCards
9. **Normalization** — Completed quotes are normalized to NormalizedQuote schema
10. **Ranking** — Normalized quotes are scored and ranked in ComparisonMatrix

### Data flow diagram

```
BusinessProfile (user input)
        │
        ▼
   Goal Template (per carrier)
        │
        ├──→ TinyFish Agent → Hartford
        ├──→ TinyFish Agent → Hiscox
        ├──→ TinyFish Agent → biBerk
        ├──→ TinyFish Agent → Next Insurance
        ├──→ TinyFish Agent → Thimble
        ├──→ TinyFish Agent → Progressive
        ├──→ TinyFish Agent → Simply Business
        └──→ TinyFish Agent → CoverWallet
                    │
                    ▼
            Raw JSON (carrier-specific)
                    │
                    ▼
            Normalizer (normalizer.ts)
                    │
                    ▼
            NormalizedQuote (unified schema)
                    │
                    ▼
            Ranker (ranker.ts)
                    │
                    ▼
            Ranked quotes → Dashboard
```

---

## 9. Data Models

### BusinessProfile

```typescript
interface BusinessProfile {
  _id?: ObjectId;
  userId?: ObjectId | null;       // null in Phase 1 (no auth)

  // Business basics (Step 1)
  name: string;                   // "Mario's Pizza LLC"
  industry: string;               // "Restaurant / Food Service"
  entityType: EntityType;         // "llc" | "corporation" | "sole_proprietorship" | "partnership"
  zip: string;                    // "10001"
  state: string;                  // "NY" (derived from ZIP)

  // Business details (Step 2)
  annualRevenue: number;          // 500000
  employeeCount: number;          // 8
  yearsInBusiness: number;        // 3
  hasClaimsHistory: boolean;      // false

  // Coverage selection (Step 3)
  coverageTypes: CoverageType[];  // ["gl", "bop"]

  createdAt: Date;
  updatedAt: Date;
}

type EntityType = "llc" | "corporation" | "sole_proprietorship" | "partnership";

type CoverageType = "gl" | "bop" | "workers_comp" | "professional_liability" | "cyber";
```

### QuoteRun

```typescript
interface QuoteRun {
  _id?: ObjectId;
  userId?: ObjectId | null;           // null in Phase 1

  businessProfileId: ObjectId;        // Reference to BusinessProfile
  business: BusinessProfile;          // Denormalized copy at time of quote

  selectedCarriers: string[];         // ["hartford", "hiscox", "biberk"]
  carrierResults: CarrierResult[];    // Embedded results array

  status: QuoteRunStatus;
  creditsCost: number;                // Total TinyFish credits consumed

  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

type QuoteRunStatus = "pending" | "running" | "completed" | "partial" | "failed";
```

### CarrierResult

```typescript
interface CarrierResult {
  carrierId: string;                  // "hartford"
  carrierName: string;                // "The Hartford"

  status: CarrierResultStatus;

  quote?: NormalizedQuote;            // Present when status is "completed"
  rawResponse?: Record<string, any>;  // Raw JSON from TinyFish extraction
  error?: string;                     // Error message when status is "failed"
  retryCount: number;                 // Number of retry attempts

  startedAt: Date;
  completedAt?: Date;
  creditsUsed: number;                // Credits consumed for this carrier
}

type CarrierResultStatus = "queued" | "running" | "extracting" | "completed" | "failed";
```

### NormalizedQuote

```typescript
interface NormalizedQuote {
  monthlyPremium: number;             // e.g., 127.50
  annualPremium: number;              // e.g., 1530.00
  coverageType: CoverageType;         // "gl"

  perOccurrenceLimit: number;         // e.g., 1000000 ($1M)
  aggregateLimit: number;             // e.g., 2000000 ($2M)
  deductible: number;                 // e.g., 500

  includedCoverages: string[];        // ["bodily injury", "property damage", "personal injury"]
  exclusions: string[];               // ["professional services", "pollution"]

  quoteId?: string;                   // Carrier's quote reference number
  validUntil?: Date;                  // Quote expiration date

  score?: number;                     // Computed by ranker (0-100)
  rank?: number;                      // Position after ranking
}
```

### CreditLogEntry

```typescript
interface CreditLogEntry {
  _id?: ObjectId;
  quoteRunId: ObjectId;
  carrierId: string;
  creditsUsed: number;
  endpoint: "run" | "run-sse";
  timestamp: Date;
}
```

### MongoDB collections

| Collection | Purpose | Key Indexes |
|------------|---------|-------------|
| `businessProfiles` | Stored business information | `{ userId: 1, createdAt: -1 }` |
| `quoteRuns` | Quote run records with embedded results | `{ _id: 1 }`, `{ userId: 1, createdAt: -1 }`, `{ status: 1 }` |
| `creditLog` | TinyFish credit usage tracking | `{ quoteRunId: 1 }`, `{ timestamp: -1 }` |

Note: CarrierResults are embedded within QuoteRun documents (not a separate collection) since they are always accessed in the context of a QuoteRun.

---

## 10. API Routes

### POST `/api/quote`

Kick off a new quote run.

**Request:**

```json
{
  "business": {
    "name": "Mario's Pizza LLC",
    "industry": "Restaurant / Food Service",
    "entityType": "llc",
    "zip": "10001",
    "state": "NY",
    "annualRevenue": 500000,
    "employeeCount": 8,
    "yearsInBusiness": 3,
    "hasClaimsHistory": false,
    "coverageTypes": ["gl", "bop"]
  },
  "carriers": ["hartford", "hiscox", "biberk", "next-insurance", "thimble"]
}
```

**Response (201 Created):**

```json
{
  "quoteRunId": "65a1b2c3d4e5f6a7b8c9d0e1",
  "status": "pending",
  "carrierCount": 5,
  "estimatedCredits": 50
}
```

**Behavior:**
1. Validate BusinessProfile fields
2. Save BusinessProfile to MongoDB
3. Create QuoteRun with status `pending`
4. Dispatch TinyFish agents in parallel (fire-and-forget via `Promise.all`)
5. Return quoteRunId immediately (do not wait for agents)

---

### GET `/api/quote/[id]`

Fetch current state of a quote run.

**Response (200 OK):**

```json
{
  "_id": "65a1b2c3d4e5f6a7b8c9d0e1",
  "business": {
    "name": "Mario's Pizza LLC",
    "industry": "Restaurant / Food Service"
  },
  "status": "running",
  "selectedCarriers": ["hartford", "hiscox", "biberk"],
  "carrierResults": [
    {
      "carrierId": "hartford",
      "carrierName": "The Hartford",
      "status": "completed",
      "quote": {
        "monthlyPremium": 127.50,
        "annualPremium": 1530.00,
        "coverageType": "gl",
        "perOccurrenceLimit": 1000000,
        "aggregateLimit": 2000000,
        "deductible": 500,
        "includedCoverages": ["bodily injury", "property damage"],
        "score": 82,
        "rank": 1
      },
      "startedAt": "2025-01-15T12:03:02Z",
      "completedAt": "2025-01-15T12:03:42Z",
      "creditsUsed": 10
    },
    {
      "carrierId": "hiscox",
      "carrierName": "Hiscox",
      "status": "running",
      "startedAt": "2025-01-15T12:03:02Z",
      "creditsUsed": 0
    },
    {
      "carrierId": "biberk",
      "carrierName": "biBerk",
      "status": "queued",
      "creditsUsed": 0
    }
  ],
  "creditsCost": 10,
  "createdAt": "2025-01-15T12:03:00Z"
}
```

---

### GET `/api/quote/[id]/stream`

SSE endpoint for real-time quote progress. Runs on **Edge Runtime** to avoid Vercel's 10-second serverless function timeout.

**Response (200 OK, `text/event-stream`):**

```
event: status
data: {"carrierId":"hartford","status":"running","message":"Navigating to quote page..."}

event: status
data: {"carrierId":"hartford","status":"extracting","message":"Filling business information (step 2/5)..."}

event: quote
data: {"carrierId":"hartford","status":"completed","quote":{"monthlyPremium":127.50,"annualPremium":1530.00}}

event: status
data: {"carrierId":"hiscox","status":"running","message":"Starting quote flow..."}

event: error
data: {"carrierId":"progressive","status":"failed","error":"Form validation failed","retryCount":1}

event: complete
data: {"quoteRunId":"65a1b2c3d4e5f6a7b8c9d0e1","completed":6,"failed":2,"totalCarriers":8}
```

**SSE event types:**

| Event | Payload | When |
|-------|---------|------|
| `status` | `{ carrierId, status, message }` | Agent status changes |
| `quote` | `{ carrierId, status, quote }` | Agent extracted a quote |
| `error` | `{ carrierId, status, error, retryCount }` | Agent encountered an error |
| `complete` | `{ quoteRunId, completed, failed, totalCarriers }` | All agents finished |

---

### GET `/api/carriers`

Return the list of available carriers.

**Response (200 OK):**

```json
{
  "carriers": [
    {
      "id": "hartford",
      "name": "The Hartford",
      "url": "https://www.thehartford.com/business-insurance",
      "coverageTypes": ["gl", "bop", "workers_comp"],
      "difficulty": "medium",
      "priority": "P0",
      "estimatedSteps": "5-7",
      "available": true
    },
    {
      "id": "hiscox",
      "name": "Hiscox",
      "url": "https://www.hiscox.com/small-business-insurance",
      "coverageTypes": ["gl", "professional_liability"],
      "difficulty": "easy",
      "priority": "P0",
      "estimatedSteps": "4-6",
      "available": true
    }
  ]
}
```

---

## 11. TinyFish Integration

### Client architecture

The TinyFish client provides two execution modes:

```typescript
// src/lib/tinyfish/client.ts

class TinyFishClient {
  private apiKey: string;
  private baseUrl = "https://api.tinyfish.io/v1/automation";

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  /**
   * Execute a goal and return the final result.
   * Used for parallel batch execution across multiple carriers.
   */
  async run(goal: string, startUrl: string): Promise<TinyFishResult> {
    const response = await fetch(`${this.baseUrl}/run`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ goal, startUrl }),
    });
    return response.json();
  }

  /**
   * Execute a goal with streaming progress updates via SSE.
   * Used for single-carrier execution with real-time UI updates.
   */
  async runSSE(
    goal: string,
    startUrl: string,
    onEvent: (event: TinyFishEvent) => void
  ): Promise<TinyFishResult> {
    const response = await fetch(`${this.baseUrl}/run-sse`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ goal, startUrl }),
    });

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    // Parse SSE stream and call onEvent for each event
    // ... (stream parsing logic)
  }
}
```

### Goal template pattern

Each carrier has a goal template — a natural language instruction set that tells TinyFish exactly how to navigate that carrier's quote form. These are the product's **defensive IP moat**.

```typescript
// src/lib/tinyfish/goals/hartford.ts

export function buildHartfordGoal(business: BusinessProfile): string {
  return `
Navigate to The Hartford's business insurance quote page.

Fill in the following business information:
- Business Name: ${business.name}
- Industry/Business Type: ${business.industry}
- Entity Type: ${business.entityType}
- ZIP Code: ${business.zip}
- Annual Revenue: $${business.annualRevenue.toLocaleString()}
- Number of Employees: ${business.employeeCount}
- Years in Business: ${business.yearsInBusiness}
- Claims in past 5 years: ${business.hasClaimsHistory ? "Yes" : "No"}

Complete all form steps to reach the quote results page.

Once you see the quote results, extract the following as JSON:
{
  "monthlyPremium": <number>,
  "annualPremium": <number>,
  "coverageType": "<string>",
  "perOccurrenceLimit": <number>,
  "aggregateLimit": <number>,
  "deductible": <number>,
  "includedCoverages": [<strings>],
  "exclusions": [<strings>],
  "quoteId": "<string if visible>"
}

If the form asks for additional details not provided above, use reasonable
defaults for a small restaurant business. If the form requires information
that cannot be reasonably assumed, note it in an "assumptions" field.
  `.trim();
}
```

### Goal registry

```typescript
// src/lib/tinyfish/goals/index.ts

import { buildHartfordGoal } from "./hartford";
import { buildHiscoxGoal } from "./hiscox";
import { buildBiBerkGoal } from "./biberk";
import { buildNextInsuranceGoal } from "./next-insurance";
import { buildThimbleGoal } from "./thimble";
import { buildProgressiveGoal } from "./progressive";
import { buildSimplyBusinessGoal } from "./simply-business";
import { buildCoverWalletGoal } from "./coverwallet";

export const goalBuilders: Record<string, (b: BusinessProfile) => string> = {
  "hartford": buildHartfordGoal,
  "hiscox": buildHiscoxGoal,
  "biberk": buildBiBerkGoal,
  "next-insurance": buildNextInsuranceGoal,
  "thimble": buildThimbleGoal,
  "progressive": buildProgressiveGoal,
  "simply-business": buildSimplyBusinessGoal,
  "coverwallet": buildCoverWalletGoal,
};

export function buildGoal(carrierId: string, business: BusinessProfile): string {
  const builder = goalBuilders[carrierId];
  if (!builder) throw new Error(`No goal template for carrier: ${carrierId}`);
  return builder(business);
}
```

### Credit management

```typescript
// src/lib/credits.ts

const TOTAL_BUDGET = 17500;

interface CreditSummary {
  totalBudget: number;
  totalUsed: number;
  remaining: number;
  byPhase: Record<string, number>;
}

export async function getCreditSummary(db: Db): Promise<CreditSummary> {
  const pipeline = [
    { $group: { _id: null, totalUsed: { $sum: "$creditsUsed" } } },
  ];
  const [result] = await db.collection("creditLog").aggregate(pipeline).toArray();
  const totalUsed = result?.totalUsed ?? 0;

  return {
    totalBudget: TOTAL_BUDGET,
    totalUsed,
    remaining: TOTAL_BUDGET - totalUsed,
    byPhase: {}, // Populated from creditLog groupBy
  };
}
```

---

## 12. Folder Structure

```
quotepilot/
├── src/
│   ├── app/
│   │   ├── page.tsx                        # Landing page with hero + recent quotes
│   │   ├── layout.tsx                      # Root layout with navigation
│   │   ├── globals.css                     # Tailwind base imports
│   │   ├── quote/
│   │   │   ├── new/
│   │   │   │   └── page.tsx                # 4-step business info intake wizard
│   │   │   └── [id]/
│   │   │       └── page.tsx                # Live quote dashboard
│   │   └── api/
│   │       ├── quote/
│   │       │   ├── route.ts                # POST: create quote run, dispatch agents
│   │       │   └── [id]/
│   │       │       ├── route.ts            # GET: fetch quote run status
│   │       │       └── stream/
│   │       │           └── route.ts        # GET: SSE stream (Edge Runtime)
│   │       └── carriers/
│   │           └── route.ts                # GET: list available carriers
│   ├── lib/
│   │   ├── tinyfish/
│   │   │   ├── client.ts                   # TinyFish API wrapper (run + run-sse)
│   │   │   ├── stream-parser.ts            # Parse SSE responses from TinyFish
│   │   │   └── goals/                      # Goal templates per carrier
│   │   │       ├── index.ts                # Goal registry + buildGoal()
│   │   │       ├── hartford.ts             # Hartford-specific goal template
│   │   │       ├── hiscox.ts               # Hiscox-specific goal template
│   │   │       ├── biberk.ts               # biBerk-specific goal template
│   │   │       ├── next-insurance.ts       # Next Insurance goal template
│   │   │       ├── thimble.ts              # Thimble goal template
│   │   │       ├── progressive.ts          # Progressive goal template
│   │   │       ├── simply-business.ts      # Simply Business goal template
│   │   │       └── coverwallet.ts          # CoverWallet goal template
│   │   ├── carriers/
│   │   │   ├── registry.ts                 # Carrier metadata, URLs, priorities
│   │   │   └── field-map.ts                # Unified field mapping across carriers
│   │   ├── db/
│   │   │   ├── mongodb.ts                  # MongoDB connection singleton
│   │   │   └── models/
│   │   │       ├── quote-run.ts            # QuoteRun model + helpers
│   │   │       ├── carrier-result.ts       # CarrierResult model
│   │   │       └── business-profile.ts     # BusinessProfile model
│   │   ├── comparison/
│   │   │   ├── normalizer.ts               # Normalize raw carrier data → NormalizedQuote
│   │   │   └── ranker.ts                   # Score + rank normalized quotes
│   │   └── credits.ts                      # TinyFish credit tracking + budget
│   ├── components/
│   │   ├── quote-form/
│   │   │   ├── BusinessInfoForm.tsx         # Multi-step wizard container
│   │   │   ├── CoverageSelector.tsx         # Coverage type toggle cards
│   │   │   └── CarrierPicker.tsx            # Carrier selection grid
│   │   ├── dashboard/
│   │   │   ├── AgentStatusGrid.tsx          # 8-cell live progress grid
│   │   │   ├── QuoteCard.tsx                # Individual quote result card
│   │   │   ├── ComparisonMatrix.tsx         # Side-by-side sortable table
│   │   │   └── StreamingTimeline.tsx        # Real-time event log
│   │   └── ui/                              # shadcn/ui component primitives
│   ├── types/
│   │   ├── business.ts                      # BusinessProfile, EntityType, CoverageType
│   │   ├── carrier.ts                       # CarrierConfig, CarrierResult types
│   │   └── quote.ts                         # QuoteRun, NormalizedQuote, CreditLogEntry
│   └── hooks/
│       └── useQuoteStream.ts                # React hook for SSE subscription
├── .env.local                               # Environment variables (gitignored)
├── .env.example                             # Template for required env vars
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── next.config.js
└── README.md
```

---

## 13. Key Patterns

### Pattern 1: SSE streaming via Edge Runtime

Vercel serverless functions have a 10-second timeout on the Hobby plan. SSE connections need to stay open for minutes. Solution: use Edge Runtime.

```typescript
// src/app/api/quote/[id]/stream/route.ts

export const runtime = "edge"; // Bypasses 10-second serverless timeout

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const quoteRunId = params.id;

      // Poll MongoDB for updates and push SSE events
      let isComplete = false;
      while (!isComplete) {
        const run = await getQuoteRun(quoteRunId);

        for (const result of run.carrierResults) {
          // Push status update for each carrier
          const event = `event: status\ndata: ${JSON.stringify({
            carrierId: result.carrierId,
            status: result.status,
          })}\n\n`;
          controller.enqueue(encoder.encode(event));
        }

        if (run.status === "completed" || run.status === "failed") {
          const completeEvent = `event: complete\ndata: ${JSON.stringify({
            quoteRunId,
            status: run.status,
          })}\n\n`;
          controller.enqueue(encoder.encode(completeEvent));
          isComplete = true;
        }

        if (!isComplete) {
          await new Promise((resolve) => setTimeout(resolve, 1000)); // Poll interval
        }
      }

      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
```

### Pattern 2: Parallel execution (fire-and-forget Promise.all)

All carrier agents are dispatched simultaneously. The API returns immediately; results arrive asynchronously.

```typescript
// Inside POST /api/quote handler

// Create the quote run record
const quoteRun = await createQuoteRun(business, selectedCarriers);

// Fire all carrier agents in parallel — DO NOT await
Promise.all(
  selectedCarriers.map(async (carrierId) => {
    try {
      const goal = buildGoal(carrierId, business);
      const startUrl = getCarrierUrl(carrierId);

      // Update status to "running"
      await updateCarrierStatus(quoteRun._id, carrierId, "running");

      // Execute TinyFish agent
      const result = await tinyfish.run(goal, startUrl);

      // Normalize and save result
      const normalized = normalizeQuote(carrierId, result);
      await saveCarrierResult(quoteRun._id, carrierId, normalized);
    } catch (error) {
      await saveCarrierError(quoteRun._id, carrierId, error);
    }
  })
).then(() => {
  // Mark run as complete when all agents finish
  markRunComplete(quoteRun._id);
});

// Return immediately — don't wait for agents
return NextResponse.json({ quoteRunId: quoteRun._id }, { status: 201 });
```

### Pattern 3: Data normalization

Each carrier returns quotes in different formats. The normalizer maps them to the unified `NormalizedQuote` schema.

```typescript
// src/lib/comparison/normalizer.ts

export function normalizeQuote(
  carrierId: string,
  rawResponse: Record<string, any>
): NormalizedQuote {
  // Each carrier may use different field names
  // e.g., Hartford uses "monthlyPayment", Hiscox uses "premium_monthly"
  const fieldMap = getFieldMap(carrierId);

  return {
    monthlyPremium: extractNumber(rawResponse, fieldMap.monthlyPremium),
    annualPremium: extractNumber(rawResponse, fieldMap.annualPremium),
    coverageType: extractCoverageType(rawResponse, fieldMap.coverageType),
    perOccurrenceLimit: extractNumber(rawResponse, fieldMap.perOccurrenceLimit),
    aggregateLimit: extractNumber(rawResponse, fieldMap.aggregateLimit),
    deductible: extractNumber(rawResponse, fieldMap.deductible),
    includedCoverages: extractArray(rawResponse, fieldMap.includedCoverages),
    exclusions: extractArray(rawResponse, fieldMap.exclusions),
    quoteId: rawResponse[fieldMap.quoteId] ?? undefined,
    validUntil: rawResponse[fieldMap.validUntil]
      ? new Date(rawResponse[fieldMap.validUntil])
      : undefined,
  };
}
```

### Pattern 4: Ranking algorithm

Quotes are ranked by a weighted composite score.

```typescript
// src/lib/comparison/ranker.ts

interface RankingWeights {
  price: number;        // 40% — lower premium scores higher
  coverage: number;     // 30% — higher limits score higher
  deductible: number;   // 15% — lower deductible scores higher
  reputation: number;   // 15% — carrier reputation rating
}

const DEFAULT_WEIGHTS: RankingWeights = {
  price: 0.40,
  coverage: 0.30,
  deductible: 0.15,
  reputation: 0.15,
};

export function rankQuotes(
  quotes: NormalizedQuote[],
  weights: RankingWeights = DEFAULT_WEIGHTS
): NormalizedQuote[] {
  // Normalize each factor to 0-100 scale
  // Lower price = higher score, higher coverage = higher score, etc.
  const scored = quotes.map((q) => ({
    ...q,
    score: calculateScore(q, quotes, weights),
  }));

  // Sort by score descending
  return scored
    .sort((a, b) => b.score! - a.score!)
    .map((q, i) => ({ ...q, rank: i + 1 }));
}

function calculateScore(
  quote: NormalizedQuote,
  allQuotes: NormalizedQuote[],
  weights: RankingWeights
): number {
  const priceScore = invertedPercentile(quote.annualPremium, allQuotes.map(q => q.annualPremium));
  const coverageScore = percentile(quote.aggregateLimit, allQuotes.map(q => q.aggregateLimit));
  const deductibleScore = invertedPercentile(quote.deductible, allQuotes.map(q => q.deductible));
  const reputationScore = getCarrierReputation(quote); // Static lookup

  return (
    priceScore * weights.price +
    coverageScore * weights.coverage +
    deductibleScore * weights.deductible +
    reputationScore * weights.reputation
  );
}
```

---

## 14. Error Handling

### Error categories

| Category | Example | Severity | Strategy |
|----------|---------|----------|----------|
| **TinyFish API failure** | API returns 500, rate limited, timeout | High | Retry with exponential backoff (max 3 attempts). Mark carrier as `failed` after exhausting retries. |
| **Carrier site change** | Form fields moved, URL changed, new CAPTCHA | Medium | Detect via extraction failure (missing expected fields). Log for goal template update. Mark as `failed`. |
| **Partial extraction** | Agent got premium but missed deductible | Low | Accept partial data. Flag missing fields in NormalizedQuote. Show "partial" badge in UI. |
| **MongoDB failure** | Connection lost, write timeout | High | Retry write operation (max 2 attempts). If persistent, return 503 to client. |
| **SSE connection drop** | Client disconnects, network interruption | Low | Client-side: auto-reconnect with `EventSource`. Server-side: detect closed connection, stop polling. |
| **Invalid input** | Missing required field, invalid ZIP | Low | Validate on both client (form) and server (API route). Return 400 with field-specific errors. |

### Retry strategy

```typescript
async function withRetry<T>(
  fn: () => Promise<T>,
  options: {
    maxAttempts?: number;
    baseDelay?: number;
    maxDelay?: number;
  } = {}
): Promise<T> {
  const { maxAttempts = 3, baseDelay = 1000, maxDelay = 10000 } = options;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt === maxAttempts) throw error;

      const delay = Math.min(baseDelay * Math.pow(2, attempt - 1), maxDelay);
      const jitter = delay * 0.1 * Math.random();
      await new Promise((resolve) => setTimeout(resolve, delay + jitter));
    }
  }

  throw new Error("Unreachable");
}
```

### Frontend error states by component

| Component | Error State | User Action |
|-----------|-------------|-------------|
| **AgentStatusGrid** | Card turns red with error icon and message | "Retry" button on failed carrier card |
| **QuoteCard** | "Quote unavailable" card with carrier name | Link to carrier's direct website |
| **ComparisonMatrix** | Row shows "N/A" for failed carriers, grayed out | Tooltip explaining why no quote |
| **StreamingTimeline** | Red error event with carrier name and error description | Informational only |
| **BusinessInfoForm** | Inline field errors (red border, error text below field) | Fix field and resubmit |
| **Dashboard (all failed)** | Full-width error banner: "Unable to retrieve quotes" | "Try Again" button to restart the run |

---

## 15. Deployment

### Vercel configuration

```javascript
// next.config.js

/** @type {import('next').NextConfig} */
const nextConfig = {
  // No special config needed for most routes.
  // Edge Runtime is declared per-route (see SSE stream route).
};

module.exports = nextConfig;
```

**Key Vercel considerations:**

| Concern | Solution |
|---------|----------|
| Serverless timeout (10s on Hobby) | SSE stream route uses `export const runtime = "edge"` |
| Cold starts | Edge Runtime has near-zero cold start |
| Environment variables | Set via Vercel dashboard (Settings → Environment Variables) |
| Preview deployments | Each PR gets a unique preview URL for testing |
| Custom domain | Add via Vercel dashboard (Settings → Domains) |

### MongoDB Atlas setup

1. Create free M0 cluster at [cloud.mongodb.com](https://cloud.mongodb.com)
2. Create database user with read/write access
3. Whitelist Vercel's IP range (or use `0.0.0.0/0` for development)
4. Get connection string: `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/quotepilot`
5. Create database: `quotepilot`
6. Collections are auto-created on first write

### Environment variables

See [Appendix D](#appendix-d-environment-variables) for the complete reference.

Set these in:
- `.env.local` for local development
- Vercel dashboard for production

### Deployment checklist

- [ ] MongoDB Atlas M0 cluster created and connection string obtained
- [ ] TinyFish API key obtained and set in environment variables
- [ ] All environment variables set in Vercel dashboard
- [ ] Edge Runtime confirmed on SSE stream route
- [ ] Test quote run with 1 carrier (Hartford) successful
- [ ] Test quote run with 3 carriers successful
- [ ] Test quote run with all available carriers successful
- [ ] SSE streaming verified in production (not just localhost)
- [ ] Error states verified (kill a carrier mid-run, check UI)
- [ ] Mobile responsiveness checked
- [ ] Custom domain configured (if applicable)

---

## 16. Milestones

Development is organized into 4 feature-based milestones (not time-based).

### Milestone 1: First Carrier, First Quote

**Goal:** End-to-end proof that a TinyFish agent can navigate a carrier site and return a real quote.

| Task | Description | Acceptance Criteria |
|------|-------------|---------------------|
| Project setup | Initialize Next.js 14 + Tailwind + shadcn/ui + TypeScript | `npm run dev` serves the app at localhost:3000 |
| TinyFish client | Create `src/lib/tinyfish/client.ts` with `run()` method | Can make a successful API call to TinyFish |
| Hartford goal template | Create `src/lib/tinyfish/goals/hartford.ts` | Goal produces valid instructions when called with test business |
| Test in Playground | Test Hartford goal in TinyFish Playground (free, no credits) | Agent navigates Hartford and extracts a quote in Playground |
| Business info form | Create `src/app/quote/new/page.tsx` with 4-step wizard | Form collects all BusinessProfile fields, pre-filled with Mario's Pizza for testing |
| POST /api/quote | Create API route that calls TinyFish for single carrier | Returns quoteRunId, agent executes successfully |
| Display result | Show single quote result on dashboard page | User sees Hartford quote with premium and coverage details |
| MongoDB setup | Connect to Atlas, save BusinessProfile and QuoteRun | Data persists across page refreshes |

**Milestone 1 demo:** Screen recording showing form submission → Hartford agent runs → quote appears on screen.

---

### Milestone 2: Three Carriers in Parallel

**Goal:** Parallel execution with live progress streaming.

| Task | Description | Acceptance Criteria |
|------|-------------|---------------------|
| Hiscox goal template | Create and test Hiscox goal in Playground | Successful quote extraction in Playground |
| biBerk goal template | Create and test biBerk goal in Playground | Successful quote extraction in Playground |
| Carrier picker | Build `CarrierPicker.tsx` component | User can select/deselect carriers before running |
| Parallel execution | Implement `Promise.all` dispatch in POST /api/quote | 3 carriers dispatch simultaneously, all return results |
| SSE streaming | Build `/api/quote/[id]/stream` Edge Runtime route | SSE events fire as each carrier status changes |
| useQuoteStream hook | Create React hook for SSE subscription | Hook connects, receives events, updates state |
| AgentStatusGrid | Build live progress grid component | Grid shows real-time status for each carrier (queued → running → done) |
| MongoDB persistence | Save all CarrierResults embedded in QuoteRun | Results survive page refresh, can re-fetch from GET /api/quote/[id] |

**Milestone 2 demo:** Screen recording showing 3 carriers running in parallel with live status updates on the dashboard.

---

### Milestone 3: Comparison Engine + 5-8 Carriers

**Goal:** Full carrier coverage with normalized comparison.

| Task | Description | Acceptance Criteria |
|------|-------------|---------------------|
| Next Insurance goal | Create and test goal template | Successful quote extraction |
| Thimble goal | Create and test goal template | Successful quote extraction |
| Simply Business goal | Create and test goal template | Successful quote extraction |
| Progressive goal | Create and test goal template | Successful quote extraction (may be hardest) |
| CoverWallet goal | Create and test goal template | Successful quote extraction |
| Normalizer | Build `normalizer.ts` with carrier-specific field maps | All carrier responses normalize to NormalizedQuote schema |
| Ranker | Build `ranker.ts` with weighted scoring | Quotes ranked by composite score (price 40%, coverage 30%, deductible 15%, reputation 15%) |
| ComparisonMatrix | Build sortable comparison table | All quotes in one table, sortable by any column |
| QuoteCard | Build individual quote result cards | Cards highlight "Best Value" based on ranker output |
| Credit tracker | Build credit tracking in `credits.ts` | Dashboard shows remaining credits |

**Milestone 3 demo:** Screen recording showing 5-8 carriers returning quotes with live comparison matrix.

---

### Milestone 4: Demo Day Polish

**Goal:** Production-quality UI and reliability for live demo.

| Task | Description | Acceptance Criteria |
|------|-------------|---------------------|
| Carrier branding | Add carrier logos and brand colors to cards | Each carrier is visually distinct and recognizable |
| Error recovery | Graceful failure handling for all error categories | Failed carriers show helpful messages, don't break the dashboard |
| StreamingTimeline | Build event log component | Real-time log creates dramatic demo effect |
| Loading animations | Add skeleton loaders, progress indicators, transitions | Smooth visual experience with no layout shifts |
| Mobile responsive | Ensure all components work on mobile viewport | Grid, table, and timeline adapt to mobile |
| Vercel deployment | Deploy to Vercel with custom domain (if available) | Production URL accessible with all features working |
| Demo video | Record 60-second demo video | Video shows end-to-end flow with multiple carriers |
| Demo script | Write 5-minute live demo script | Script covers problem statement, live demo, and Q&A preparation |

**Milestone 4 demo:** Live 5-minute demo with real insurance quotes appearing in real-time.

---

# Part III: Appendices

---

## Appendix A: Carrier Reference Table

| # | Carrier | ID | Public Quote URL | Form Steps | Difficulty | Priority | Coverage Types |
|---|---------|-----|-----------------|------------|------------|----------|----------------|
| 1 | The Hartford | `hartford` | thehartford.com/business-insurance | 5-7 | Medium | P0 | GL, BOP, WC |
| 2 | Hiscox | `hiscox` | hiscox.com/small-business-insurance | 4-6 | Easy | P0 | GL, PL |
| 3 | biBerk | `biberk` | biberk.com | 4-5 | Easy | P0 | GL, BOP, WC |
| 4 | Next Insurance | `next-insurance` | nextinsurance.com | 3-5 | Easy | P1 | GL, PL, WC |
| 5 | Thimble | `thimble` | thimble.com | 3-4 | Easy | P1 | GL |
| 6 | Simply Business | `simply-business` | simplybusiness.com | 4-6 | Medium | P1 | GL, BOP, PL |
| 7 | Progressive Commercial | `progressive` | progressivecommercial.com | 6-8 | Hard | P2 | GL, BOP, WC |
| 8 | CoverWallet | `coverwallet` | coverwallet.com | 5-7 | Medium | P2 | GL, BOP, PL, Cyber |

**Priority definitions:**
- **P0** — Must work for Milestone 1-2. Core carriers with easy-medium difficulty.
- **P1** — Target for Milestone 3. Expands carrier count to 5-6.
- **P2** — Stretch goal. Harder forms or less common carriers.

**Coverage type abbreviations:**
- GL = General Liability
- BOP = Business Owner's Policy
- WC = Workers' Compensation
- PL = Professional Liability

---

## Appendix B: TinyFish Credit Budget

**Total budget: 17,500 credits**

### Development allocation

| Phase | Activity | Calls | Credits/Call | Subtotal |
|-------|----------|-------|--------------|----------|
| Goal development | Template writing + Playground iteration | 160 | ~10 | 1,600 |
| Integration testing | API calls during development | 100 | ~10 | 1,000 |
| Edge case handling | Retry logic, error scenarios, field variations | 200 | ~10 | 2,000 |
| Build-in-public demos | Periodic demos and recordings | 50 | ~10 | 500 |
| End-to-end testing | Full 8-carrier runs | 100 | ~10 | 1,000 |
| Retry buffer (30%) | Retries for failed attempts | — | — | 1,800 |
| **Development total** | | | | **7,900** |

### Reserve

| Category | Credits |
|----------|---------|
| Demo day rehearsals | 2,000 |
| Live demo buffer | 1,000 |
| Post-accelerator demos | 3,000 |
| Emergency reserve | 3,600 |
| **Reserve total** | **9,600** |

### Credit conservation tips

1. **Use TinyFish Playground first** — Playground is free and doesn't consume credits. Test and iterate goal templates there before using the API.
2. **Test with 1 carrier** — During development, test with Hartford only. Don't run 8-carrier tests until integration is stable.
3. **Cache results** — During development, cache successful TinyFish responses to avoid re-running agents for UI work.
4. **Track usage** — The `creditLog` collection tracks every credit spent. Monitor regularly.

---

## Appendix C: Test Business Data

### Mario's Pizza LLC

This test business is designed to work across all 8 carriers. It represents a common, low-risk business type that every carrier will accept.

| Field | Value |
|-------|-------|
| Business Name | Mario's Pizza LLC |
| Industry | Restaurant / Food Service |
| Entity Type | LLC |
| ZIP Code | 10001 |
| State | NY |
| Annual Revenue | $500,000 |
| Number of Employees | 8 |
| Years in Business | 3 |
| Claims History | No |
| Coverage Types | General Liability, Business Owner's Policy |

### Why this business works for testing

- **Restaurant** is a standard industry category on all carrier forms
- **LLC** is the most common entity type, universally supported
- **NYC (10001)** is a well-known ZIP that all carriers serve
- **$500K revenue** is mid-range — not too small to be rejected, not too large to trigger complex underwriting
- **8 employees** is typical small business size
- **3 years** establishes enough history without raising age-related flags
- **No claims** keeps the quoting path simple (no follow-up claims questions)

### Additional test businesses (for edge case testing)

| Business | Industry | Revenue | Employees | ZIP | Special Case |
|----------|----------|---------|-----------|-----|-------------|
| Sarah's Consulting Group | Professional Services | $200K | 2 | 94105 | Low employee count, different industry |
| Brooklyn Auto Repair | Auto Repair | $750K | 12 | 11215 | Higher-risk industry |
| GreenLeaf Landscaping | Landscaping | $300K | 15 | 30301 | Seasonal business, outdoor work |

---

## Appendix D: Environment Variables

### Required

| Variable | Description | Example |
|----------|-------------|---------|
| `TINYFISH_API_KEY` | TinyFish API authentication key | `tf_live_abc123...` |
| `MONGODB_URI` | MongoDB Atlas connection string | `mongodb+srv://user:pass@cluster.mongodb.net/quotepilot` |

### Optional

| Variable | Description | Default |
|----------|-------------|---------|
| `TINYFISH_BASE_URL` | TinyFish API base URL (override for testing) | `https://api.tinyfish.io/v1/automation` |
| `NEXT_PUBLIC_APP_URL` | Public-facing app URL | `http://localhost:3000` |
| `SSE_POLL_INTERVAL_MS` | How often SSE route polls MongoDB (ms) | `1000` |
| `MAX_RETRY_ATTEMPTS` | Maximum retry attempts per carrier | `3` |
| `CREDIT_BUDGET_TOTAL` | Total TinyFish credit budget | `17500` |

### `.env.example` template

```bash
# Required
TINYFISH_API_KEY=
MONGODB_URI=

# Optional (defaults shown)
# TINYFISH_BASE_URL=https://api.tinyfish.io/v1/automation
# NEXT_PUBLIC_APP_URL=http://localhost:3000
# SSE_POLL_INTERVAL_MS=1000
# MAX_RETRY_ATTEMPTS=3
# CREDIT_BUDGET_TOTAL=17500
```

---

## Appendix E: Glossary

| Term | Definition |
|------|------------|
| **GL (General Liability)** | Insurance covering third-party claims of bodily injury, property damage, and personal injury. The most common commercial insurance policy. |
| **BOP (Business Owner's Policy)** | A bundled policy combining general liability with commercial property insurance and business interruption coverage. Usually cheaper than buying each separately. |
| **Workers' Compensation** | Insurance covering employee medical costs and lost wages for work-related injuries or illnesses. Required by law in most states. |
| **Professional Liability (E&O)** | Errors & Omissions insurance covering claims of negligence or inadequate work in professional services. |
| **Cyber Liability** | Insurance covering data breaches, cyber attacks, and related liabilities. |
| **Per-Occurrence Limit** | The maximum amount an insurer will pay for a single claim or incident. |
| **Aggregate Limit** | The maximum total amount an insurer will pay for all claims during the policy period (usually one year). |
| **Deductible** | The amount the insured must pay out-of-pocket before insurance coverage kicks in. |
| **Premium** | The amount paid for insurance coverage, typically quoted monthly or annually. |
| **SSE (Server-Sent Events)** | A web standard for servers to push real-time updates to browsers over HTTP. One-way (server to client), simpler than WebSockets. |
| **Edge Runtime** | Vercel's edge computing environment that runs closer to users with near-zero cold starts. Used for SSE routes to avoid serverless timeout limits. |
| **Goal Template** | A natural language instruction set that tells a TinyFish agent how to navigate a specific carrier's quote form. Each carrier has its own template. |
| **TinyFish** | An AI web agent API that automates browser interactions. Handles navigation, form filling, data extraction, proxy rotation, and CAPTCHA solving. |
| **Quote Run** | A single execution of the quoting engine — one business profile dispatched to one or more carriers simultaneously. |
| **Carrier** | An insurance company that underwrites and issues insurance policies. QuotePilot targets 8 public carriers. |
| **Normalization** | The process of converting varied carrier response formats into a unified schema (`NormalizedQuote`) for comparison. |

---

*End of specification. This document should be updated as the project evolves.*
