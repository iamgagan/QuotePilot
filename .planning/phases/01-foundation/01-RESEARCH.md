# Phase 1: Foundation - Research

**Researched:** 2026-02-23
**Domain:** Next.js 16 project scaffolding, TypeScript interfaces, MongoDB Atlas connection, environment configuration
**Confidence:** HIGH

---

## Summary

Phase 1 establishes the skeleton every subsequent phase builds on: a running Next.js 16 project with TypeScript interfaces for all core data models, a MongoDB Atlas connection singleton, and environment variable wiring. The work is entirely foundational — no TinyFish integration, no UI forms, no streaming — just the structural substrate that makes everything else possible.

The primary technical challenge is that the prior research uncovered several version mismatches between the SPEC.md (written for Next.js 14, Tailwind v3, Zod v3) and current best-practice targets (Next.js 16, Tailwind v4, Zod v4). Phase 1 is the right place to establish correct versions, because correcting them later means painful migrations. The `create-next-app` CLI scaffolds Tailwind v3 by default even when targeting Next.js 16 — Tailwind v4 requires a deliberate upgrade step immediately after scaffolding. Similarly, shadcn/ui init with Tailwind v4 uses a CSS-first `@theme inline` approach, not `tailwind.config.ts`, so the upgrade must happen before shadcn is initialized.

The NormalizedQuote interface specified in INFRA-07 has a subtle correctness issue for Phase 1: the SPEC defines all numeric fields (`monthlyPremium`, `perOccurrenceLimit`, etc.) as `number`, but the prior architecture research established that carrier responses return strings like `"$127.50/month"` and `"$1 Million"`. Defining these as `number` in Phase 1 will create type friction in Phase 7 when the normalizer must parse strings. The interfaces should define numeric fields as `number | null` from the start, with a `isPartial: boolean` flag for partial extraction status.

**Primary recommendation:** Scaffold with `create-next-app@latest`, immediately upgrade to Tailwind v4 via `@tailwindcss/upgrade@next`, then initialize shadcn. Define all TypeScript interfaces with nullable numerics. Implement the MongoDB singleton using the global-variable pattern to prevent HMR connection storms in development.

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| INFRA-01 | Next.js 16 (App Router) project with TypeScript and Tailwind v4 + shadcn/ui | create-next-app@latest + Tailwind v4 upgrade + shadcn init flow documented in Code Examples section |
| INFRA-02 | MongoDB Atlas M0 connection singleton with proper reuse pattern | Global-variable singleton pattern documented in Code Examples; maxPoolSize: 10 prevents M0 connection exhaustion |
| INFRA-06 | Environment variable configuration (.env.local + Vercel dashboard) | Next.js 16 env var patterns; TINYFISH_API_KEY and MONGODB_URI variables needed from day one |
| INFRA-07 | NormalizedQuote interface defines monthlyPremium, annualPremium, perOccurrenceLimit, aggregateLimit, deductible, includedCoverages[], exclusions[], quoteId, validUntil | Full interface definition in Code Examples; nullable numeric fields are a required correction from SPEC |
</phase_requirements>

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js | 16.1.6 | Full-stack framework with App Router | Latest stable; SPEC specifies 14 which is 2 major versions behind. Greenfield must use 16. |
| React | 19.2.4 | UI rendering | Required peer dep of Next.js 16. `useActionState` replaces removed `useFormState`. |
| TypeScript | 5.9.3 | Type safety across full stack | Next.js 16 requires TypeScript 5.1+. 5.9.3 ships with create-next-app. |
| mongodb | 7.1.0 | Database driver (raw, not Mongoose) | Raw driver over Mongoose because carrier responses are unstructured JSON. Node.js runtime only — Edge Runtime will crash. |
| Tailwind CSS | 4.2.1 | Utility-first styling | CSS-first via `@import "tailwindcss"` and `@theme inline`. No `tailwind.config.ts` generated. shadcn/ui requires v4 for new projects. |
| shadcn/ui | CLI: `npx shadcn@latest` | Component library copied into project | Not a versioned npm dep. Components are copied. Latest CLI handles Tailwind v4 and React 19. |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| zod | 4.3.6 | Schema validation | For API route input validation in later phases. Define with Phase 1 to establish correct version. |
| @types/node | latest | Node.js type definitions | Needed for `process.env` types in `src/lib/db/mongodb.ts`. |
| tw-animate-css | latest | Animation utilities | Replaces deprecated `tailwindcss-animate`. shadcn init installs this automatically with Tailwind v4. |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| mongodb raw driver v7 | Mongoose | Mongoose has schema-on-write advantage but conflicts with `rawResponse: Record<string, any>` on CarrierResult. Use raw driver. |
| Tailwind v4 | Tailwind v3 | v3 is the create-next-app default; v4 must be explicitly upgraded. Do it in Phase 1 to avoid migration pain later. shadcn/ui now defaults to v4. |
| Next.js 16 | Next.js 14 (SPEC) | SPEC specifies 14; 16 is required for async params support and is the current greenfield recommendation. |
| Zod v4 | Zod v3 | 57% smaller, 14x faster. Some API renames in v4 — use v4 from the start to avoid migration later. |

**Installation:**

```bash
# Step 1: Scaffold Next.js 16 project with Tailwind (installs v3 by default)
npx create-next-app@latest quotepilot \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --src-dir \
  --import-alias "@/*" \
  --turbopack

# Step 2: Upgrade Tailwind v3 to v4 (REQUIRED before shadcn init)
cd quotepilot
npx @tailwindcss/upgrade@next

# Step 3: Initialize shadcn/ui (detects Tailwind v4, uses CSS-first setup)
npx shadcn@latest init

# Step 4: Add shadcn components for Phase 1 landing page
npx shadcn@latest add card button badge

# Step 5: Install MongoDB driver and core dependencies
npm install mongodb

# Step 6: Install Zod (establish correct version now)
npm install zod
```

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── app/
│   ├── page.tsx                    # Landing page shell (Phase 1)
│   ├── layout.tsx                  # Root layout with global styles
│   ├── globals.css                 # @import "tailwindcss" + @theme inline
│   └── api/                        # API routes (populated in later phases)
├── lib/
│   ├── db/
│   │   └── mongodb.ts              # Connection singleton (Phase 1)
│   ├── tinyfish/                   # Client + goals (Phase 2+)
│   ├── carriers/                   # Registry + field maps (Phase 2+)
│   ├── comparison/                 # Normalizer + ranker (Phase 7+)
│   └── credits.ts                  # Credit tracking (Phase 2+)
├── types/
│   └── index.ts                    # All shared TypeScript interfaces (Phase 1)
├── components/
│   ├── ui/                         # shadcn/ui primitives (generated by CLI)
│   ├── quote-form/                 # Wizard components (Phase 3+)
│   └── dashboard/                  # Dashboard components (Phase 5+)
└── hooks/
    └── useQuoteStream.ts           # SSE hook (Phase 5+)
```

### Pattern 1: MongoDB Connection Singleton

**What:** A module-level cached MongoClient that reuses the same connection across multiple requests in the same serverless function instance. In development, uses a global variable to survive Next.js HMR module reloads without spawning new connections.

**When to use:** Required for every MongoDB operation in the project. Import `clientPromise` from `@/lib/db/mongodb` everywhere.

**Example:**
```typescript
// src/lib/db/mongodb.ts
// Source: mongodb.com/developer/languages/javascript/nextjs-with-mongodb (adapted)
import { MongoClient, MongoClientOptions } from "mongodb";

const uri = process.env.MONGODB_URI!;
const options: MongoClientOptions = {
  maxPoolSize: 10,            // Max 10 connections per serverless instance
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
};

let client: MongoClient;
let clientPromise: Promise<MongoClient>;

if (process.env.NODE_ENV === "development") {
  // In development, attach to global to prevent HMR from creating new connections
  const globalWithMongo = global as typeof globalThis & {
    _mongoClientPromise?: Promise<MongoClient>;
  };
  if (!globalWithMongo._mongoClientPromise) {
    client = new MongoClient(uri, options);
    globalWithMongo._mongoClientPromise = client.connect();
  }
  clientPromise = globalWithMongo._mongoClientPromise!;
} else {
  // In production, module-level caching is safe (no HMR)
  client = new MongoClient(uri, options);
  clientPromise = client.connect();
}

export default clientPromise;
```

### Pattern 2: TypeScript Interfaces in `src/types/index.ts`

**What:** All shared interfaces live in a single `src/types/index.ts` export barrel, importable as `import type { BusinessProfile } from "@/types"`. Interfaces use `number | null` for all financial/limit fields because carrier response normalization will encounter missing data.

**When to use:** Every component, API route, and library module that touches domain data.

**Key correction from SPEC:** The SPEC defines `NormalizedQuote` with `monthlyPremium: number` (non-nullable). The normalizer in Phase 7 will parse strings like `"$127.50/month"`. If parsing fails, returning `0` is semantically wrong (a quote with $0 premium would rank highest). Use `number | null` and add `isPartial: boolean` to surface incomplete extractions cleanly.

### Pattern 3: Tailwind v4 CSS-First Configuration

**What:** Tailwind v4 removes `tailwind.config.ts` entirely. All theme customization lives in `globals.css` using `@import "tailwindcss"` and `@theme inline` directives. shadcn/ui CSS variables are defined inline.

**When to use:** From project initialization forward. Never create a `tailwind.config.ts` file for a Tailwind v4 project.

**Example:**
```css
/* src/app/globals.css */
@import "tailwindcss";
@import "tw-animate-css";

@custom-variant dark (&:is(.dark *));

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  /* shadcn/ui injects additional variables here during init */
}
```

### Pattern 4: Environment Variable Typing

**What:** All `process.env` accesses are centralized in a single `src/lib/env.ts` that validates required variables at startup with a clear error message. This prevents silent failures from missing variables.

**When to use:** Import from `@/lib/env` instead of accessing `process.env` directly in multiple files.

```typescript
// src/lib/env.ts
const requiredEnvVars = {
  MONGODB_URI: process.env.MONGODB_URI,
  TINYFISH_API_KEY: process.env.TINYFISH_API_KEY,
} as const;

for (const [key, value] of Object.entries(requiredEnvVars)) {
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

export const env = requiredEnvVars as Record<keyof typeof requiredEnvVars, string>;
```

### Anti-Patterns to Avoid

- **Mongoose instead of raw mongodb driver:** Mongoose's ODM schema conflicts with `rawResponse: Record<string, any>` on `CarrierResult`. The raw driver is simpler and fits the unstructured carrier data model.
- **`tailwind.config.ts` in a v4 project:** Tailwind v4 uses CSS-first config. Creating a JS/TS config file signals a v3 setup and will confuse shadcn/ui CLI.
- **Importing mongodb in Edge Runtime:** MongoDB driver requires Node.js `net` module. Any file importing `mongodb` must never be placed in an Edge Runtime route. In Phase 1, this is only `src/lib/db/mongodb.ts` — ensure it is only imported from Node.js runtime files.
- **Non-nullable numerics in `NormalizedQuote`:** If `monthlyPremium: number` (not nullable) is used, partial carrier extractions will force the normalizer to return `0` or `NaN`, which corrupts rankings in Phase 7.
- **`useFormState` (deprecated React 18 API):** React 19 (which ships with Next.js 16) removes `useFormState`. The replacement is `useActionState`. This is relevant in Phase 3 but define it correctly from day one.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| TypeScript-aware MongoDB queries | Custom ORM/query builder | mongodb driver v7 native TypeScript generics | v7 has native TypeScript support with collection-level generics: `db.collection<QuoteRun>("quoteRuns")` |
| Tailwind component primitives | Custom Button/Card components | shadcn/ui via CLI | shadcn components are unstyled, accessible, and copy-pasted in — no dependency lock-in, full customization |
| Form validation schemas | Custom validation functions | Zod v4 | Zod handles nested object validation, optional fields, enum types, and union types cleanly. Use `z.infer<>` to derive TypeScript types from schemas rather than defining both separately. |
| Env variable validation | Try/catch process.env reads | Centralized `src/lib/env.ts` with startup validation | Fail fast at server start with a clear error message rather than silent 500 errors on first request |

**Key insight:** The foundation layer has zero novel engineering challenges — every problem (connection pooling, schema validation, component primitives) has a well-established solution. The value of Phase 1 is discipline: establish correct versions and patterns once so all 9 phases build on a stable base.

---

## Common Pitfalls

### Pitfall 1: create-next-app Installs Tailwind v3 by Default

**What goes wrong:** Running `npx create-next-app@latest --tailwind` installs Tailwind v3 even though v4 is available. Subsequent `npx shadcn@latest init` detects v3 and configures for v3. Later upgrading to v4 requires running the codemod against already-generated shadcn components.

**Why it happens:** As of early 2026, create-next-app has not yet switched its default to Tailwind v4. The GitHub discussion at `vercel/next.js #75320` tracks this as a pending change.

**How to avoid:** Immediately after running `create-next-app`, run `npx @tailwindcss/upgrade@next` BEFORE running `npx shadcn@latest init`. This ensures shadcn detects v4 and generates the correct CSS-first configuration.

**Warning signs:** Presence of `tailwind.config.ts` in the project root after shadcn init means v3 was detected. Delete it and run the upgrade codemod.

---

### Pitfall 2: MongoDB HMR Connection Storms in Development

**What goes wrong:** Without the global variable singleton, each Hot Module Replacement cycle in `next dev` triggers a new `MongoClient.connect()`. After 10-20 file saves, the developer has 20+ open connections to Atlas M0, which shares its 500-connection limit across all cluster users.

**Why it happens:** Next.js HMR re-evaluates module files on each change. A module-level `new MongoClient()` outside a global guard creates a new connection on every HMR cycle.

**How to avoid:** Implement the `global._mongoClientPromise` guard (see Code Examples). This ensures only one MongoClient exists per `next dev` session regardless of HMR cycles.

**Warning signs:** Atlas monitoring showing connection count climbing steadily during development. Errors like `MongoNotConnectedError` after rapid file edits.

---

### Pitfall 3: Non-Nullable NormalizedQuote Fields Create Silent Data Bugs

**What goes wrong:** Defining `monthlyPremium: number` instead of `monthlyPremium: number | null` forces the Phase 7 normalizer to return `0` when a carrier omits the premium field. A quote with `monthlyPremium: 0` gets ranked #1 (cheapest) by the ranker, silently corrupting the comparison matrix.

**Why it happens:** The SPEC defines these fields as non-nullable `number`. This was a reasonable simplification for spec clarity but creates a data integrity problem in production.

**How to avoid:** Define all financial/limit fields as `number | null` in Phase 1 interfaces. Add `isPartial: boolean` to `NormalizedQuote`. The normalizer returns `null` for unextracted fields, and the ranker skips `null` fields in scoring or excludes partial quotes from ranking with a visible badge.

**Warning signs:** Quotes appearing at the top of rankings with zero premium. `score: 100` on a quote where the carrier failed to return a price.

---

### Pitfall 4: Atlas Network Access Not Configured

**What goes wrong:** A fresh Atlas M0 cluster denies all connections by default unless an IP address is added to the Network Access allow-list. The MongoDB singleton throws `MongoServerSelectionError: connection timed out` with no other indication of why.

**Why it happens:** Atlas free-tier security default is to deny all inbound connections until explicitly allowed.

**How to avoid:** In Atlas dashboard, go to Network Access and add `0.0.0.0/0` (allow from anywhere) for development. For Vercel production, either keep `0.0.0.0/0` or add Vercel's IP range (Vercel publishes this list).

**Warning signs:** First `npm run dev` after adding MongoDB URI throws `MongoServerSelectionError`. The error message does not mention firewall/allow-list — it looks like a timeout.

---

### Pitfall 5: Async Params in Next.js 16 Route Handlers

**What goes wrong:** SPEC.md shows route handlers with synchronous params access: `{ params }: { params: { id: string } }`. In Next.js 16, `params` is a `Promise<{ id: string }>` and must be `await`ed. Synchronous access throws a hard runtime error.

**Why it happens:** Next.js 16 made params a Promise as part of the async server component model. This is a breaking change from Next.js 14 (which SPEC.md targets).

**How to avoid:** Use `{ params }: { params: Promise<{ id: string }> }` and `const { id } = await params` in all dynamic route handlers. No dynamic routes exist in Phase 1, but the pattern must be documented so Phase 4+ routes are written correctly from the start.

**Warning signs:** `TypeError: Cannot destructure property 'id' of undefined` in Next.js 16 route handlers. The error is confusing because params appears to be undefined rather than a rejected promise.

---

## Code Examples

Verified patterns from official sources and prior architecture research:

### Full TypeScript Interface Definitions

```typescript
// src/types/index.ts
import type { ObjectId } from "mongodb";

// ---- Enums ----

export type EntityType =
  | "llc"
  | "corporation"
  | "sole_proprietorship"
  | "partnership";

export type CoverageType =
  | "gl"
  | "bop"
  | "workers_comp"
  | "professional_liability"
  | "cyber";

export type QuoteRunStatus =
  | "pending"
  | "running"
  | "completed"
  | "partial"
  | "failed";

export type CarrierResultStatus =
  | "queued"
  | "running"
  | "extracting"
  | "completed"
  | "failed";

// ---- Core Interfaces ----

export interface BusinessProfile {
  _id?: ObjectId;
  userId?: ObjectId | null;       // null in v1 (no auth)

  // Step 1: Business basics
  name: string;                   // "Mario's Pizza LLC"
  industry: string;               // "Restaurant / Food Service"
  entityType: EntityType;
  zip: string;                    // "10001"
  state: string;                  // "NY" (derived from ZIP)

  // Step 2: Business details
  annualRevenue: number;          // 500000
  employeeCount: number;          // 8
  yearsInBusiness: number;        // 3
  hasClaimsHistory: boolean;      // false

  // Step 3: Coverage selection
  coverageTypes: CoverageType[];  // ["gl", "bop"]

  createdAt: Date;
  updatedAt: Date;
}

export interface NormalizedQuote {
  // All financial/limit fields are nullable — carriers may omit them
  // Returning null instead of 0 prevents silent ranking corruption
  monthlyPremium: number | null;
  annualPremium: number | null;
  coverageType: CoverageType;

  perOccurrenceLimit: number | null;
  aggregateLimit: number | null;
  deductible: number | null;

  includedCoverages: string[];
  exclusions: string[];

  quoteId?: string;
  validUntil?: Date;

  isPartial: boolean;             // true when some fields could not be extracted
  score?: number;                 // Computed by ranker (0-100)
  rank?: number;                  // Position after ranking (1 = best)
}

export interface CarrierResult {
  carrierId: string;              // "hartford"
  carrierName: string;            // "The Hartford"
  status: CarrierResultStatus;

  quote?: NormalizedQuote;        // Present when status is "completed"
  rawResponse?: Record<string, unknown>; // Raw JSON from TinyFish extraction
  error?: string;                 // Error message when status is "failed"
  retryCount: number;

  startedAt: Date;
  completedAt?: Date;
  creditsUsed: number;
}

export interface QuoteRun {
  _id?: ObjectId;
  userId?: ObjectId | null;

  businessProfileId: ObjectId;
  business: BusinessProfile;      // Denormalized snapshot at time of quote

  selectedCarriers: string[];
  carrierResults: CarrierResult[];

  status: QuoteRunStatus;
  creditsCost: number;

  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

export interface CreditLogEntry {
  _id?: ObjectId;
  quoteRunId: ObjectId;
  carrierId: string;
  creditsUsed: number;
  endpoint: "run" | "run-sse";
  timestamp: Date;
}
```

### MongoDB Connection Singleton

```typescript
// src/lib/db/mongodb.ts
// Source: mongodb.com/developer/languages/javascript/nextjs-with-mongodb (pattern adapted for v7 driver)
import { MongoClient, MongoClientOptions } from "mongodb";

if (!process.env.MONGODB_URI) {
  throw new Error("MONGODB_URI environment variable is not set");
}

const uri = process.env.MONGODB_URI;
const options: MongoClientOptions = {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
};

let clientPromise: Promise<MongoClient>;

if (process.env.NODE_ENV === "development") {
  // Attach to global to survive HMR reloads in development
  const globalWithMongo = global as typeof globalThis & {
    _mongoClientPromise?: Promise<MongoClient>;
  };
  if (!globalWithMongo._mongoClientPromise) {
    const client = new MongoClient(uri, options);
    globalWithMongo._mongoClientPromise = client.connect();
  }
  clientPromise = globalWithMongo._mongoClientPromise!;
} else {
  const client = new MongoClient(uri, options);
  clientPromise = client.connect();
}

export default clientPromise;

// Typed collection helper — usage: getCollection<QuoteRun>("quoteRuns")
export async function getCollection<T extends Record<string, unknown>>(
  name: string
) {
  const client = await clientPromise;
  return client.db(process.env.MONGODB_DB ?? "quotepilot").collection<T>(name);
}
```

### MongoDB Connection Verification Test Script

```typescript
// scripts/test-db.ts — Run with: npx ts-node scripts/test-db.ts
// NOT part of the Next.js app — just a one-time verification
import clientPromise from "../src/lib/db/mongodb";

async function main() {
  const client = await clientPromise;
  const db = client.db("quotepilot");

  // Write test document
  const result = await db.collection("_test").insertOne({
    message: "QuotePilot connection test",
    timestamp: new Date(),
  });
  console.log("Write succeeded:", result.insertedId);

  // Read it back
  const doc = await db.collection("_test").findOne({ _id: result.insertedId });
  console.log("Read succeeded:", doc);

  // Cleanup
  await db.collection("_test").deleteOne({ _id: result.insertedId });
  console.log("MongoDB connection singleton: VERIFIED");
  process.exit(0);
}

main().catch((err) => {
  console.error("MongoDB connection FAILED:", err);
  process.exit(1);
});
```

### Environment Variable Configuration

```
# .env.local (never commit to git)
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB=quotepilot
TINYFISH_API_KEY=your_api_key_here
TINYFISH_MOCK_MODE=true   # Start with mock mode enabled
NODE_ENV=development
```

```typescript
// src/lib/env.ts — Centralized env validation
export function getEnv(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (!value) {
    throw new Error(
      `Environment variable "${key}" is required but not set. ` +
      `Add it to .env.local for development or Vercel dashboard for production.`
    );
  }
  return value;
}

export const env = {
  mongodbUri: getEnv("MONGODB_URI"),
  mongodbDb: getEnv("MONGODB_DB", "quotepilot"),
  tinyfishApiKey: getEnv("TINYFISH_API_KEY"),
  tinyfishMockMode: process.env.TINYFISH_MOCK_MODE === "true",
} as const;
```

### Landing Page Shell

```typescript
// src/app/page.tsx
export default function HomePage() {
  return (
    <main className="container mx-auto px-4 py-16">
      <h1 className="text-4xl font-bold tracking-tight text-foreground">
        QuotePilot
      </h1>
      <p className="mt-4 text-lg text-muted-foreground">
        Real insurance quotes from 8 carriers, in minutes.
      </p>
      <div className="mt-8">
        <a
          href="/quote/new"
          className="inline-flex items-center rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Get Quotes
        </a>
      </div>
    </main>
  );
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `export const runtime = "edge"` on SSE route | Node.js runtime (default) + `export const maxDuration = 300` | April 2025 (Fluid Compute default) | SSE routes can now use MongoDB; Edge Runtime + MongoDB crashes in production |
| Tailwind `tailwind.config.ts` | `@import "tailwindcss"` + `@theme inline` in globals.css | Jan 2025 (Tailwind v4 stable) | No config file; all theming in CSS; shadcn init generates correct CSS-first setup |
| `useFormState` | `useActionState` | React 19 (Next.js 16 ships React 19) | `useFormState` removed; using it throws at runtime |
| `mongoose` for MongoDB | Raw `mongodb` driver v7 | Ongoing — but v7 adds native TypeScript generics | Better type safety without ODM overhead; required for Edge-safe code paths |
| `{ params }: { params: { id: string } }` | `{ params }: { params: Promise<{ id: string }> }` + `await params` | Next.js 16 | Sync params throws hard runtime error in Next.js 16 |
| `npx create-next-app` with Tailwind flag = v3 | Create with v3, then `npx @tailwindcss/upgrade@next` | v4 not yet the CLI default (Feb 2026) | Explicit upgrade required before shadcn init |
| `tailwindcss-animate` npm package | `tw-animate-css` | shadcn/ui updated Feb 2025 | Old package deprecated; shadcn init installs `tw-animate-css` automatically |
| `Authorization: Bearer ${key}` (SPEC.md) | `X-API-Key: ${key}` (TinyFish docs) | TinyFish v1 auth scheme | Wrong auth = 401 on every agent call; verify in Playground before Phase 2 client coding |

**Deprecated/outdated patterns in SPEC.md that must not be replicated in Phase 1 code:**
- `export const runtime = "edge"` on any route that touches MongoDB
- `{ params: { id: string } }` without `Promise` wrapper in dynamic routes
- Non-nullable `number` fields on `NormalizedQuote` (this is Phase 1's architectural decision)
- Sync `params` access without `await`

---

## Open Questions

1. **Does `create-next-app@latest` in Feb 2026 produce Next.js 16.1.6 or a newer patch?**
   - What we know: Stack research confirmed 16.1.6 as of Feb 2026
   - What's unclear: Patch releases may have landed since research was conducted
   - Recommendation: Run `npm show next version` after scaffolding and record the actual installed version. Accept any 16.x patch.

2. **Atlas M0 cluster URL format for `MONGODB_URI`**
   - What we know: Atlas M0 free clusters use the SRV connection string format
   - What's unclear: Whether the cluster name, username, and password from the Atlas dashboard will be auto-populated or require manual construction
   - Recommendation: Create the Atlas M0 cluster first, copy the connection string from "Connect > Drivers" in the Atlas UI, and paste directly into `.env.local`. Test with the verification script before proceeding.

3. **`MONGODB_DB` env var vs hardcoded database name**
   - What we know: The getCollection helper in the code examples uses `process.env.MONGODB_DB ?? "quotepilot"` as the database name
   - What's unclear: Whether a separate env var adds value at this stage
   - Recommendation: Use the env var pattern from the start (consistent with how `MONGODB_URI` is handled), defaulting to `"quotepilot"` so it works without explicit configuration.

4. **shadcn component selection for Phase 1 landing page**
   - What we know: Phase 1 only needs a landing page shell; full UI is Phase 3+
   - What's unclear: Whether to install a minimal set now or defer all component installs
   - Recommendation: Install only `card` and `button` in Phase 1. Installing too many now creates unused code and increases the initial diff size. Additional components are added in the phases that use them.

---

## Sources

### Primary (HIGH confidence)

- [Next.js 16 Release Blog](https://nextjs.org/blog/next-16) — Version requirements (Node.js 20.9+, TypeScript 5.1+), async params requirement, Turbopack default
- [Next.js App Router Installation Guide](https://nextjs.org/docs/app/getting-started/installation) — create-next-app flags and options (verified Feb 2026)
- [Vercel Fluid Compute Docs](https://vercel.com/docs/fluid-compute) — 300s duration on Hobby, default for new projects since April 2025
- [Tailwind CSS v4 Next.js Guide](https://tailwindcss.com/docs/guides/nextjs) — v4 PostCSS setup, `@import "tailwindcss"`, no config file required
- [shadcn/ui Tailwind v4 Docs](https://ui.shadcn.com/docs/tailwind-v4) — `@theme inline` setup, `tw-animate-css`, CLI auto-detects v4 for new projects
- [MongoDB Next.js Integration Guide](https://www.mongodb.com/developer/languages/javascript/nextjs-with-mongodb/) — Connection singleton pattern, global variable guard for HMR
- Prior stack research (STACK.md) — Full version compatibility matrix, confirmed against npm registry

### Secondary (MEDIUM confidence)

- [GitHub Discussion: vercel/next.js #75320](https://github.com/vercel/next.js/discussions/75320) — Confirms create-next-app still defaults to Tailwind v3 as of Feb 2026; v4 upgrade required manually
- [shadcnblocks.com: Tailwind v4 shadcn theming](https://www.shadcnblocks.com/blog/tailwind4-shadcn-themeing/) — CSS variable setup under Tailwind v4 `@theme inline`

### Tertiary (LOW confidence, flag for validation)

- Atlas M0 500-connection limit — Community-sourced; official Atlas docs page was inaccessible during prior research. Treat as directionally correct. Verify by monitoring Atlas connection count during development. The `maxPoolSize: 10` in the singleton implementation mitigates this regardless.

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — All versions verified against official npm registry and official docs. create-next-app Tailwind v3 default confirmed via GitHub discussion and official Tailwind docs.
- Architecture: HIGH — MongoDB singleton, TypeScript interface patterns, and Tailwind v4 CSS-first setup all have official documentation. The nullable numerics correction is architectural judgment supported by Phase 7 requirements analysis.
- Pitfalls: HIGH — HMR connection storm (MongoDB official docs), async params (Next.js 16 release notes), Tailwind v3 default (GitHub discussion + Tailwind official docs). Atlas network access pitfall is operational knowledge, MEDIUM.

**Research date:** 2026-02-23
**Valid until:** 2026-03-25 (stable ecosystem; shadcn/ui and Next.js patch releases unlikely to change these patterns)
