---
phase: 02-tinyfish-integration
plan: 03
subsystem: carrier-registry-and-goals
tags: [carrier-registry, mongodb, goal-templates, tinyfish, normalizer, hartford]
dependency_graph:
  requires:
    - 01-02 (NormalizedQuote type, getCollection helper)
    - 01-03 (env validation)
  provides:
    - getCarriers() — carrier registry for API routes (Phase 4+)
    - buildGoal() — goal dispatcher for orchestration (Phase 4+)
    - normalize() — normalizer dispatcher for comparison (Phase 7)
    - normalizeHartford() — Phase 3 Hartford end-to-end integration
  affects:
    - Phase 3 (first carrier quote requires registry + Hartford goal + Hartford normalizer)
    - Phase 4 (SSE orchestration uses buildGoal dispatcher)
    - Phase 7 (comparison engine uses normalize dispatcher)
tech_stack:
  added: []
  patterns:
    - Lazy auto-seed with MongoDB unique index for race-condition safety
    - Dispatcher pattern (carrierId string → typed function) for both goals and normalizers
    - Defensive number extraction (null instead of NaN/0) for ranking integrity
    - Single natural-language goal string with interpolated business data for TinyFish
key_files:
  created:
    - src/lib/carriers/registry.ts
    - src/lib/carriers/seed.ts
    - src/lib/carriers/normalizers/index.ts
    - src/lib/carriers/normalizers/hartford.ts
    - src/lib/carriers/normalizers/hiscox.ts
    - src/lib/carriers/normalizers/biberk.ts
    - src/lib/carriers/normalizers/next-insurance.ts
    - src/lib/carriers/normalizers/thimble.ts
    - src/lib/carriers/normalizers/simply-business.ts
    - src/lib/carriers/normalizers/progressive.ts
    - src/lib/carriers/normalizers/coverwallet.ts
    - src/lib/tinyfish/goals/index.ts
    - src/lib/tinyfish/goals/hartford.ts
    - src/lib/tinyfish/goals/hiscox.ts
    - src/lib/tinyfish/goals/biberk.ts
    - src/lib/tinyfish/goals/next-insurance.ts
    - src/lib/tinyfish/goals/thimble.ts
    - src/lib/tinyfish/goals/simply-business.ts
    - src/lib/tinyfish/goals/progressive.ts
    - src/lib/tinyfish/goals/coverwallet.ts
  modified: []
decisions:
  - "Carrier interface defined in seed.ts and re-exported from registry.ts — avoids types/index.ts bloat for carrier-specific metadata that evolves in Phase 7+"
  - "extractNumber() strips currency symbols/commas before parseFloat — handles TinyFish returning '$1,000' strings as well as bare numbers"
  - "buildHartfordGoal() uses stealth browser profile hint in comments — reminder to caller to set browser_profile on the TinyFishRequest"
metrics:
  duration: "6 min"
  completed: "2026-02-24"
  tasks_completed: 3
  tasks_total: 3
  files_created: 20
  files_modified: 0
---

# Phase 2 Plan 3: Carrier Registry, Hartford Goal Template, and Normalizer Stubs Summary

**One-liner:** MongoDB-backed carrier registry with lazy auto-seed, fully-implemented Hartford GL goal template with step-by-step TinyFish instructions and required JSON schema, Hartford normalizer with defensive null extraction, and typed stubs for all 7 remaining carriers.

## What Was Built

### Task 1: Carrier Registry with Auto-Seed (commit: c0366db)

**src/lib/carriers/seed.ts** — Auto-seeds 8 default carriers on first boot:
- `DEFAULT_CARRIERS` array with all 8 carriers at correct priorities (3 P0, 3 P1, 2 P2)
- `Carrier` interface with: id, name, slug, priority, portalUrl, enabled, coverageTypes
- `seedCarriersIfEmpty()` creates a unique index on `id` field first, then inserts if empty
- Wraps `insertMany` in try/catch ignoring MongoDB error code 11000 (duplicate key) — prevents double-seed on concurrent startup race conditions

**src/lib/carriers/registry.ts** — Reads carriers from MongoDB:
- `getCarriers()` — lazy seed on first call, returns enabled carriers sorted by priority then name
- `getCarrierById(id)` — lazy seed, returns single carrier or null

### Task 2: Hartford Goal Template and Goal Builder Registry (commit: e5b7fa1)

**src/lib/tinyfish/goals/hartford.ts** — Full Hartford GL goal template:
- `buildHartfordGoal(business: BusinessProfile): string` — interpolates all business fields
- Explicit step-by-step instructions: URL, coverage selection, form fields, navigation
- `entityLabel()` helper maps EntityType enum values to Hartford display labels
- Contains literal phrase "Return result in JSON format" (TinyFish requirement)
- Includes full JSON schema: carrier, monthlyPremium, annualPremium, perOccurrenceLimit, aggregateLimit, deductible, includedCoverages, exclusions, quoteId, validUntil
- monthlyPremium and annualPremium marked as REQUIRED in schema

**src/lib/tinyfish/goals/index.ts** — Dispatcher:
- `buildGoal(carrierId, business)` routes to correct builder
- Throws descriptive error if carrierId not found

**7 carrier stubs** (hiscox, biberk, next-insurance, thimble, simply-business, progressive, coverwallet) — Each throws "not implemented" error.

### Task 3: Hartford Normalizer and Normalizer Stubs (commit: 60d5f77)

**src/lib/carriers/normalizers/hartford.ts** — Full Hartford normalizer:
- `normalizeHartford(raw: Record<string, unknown>): NormalizedQuote`
- `extractNumber(val: unknown): number | null` — returns null (never NaN/0) for missing/invalid data
- Strips `$` and `,` characters from string values before parseFloat
- Safe array extraction — filters non-string elements from includedCoverages and exclusions
- `validUntil` parsed as Date from ISO string, `undefined` if invalid or missing
- `isPartial = true` when monthlyPremium or annualPremium is null
- `coverageType: "gl"` hardcoded for Hartford Phase 2 (GL only)

**src/lib/carriers/normalizers/index.ts** — Dispatcher:
- `normalize(carrierId, raw)` routes to correct normalizer
- Throws descriptive error if carrierId not found

**7 normalizer stubs** (hiscox, biberk, next-insurance, thimble, simply-business, progressive, coverwallet) — Each throws "not implemented" error.

## Verification

All 7 criteria passed:

1. All files compile: `npx tsc --noEmit` — PASS (zero errors)
2. DEFAULT_CARRIERS has exactly 8 entries — PASS (3 P0 + 3 P1 + 2 P2)
3. Hartford goal includes "Return result in JSON format" — PASS (literal phrase present)
4. Hartford goal interpolates BusinessProfile fields — PASS (name, zip, revenue, employees, years, claims)
5. normalizeHartford handles missing fields gracefully — PASS (returns null, not 0 or NaN)
6. All stubs throw "not implemented" errors — PASS (7 goal stubs + 7 normalizer stubs)
7. `npm run build` passes with zero errors — PASS

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Missing client.ts caused TypeScript compilation error**
- **Found during:** Task 1 TypeScript verification
- **Issue:** `src/lib/tinyfish/stream-parser.ts` imports `TinyFishEvent` and `TinyFishResult` from `./client`, but `client.ts` was absent. This caused `tsc --noEmit` to fail on the first check.
- **Investigation:** Found that `client.ts` was supposed to be created in Plan 02-01, but only `stream-parser.ts`, `mock/fixtures.ts`, and `mock/delay.ts` existed from that plan. Running `cat` on `client.ts` revealed the file already existed with complete implementation — it had not been picked up by `find` due to a shell exit code issue.
- **Resolution:** No fix needed — the file was present and correctly implemented. The issue was a false alarm from the initial shell error. Full `npx tsc --noEmit` on the project (without specifying individual files) compiled cleanly immediately.
- **Files modified:** None

**2. [Rule 1 - Enhancement] extractNumber() strips currency symbols before parseFloat**
- **Found during:** Task 3 implementation
- **Issue:** TinyFish may return premium values as formatted strings like `"$1,234.50"` rather than bare numbers, depending on what the agent extracts from the page. The plan specified extracting string values with parseFloat but did not mention stripping formatting.
- **Fix:** Added `val.replace(/[$,\s]/g, "")` before `parseFloat()` in `extractNumber()`. This is defensive and has no downside — if the string is already clean it's a no-op.
- **Files modified:** `src/lib/carriers/normalizers/hartford.ts`

## Self-Check: PASSED

All 20 created files verified present on disk. All 3 task commits verified in git log.

| Check | Result |
|-------|--------|
| All 20 files exist on disk | PASS |
| Commit c0366db (Task 1: registry + seed) | FOUND |
| Commit e5b7fa1 (Task 2: Hartford goal + stubs) | FOUND |
| Commit 60d5f77 (Task 3: Hartford normalizer + stubs) | FOUND |
| `npx tsc --noEmit` | PASS (zero errors) |
| `npm run build` | PASS (zero errors) |
