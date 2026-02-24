# QuotePilot

Agentic commercial insurance quoting engine — orchestrates TinyFish Web Agents to fetch real quotes from 8 carriers in parallel.

## References

- **[SPEC.md](./SPEC.md)** — Canonical project specification (product requirements + engineering details + milestones)
- **[QuotePilot_Architecture_Blueprint.docx](./QuotePilot_Architecture_Blueprint.docx)** — Original architecture blueprint

## Tech Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 + shadcn/ui · TinyFish API · MongoDB Atlas · Vercel · SSE

## Key Conventions

### Architecture
- Monorepo: frontend, API routes, and business logic all in `src/`
- API routes at `src/app/api/` — REST endpoints for quote management
- SSE streaming route uses **Node.js runtime** with `maxDuration=300` + Vercel Fluid Compute (NOT Edge Runtime — incompatible with MongoDB driver)
- Parallel carrier execution via `Promise.all` wrapped in `waitUntil()` from `@vercel/functions`

### Goal Templates (`src/lib/tinyfish/goals/`)
- One file per carrier (e.g., `hartford.ts`, `hiscox.ts`)
- Each exports a `buildXxxGoal(business: BusinessProfile): string` function
- Templates are natural language instructions — the product's defensive IP moat
- Test in TinyFish Playground (free) before using API credits

### Data Flow
```
BusinessProfile → Goal Template → TinyFish Agent → Raw JSON → Normalizer → Ranker → Dashboard
```

### Folder Structure
```
src/
├── app/              # Pages + API routes
├── lib/
│   ├── tinyfish/     # Client, stream parser, goal templates
│   ├── carriers/     # Registry + field mapping
│   ├── db/           # MongoDB connection + models
│   ├── comparison/   # Normalizer + ranker
│   └── credits.ts    # Credit budget tracking
├── components/       # React components (quote-form/, dashboard/, ui/)
├── types/            # TypeScript interfaces
└── hooks/            # React hooks (useQuoteStream)
```

### Ranking Algorithm
Weighted composite: price (40%) · coverage (30%) · deductible (15%) · reputation (15%)

## Test Business

**Mario's Pizza LLC** — Restaurant, NYC (10001), $500K revenue, 8 employees, 3 years, no claims. Works on all 8 carriers.

## Target Carriers

Hartford (P0) · Hiscox (P0) · biBerk (P0) · Next Insurance (P1) · Thimble (P1) · Simply Business (P1) · Progressive (P2) · CoverWallet (P2)

## Development Milestones

1. **First Carrier, First Quote** — Hartford end-to-end
2. **Three Carriers in Parallel** — Hartford + Hiscox + biBerk with SSE streaming
3. **Comparison Engine + 5-8 Carriers** — Normalizer, ranker, full matrix
4. **Demo Day Polish** — Branding, error recovery, animations, deployment

## Environment Variables

Required: `TINYFISH_API_KEY`, `MONGODB_URI` — see SPEC.md Appendix D for full reference.
