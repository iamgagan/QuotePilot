---
phase: 06-parallel-execution-and-p0-carriers
plan: 02
subsystem: api
tags: [tinyfish, normalizer, goal-template, hiscox, biberk, vitest, typescript]

# Dependency graph
requires:
  - phase: 02-tinyfish-integration
    provides: Hartford goal template and normalizer pattern established
  - phase: 06-parallel-execution-and-p0-carriers
    provides: Plan 06-01 Hiscox/biBerk mock fixture premium values

provides:
  - buildHiscoxGoal() — fully implemented step-by-step GL navigation goal for Hiscox
  - buildBiberkGoal() — fully implemented step-by-step GL navigation goal for biBerk (direct GL URL)
  - normalizeHiscox() — defensive NormalizedQuote extractor for Hiscox raw JSON
  - normalizeBiberk() — defensive NormalizedQuote extractor for biBerk raw JSON
  - 22 unit tests covering happy path, edge cases, and partial quote detection

affects:
  - 06-parallel-execution-and-p0-carriers (plans 03+, wire parallel execution with all P0 goals)
  - 07-comparison-engine (normalizers feed ranker directly)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Goal template pattern: entityLabel helper + step-by-step navigation + JSON extraction schema + safety instructions (no Buy/Purchase, decline add-ons, solve CAPTCHA)
    - Normalizer pattern: extractNumber() private function strips $, commas, whitespace; isPartial = monthlyPremium===null||annualPremium===null
    - Test pattern: describe/it blocks per normalizer function, test both happy path and edge cases (null premiums, string currency, missing arrays, invalid dates)

key-files:
  created:
    - src/lib/tinyfish/goals/hiscox.ts
    - src/lib/tinyfish/goals/biberk.ts
    - src/lib/carriers/normalizers/hiscox.ts
    - src/lib/carriers/normalizers/biberk.ts
    - src/lib/__tests__/normalizers.test.ts
  modified: []

key-decisions:
  - "Hiscox goal uses https://www.hiscox.com/small-business-insurance (homepage) — avoids direct deep links that may break; Get a Quote CTA initiates GL flow"
  - "biBerk goal uses https://www.biberk.com/get-a-quote/general-liability-protection-coverage (direct GL URL) — avoids ambiguity per RESEARCH.md"
  - "Both normalizers are private extractNumber() (not exported) — tested indirectly through public normalize functions; plan explicitly stated this"
  - "Hiscox goal includes specific add-on decline instruction: Professional Services and E&O; biBerk goal includes Liquor Liability and Hired/Non-Owned Auto"
  - "All 5 goal+normalizer files follow Hartford pattern exactly — consistent IP moat structure, same JSON schema, same safety instructions"

patterns-established:
  - "All P0 carrier goal templates follow identical structure: navigate URL, fill business fields, click Next/Continue, decline add-ons, solve CAPTCHA, return JSON"
  - "All normalizers use private extractNumber() pattern: strips currency formatting, returns null on invalid, never returns 0 or NaN for missing data"
  - "isPartial flag prevents ranking corruption: requires both monthlyPremium AND annualPremium to be non-null"

requirements-completed: [CARR-02, CARR-03]

# Metrics
duration: 3min
completed: 2026-02-25
---

# Phase 6 Plan 02: Hiscox and biBerk Goal Templates and Normalizers Summary

**Hiscox and biBerk goal templates (step-by-step GL navigation) and defensive normalizers (extractNumber pattern) implemented, replacing Phase 2 stubs — enables mock-mode execution for all 3 P0 carriers**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-25T15:45:46Z
- **Completed:** 2026-02-25T15:48:00Z
- **Tasks:** 2
- **Files modified:** 5 (2 goal templates replaced, 2 normalizers replaced, 1 test file created)

## Accomplishments

- Replaced Hiscox goal template stub with full natural-language navigation instructions for hiscox.com GL quoting flow
- Replaced biBerk goal template stub with full navigation instructions using direct GL URL (biberk.com/get-a-quote/general-liability-protection-coverage)
- Replaced both normalizer stubs with defensive extractNumber-based NormalizedQuote extraction
- Created 22 unit tests across two describe blocks (normalizeHiscox: 12, normalizeBiberk: 10) covering happy path, string currency values, null/missing fields, and partial quote detection

## Task Commits

Each task was committed atomically:

1. **Task 1: Hiscox and biBerk goal templates** - `0aac72a` (feat)
2. **Task 2: Hiscox and biBerk normalizers with unit tests** - `3b24837` (feat)

## Files Created/Modified

- `src/lib/tinyfish/goals/hiscox.ts` — Replaced stub: full GL quoting goal, entityLabel helper, interpolates all business fields, declines Professional Services/E&O add-ons
- `src/lib/tinyfish/goals/biberk.ts` — Replaced stub: full GL quoting goal with direct GL URL, declines Liquor Liability/Hired Non-Owned Auto add-ons
- `src/lib/carriers/normalizers/hiscox.ts` — Replaced stub: defensive normalizeHiscox() with private extractNumber(), string array filtering, Date parsing, isPartial detection
- `src/lib/carriers/normalizers/biberk.ts` — Replaced stub: defensive normalizeBiberk() identical pattern, coverageType: "gl"
- `src/lib/__tests__/normalizers.test.ts` — New: 22 vitest unit tests for both normalizers

## Decisions Made

- Hiscox goal uses the homepage URL (not a deep-link) because the Get a Quote CTA initializes the GL flow correctly; deep links may break with navigation changes
- biBerk goal uses the direct GL URL per RESEARCH.md recommendation to avoid product type ambiguity
- extractNumber() kept as private function per plan specification — tests verify it indirectly through normalizeHiscox/normalizeBiberk
- Hiscox add-on instructions explicitly name Professional Services and E&O (known Hiscox upsell); biBerk instructions name Liquor Liability and Hired/Non-Owned Auto (known biBerk upsells)

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- All 3 P0 goal templates now operational: hartford, hiscox, biberk
- All 3 P0 normalizers now operational: normalizeHartford, normalizeHiscox, normalizeBiberk
- goals/index.ts dispatcher already routes to hiscox and biberk (no changes needed)
- Ready for Plan 06-03: wire parallel SSE execution for all 3 P0 carriers

---
*Phase: 06-parallel-execution-and-p0-carriers*
*Completed: 2026-02-25*
