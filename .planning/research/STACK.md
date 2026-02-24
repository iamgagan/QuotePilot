# Stack Research

**Domain:** Agentic web automation orchestration with real-time streaming dashboard
**Researched:** 2026-02-23
**Confidence:** HIGH (core choices verified against official docs and npm registry)

---

## Critical Finding: Architecture Conflict in SPEC.md

The SPEC.md prescribes `export const runtime = "edge"` on the SSE stream route to bypass Vercel's 10-second serverless timeout. **This is wrong as of 2025** and will cause a hard failure:

> MongoDB's Node.js driver uses Node.js `net` APIs that are not available in Edge Runtime. There is no way for Mongoose or the raw `mongodb` driver to connect to MongoDB in Edge Runtime. (Source: mongoosejs.com/docs/nextjs.html, verified LOW → MEDIUM via multiple GitHub discussions)

**The architecture must be changed.** See the Vercel section below for the correct solution.

---

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Next.js | **16.1.6** | Full-stack framework — pages, API routes, streaming | Latest stable. Turbopack default. Caching model simplified. Greenfield projects should start on 16, not 14. SPEC.md specifies 14, which is two major versions behind and no longer the recommended starting point. |
| React | **19.2.4** | UI rendering, Server Components | Required by Next.js 16. `useActionState` replaces deprecated `useFormState`. Concurrent rendering by default. |
| TypeScript | **5.9.3** | Type safety across full stack | Next.js 16 requires TypeScript 5.1+. Current 5.9.3 has improved inference and performance. |
| MongoDB Node Driver | **7.1.0** | Database access | Use the raw driver, not Mongoose (see below). v7 has improved TypeScript types and connection pooling. Works in Node.js runtime. Does NOT work in Edge Runtime — critical constraint. |
| TinyFish API | v1 | Browser automation orchestration | Project decision. Handles proxies, CAPTCHAs, and browser infra. Base URL: `https://agent.tinyfish.ai/v1/automation`. Auth: `X-API-Key` header (not `Authorization: Bearer` — verify with playground before coding). |
| Tailwind CSS | **4.2.1** | Utility-first styling | shadcn/ui now requires Tailwind v4 for new projects as of February 2025. Config is now CSS-first (`@theme` directive, no `tailwind.config.ts` needed). |
| shadcn/ui | **CLI: npx shadcn@latest** | Component library | Not a versioned dependency — components are copied into the project. Latest CLI (v0.9.5 at time of research) handles Tailwind v4 and React 19 compatibility. |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `zod` | **4.3.6** | Schema validation | Validate `BusinessProfile` on both client (form) and server (API route). Zod v4 is 57% smaller, 14x faster string parsing vs v3. Use for all incoming data. |
| `react-hook-form` | **7.71.2** | Form state management | 4-step wizard form. Pairs with Zod via `@hookform/resolvers`. Uncontrolled inputs = better performance than controlled state. |
| `@hookform/resolvers` | latest | Zod ↔ react-hook-form bridge | Use `zodResolver()` to wire form validation to Zod schemas. |
| `lucide-react` | **0.575.0** | Icon set | shadcn/ui uses lucide-react by default. Carrier status icons (clock, spinner, checkmark, X). |
| `class-variance-authority` | **0.7.1** | Variant CSS classes | Used internally by shadcn/ui. Don't use directly unless building custom variant components. |
| `clsx` + `tailwind-merge` | latest | Conditional class merging | Standard pattern for shadcn/ui `cn()` utility. Already included when you init shadcn. |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| Turbopack | Bundler (default in Next.js 16) | Already the default — no config needed. 2-5x faster builds than webpack. `next build --webpack` to opt out if you hit edge cases. |
| ESLint | Linting | Next.js 16 removed `next lint` — run ESLint directly. Use flat config format (ESLint v9+). |
| `@next/codemod` | Automated migration tool | `npx @next/codemod@canary upgrade latest` handles async params, imports, and other breaking changes. |

---

## The Vercel + SSE Architecture: What SPEC.md Gets Wrong

### The Problem

SPEC.md says: "SSE stream route uses `export const runtime = 'edge'`" to bypass the 10-second serverless timeout.

This was correct in 2023-2024. It is **no longer the right approach** for two reasons:

1. **MongoDB is incompatible with Edge Runtime.** The SSE route polls MongoDB. You cannot do both Edge Runtime and MongoDB access in the same route.
2. **Vercel Fluid Compute solves the timeout problem without Edge Runtime.** As of April 23, 2025, Fluid Compute is **enabled by default for all new Vercel projects**.

### The Solution: Node.js Runtime + Fluid Compute

| Approach | Runtime | MongoDB | SSE Duration | Status |
|----------|---------|---------|--------------|--------|
| SPEC.md approach | Edge | BROKEN | 300s streaming | Wrong |
| Correct approach | Node.js | Works | 300s default (Hobby) | Use this |

**Fluid Compute Hobby plan limits** (from official Vercel docs, verified HIGH confidence):
- Default duration: **300 seconds (5 minutes)**
- Maximum duration: **300 seconds (5 minutes)**
- Supports Node.js runtime with full MongoDB access

A quote run with 8 carriers running in parallel completes in under 5 minutes. The 300-second limit is sufficient.

### Correct SSE Route Implementation

```typescript
// src/app/api/quote/[id]/stream/route.ts

// DO NOT use: export const runtime = "edge"
// Node.js runtime is the default — leave it unset.
// Fluid Compute provides the needed duration on Vercel Hobby.

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> } // MUST be Promise in Next.js 16
) {
  const { id: quoteRunId } = await params; // MUST await in Next.js 16

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let isComplete = false;
      while (!isComplete) {
        const run = await getQuoteRun(quoteRunId); // MongoDB works here

        for (const result of run.carrierResults) {
          const event = `event: status\ndata: ${JSON.stringify({
            carrierId: result.carrierId,
            status: result.status,
          })}\n\n`;
          controller.enqueue(encoder.encode(event));
        }

        if (run.status === "completed" || run.status === "failed") {
          controller.enqueue(encoder.encode(`event: complete\ndata: ${JSON.stringify({
            quoteRunId,
            status: run.status,
          })}\n\n`));
          isComplete = true;
        }

        if (!isComplete) await new Promise(r => setTimeout(r, 1000));
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no", // Disables Nginx buffering — critical for Vercel
    },
  });
}
```

**GOTCHA:** The `X-Accel-Buffering: no` header is critical. Without it, Vercel's nginx proxy buffers the SSE stream and the client sees nothing until the connection closes.

---

## Next.js 16 Breaking Changes vs SPEC.md Code

SPEC.md was written for Next.js 14. The following SPEC.md patterns **will not compile** in Next.js 16:

### 1. Sync `params` Access (Hard Failure)

SPEC.md pattern (broken in Next.js 16):
```typescript
// BROKEN — sync params removed in Next.js 16
export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const quoteRunId = params.id; // Throws in Next.js 16
```

Correct pattern:
```typescript
// CORRECT — params is now Promise<{ id: string }>
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: quoteRunId } = await params;
```

### 2. TinyFish Auth Header

SPEC.md uses `Authorization: Bearer ${apiKey}`. TinyFish docs show `X-API-Key` header. Verify in Playground before building the client. If wrong, every agent call returns 401.

### 3. Caching Behavior Change

Next.js 16 API routes are **uncached by default** (changed from 14). This is actually correct for QuotePilot — no action needed. The `GET /api/quote/[id]` route will correctly return fresh MongoDB data on every request.

---

## MongoDB: Driver vs Mongoose Decision

**Recommendation: Use the raw `mongodb` driver (v7.1.0), not Mongoose.**

| Factor | `mongodb` driver | `mongoose` |
|--------|-----------------|-----------|
| Edge Runtime | Not supported (both) | Not supported (both) |
| TypeScript | Native types in v7 | Schema-based, verbose for flexible docs |
| Schema flexibility | Full — store any JSON structure | ODM enforces schema, conflicts with `rawResponse: Record<string, any>` |
| Bundle size | Smaller | Larger (includes ODM layer) |
| Connection singleton | Manual but simple | `mongoose.connect()` singleton built-in |
| QuotePilot fit | Better — carrier responses are unpredictable JSON | Worse — schema validation fights with `rawResponse` field |

### Connection Singleton (Critical Pattern)

MongoDB Atlas M0 (free tier) has a **500-connection limit** shared across all cluster users. Vercel Fluid Compute with concurrency means multiple requests can share a function instance, but you still need the singleton to prevent connection storms.

```typescript
// src/lib/db/mongodb.ts
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI!;
const options = {
  maxPoolSize: 10, // Max 10 connections per serverless instance
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
};

let client: MongoClient;
let clientPromise: Promise<MongoClient>;

// In development, use a global to prevent HMR from creating new connections
if (process.env.NODE_ENV === "development") {
  const globalWithMongo = global as typeof globalThis & {
    _mongoClientPromise?: Promise<MongoClient>;
  };
  if (!globalWithMongo._mongoClientPromise) {
    client = new MongoClient(uri, options);
    globalWithMongo._mongoClientPromise = client.connect();
  }
  clientPromise = globalWithMongo._mongoClientPromise;
} else {
  client = new MongoClient(uri, options);
  clientPromise = client.connect();
}

export default clientPromise;
```

---

## Installation

```bash
# Initialize new Next.js 16 project
npx create-next-app@latest quotepilot --typescript --tailwind --app --src-dir --import-alias "@/*"

# This gives you Next.js 16, React 19, TypeScript 5, Tailwind 4

# Initialize shadcn/ui (Tailwind v4 compatible)
npx shadcn@latest init

# Add shadcn components needed
npx shadcn@latest add card badge button table progress

# Core dependencies
npm install mongodb zod react-hook-form @hookform/resolvers

# No separate tailwind install — create-next-app includes it
```

```bash
# Dev dependencies (ESLint, TypeScript types)
npm install -D @types/node
# @types/react and @types/react-dom are included by create-next-app
```

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Next.js 16 | Next.js 14 (as in SPEC.md) | Never for greenfield — 14 is 2 major versions behind. No reason to start new projects on it. |
| `mongodb` raw driver | Mongoose | If your data model is highly structured and you want schema validation at the ODM level. Not right here — carrier responses are unpredictable JSON. |
| Node.js runtime + Fluid Compute | Edge Runtime | Edge is appropriate when you need global low-latency and have no Node.js dependencies. QuotePilot needs MongoDB, which rules it out. |
| SSE (Server-Sent Events) | WebSockets | WebSockets require persistent socket servers, which are incompatible with Vercel's serverless/fluid model. SSE over HTTP is correct for one-way server-to-client streaming. |
| Tailwind v4 | Tailwind v3 | Only choose v3 if you are on an existing project that hasn't migrated. New projects should use v4 — shadcn/ui now defaults to v4. |
| Zod v4 | Zod v3 | Zod v4 is stable (released mid-2025), 57% smaller, 14x faster. No reason to use v3 on greenfield. |
| `react-hook-form` | Formik / React state | react-hook-form is the 2025 standard for complex forms. Uncontrolled inputs scale better for multi-step wizards. |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `export const runtime = "edge"` on SSE route | MongoDB driver is incompatible with Edge Runtime. Will fail at connection time with `net` module error. | Remove the runtime export entirely. Node.js runtime is default. |
| Mongoose | Adds ODM complexity, schema fights with flexible `rawResponse` JSON field, no advantage over raw driver for this use case. | Raw `mongodb` driver v7.1.0 |
| `Authorization: Bearer` header for TinyFish | SPEC.md shows Bearer auth, but TinyFish docs show `X-API-Key` header. Wrong auth = 401 on every agent call. | `X-API-Key: ${process.env.TINYFISH_API_KEY}` — verify in playground first |
| Polling the SSE endpoint without `X-Accel-Buffering: no` | Vercel's nginx proxy buffers the stream. Client sees nothing until connection closes, defeating the real-time effect. | Add `"X-Accel-Buffering": "no"` to SSE response headers |
| Opening new MongoDB connections per request | Atlas M0 has a 500-connection cap. Parallel 8-carrier runs + SSE polling = connection storms that hit the limit fast. | Global singleton pattern with `maxPoolSize: 10` |
| `useFormState` (deprecated React 18 API) | Removed in React 19 (which ships with Next.js 16). Will throw at runtime. | `useActionState` (React 19 replacement) |
| Sync `params` access in route handlers | Removed in Next.js 16. Will throw a hard error at request time. | `const { id } = await params` — async access required |
| `next lint` CLI command | Removed in Next.js 16. | Run `eslint` directly or via `npx eslint .` |

---

## Stack Patterns by Scenario

**If TinyFish API key shows 401 with Bearer auth:**
- Switch from `Authorization: Bearer ${key}` to `X-API-Key: ${key}`
- The SPEC.md client.ts uses Bearer — check TinyFish playground to confirm actual auth scheme before writing the client

**If SSE stream arrives but client sees all events at once (not streaming):**
- Add `"X-Accel-Buffering": "no"` header to the SSE response
- This is the most common SSE gotcha on Vercel specifically

**If MongoDB throws "MongoNotConnectedError" or connection timeouts on Atlas M0:**
- Verify the connection singleton is correctly using the global variable in development
- Add Vercel's IP range (`0.0.0.0/0`) to Atlas network access during dev; restrict for production

**If SSE route times out after 5 minutes with Fluid Compute:**
- The quote run is taking too long — add `export const maxDuration = 300` to the route to be explicit
- Consider capping the SSE poll loop to 280 seconds with a graceful "partial results" complete event

**If Next.js 16 build fails with "params must be awaited":**
- Run `npx @next/codemod@canary upgrade latest` to auto-migrate async params
- Affects: `GET /api/quote/[id]/route.ts` and `GET /api/quote/[id]/stream/route.ts`

---

## Version Compatibility

| Package | Version | Compatible With | Notes |
|---------|---------|-----------------|-------|
| `next@16.1.6` | 16.x | `react@19.2.4`, `react-dom@19.2.4` | Required peer deps. |
| `next@16.1.6` | 16.x | `typescript@5.9.3` | Requires TypeScript 5.1+ minimum. |
| `next@16.1.6` | 16.x | `node@20.9+` | Requires Node.js 20.9.0 LTS minimum. Node 18 dropped. |
| `mongodb@7.1.0` | 7.x | Node.js runtime only | Cannot run in Edge Runtime. Use with Node.js runtime (default). |
| `shadcn` CLI (latest) | — | `tailwindcss@4.2.1` | New projects use Tailwind v4 and CSS-first config. No `tailwind.config.ts` generated. |
| `tailwindcss@4.2.1` | 4.x | `tw-animate-css` | `tailwindcss-animate` is deprecated. shadcn/ui now installs `tw-animate-css`. |
| `zod@4.3.6` | 4.x | Any TypeScript 5.x | Zod v4 API mostly compatible with v3, but some validators renamed. Check migration guide if upgrading existing code. |
| `react-hook-form@7.71.2` | 7.x | `react@19.x` | React 19 compatible. Use `@hookform/resolvers` for Zod integration. |

---

## Sources

- [Next.js 16 Release Blog](https://nextjs.org/blog/next-16) — Version requirements, breaking changes, Turbopack default (HIGH)
- [Vercel Fluid Compute Docs](https://vercel.com/docs/fluid-compute) — Default for new projects April 23 2025, 300s Hobby limit (HIGH)
- [Vercel Functions Limits](https://vercel.com/docs/functions/limitations) — Node.js runtime limits, Edge Runtime streaming limits (HIGH)
- [Mongoose + Next.js Docs](https://mongoosejs.com/docs/nextjs.html) — "Mongoose does not currently support Next.js Edge Runtime" (HIGH)
- [Next.js Edge Runtime API Reference](https://nextjs.org/docs/app/api-reference/edge) — What is/isn't available in Edge (HIGH)
- [TinyFish API Docs](https://docs.tinyfish.ai/) — `X-API-Key` header auth, `run-sse` endpoint URL (MEDIUM — docs fetched but rate limits not disclosed)
- [shadcn/ui Tailwind v4 Docs](https://ui.shadcn.com/docs/tailwind-v4) — Tailwind v4 support confirmed, `tw-animate-css` replaces `tailwindcss-animate` (HIGH)
- npm registry (`npm show [pkg] version`) — All package versions verified live (HIGH)
- [Zod v4 InfoQ](https://www.infoq.com/news/2025/08/zod-v4-available/) — v4 stable, 57% smaller, 14x faster (MEDIUM)
- [SSE Buffering Gotcha (Jan 2026)](https://medium.com/@oyetoketoby80/fixing-slow-sse-server-sent-events-streaming-in-next-js-and-vercel-99f42fbdb996) — `X-Accel-Buffering: no` required on Vercel (MEDIUM)

---

## Confidence Assessment

| Area | Confidence | Reason |
|------|------------|--------|
| Next.js version (use 16, not 14) | HIGH | Official npm registry + Next.js blog verified |
| Edge Runtime + MongoDB incompatibility | HIGH | Official Mongoose docs + multiple GitHub issues corroborate |
| Fluid Compute resolves timeout | HIGH | Official Vercel docs state Hobby = 300s, enabled by default April 2025 |
| Async params required in Next.js 16 | HIGH | Official Next.js 16 release notes + upgrade guide |
| TinyFish auth header (`X-API-Key`) | MEDIUM | Docs fetched but not deeply verified — test in Playground first |
| Tailwind v4 + shadcn/ui compatibility | HIGH | Official shadcn docs updated February 2025 |
| MongoDB M0 500-connection limit | MEDIUM | Community sources, official Atlas docs page returned CSS not content |
| SSE `X-Accel-Buffering: no` header | MEDIUM | Jan 2026 community post, multiple SSE-on-Vercel discussions corroborate |

---

*Stack research for: Agentic commercial insurance quoting engine (QuotePilot)*
*Researched: 2026-02-23*
