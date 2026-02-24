---
phase: 03-intake-wizard
plan: 01
subsystem: ui
tags: [react-hook-form, zod, shadcn, wizard, multi-step-form, tailwind, typescript]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: TypeScript types (BusinessProfile, EntityType, CoverageType) + shadcn card/button/badge

provides:
  - 4-step wizard shell at /quote/new with slide transitions and stepper bar
  - Zod v3 schema (businessProfileSchema) with per-step STEP_FIELDS map
  - 4 constants files: industries (20), mario-prefill, carrier-meta (8 carriers + difficulty)
  - WizardShell with single useForm + zodResolver + handleNext trigger() pattern
  - Placeholder Step1-4 components ready for Plans 02/03 to fill in
  - shadcn: form, input, select, label, popover, command, checkbox components

affects:
  - 03-02: step-components (Step1Basics, Step2Details replace placeholders)
  - 03-03: step-components (Step3Coverage, Step4Carriers replace placeholders)
  - 04-api: WizardShell onSubmit currently console.log — Phase 4 wires to POST /api/quote

# Tech tracking
tech-stack:
  added:
    - react-hook-form@7.71.2 (form state management)
    - "@hookform/resolvers@5.2.2 (zodResolver bridge)"
    - zipcodes-us@1.1.2 (client-side ZIP to state lookup — used in Plan 02)
    - shadcn form, input, select, label, popover, command, checkbox components
  patterns:
    - Single useForm instance + per-step trigger() for multi-step forms
    - zodResolver with @hookform/resolvers/zod import path (targets Zod v3 explicitly)
    - Pure Tailwind translate-x slide transitions (no Framer Motion)
    - Static CARRIER_META constant for Phase 3 client-side carrier picker (avoids DB call)
    - form.reset(MARIO_PREFILL) for demo prefill resets all fields simultaneously

key-files:
  created:
    - src/lib/validators/intake.ts (businessProfileSchema, BusinessProfileFormData, STEP_FIELDS)
    - src/lib/constants/industries.ts (INDUSTRIES array, 20 entries)
    - src/lib/constants/mario-prefill.ts (MARIO_PREFILL demo data)
    - src/lib/constants/carrier-meta.ts (CARRIER_META, DIFFICULTY_BADGE)
    - src/components/quote-form/WizardShell.tsx (core orchestrator, 200 lines)
    - src/components/quote-form/WizardStepper.tsx (numbered step indicator, 85 lines)
    - src/components/quote-form/Step1Basics.tsx (placeholder)
    - src/components/quote-form/Step2Details.tsx (placeholder)
    - src/components/quote-form/Step3Coverage.tsx (placeholder)
    - src/components/quote-form/Step4Carriers.tsx (placeholder)
    - src/app/quote/new/page.tsx (server component shell)
  modified:
    - package.json (react-hook-form, @hookform/resolvers, zipcodes-us added)
    - src/components/ui/ (form, input, select, label, popover, command, checkbox added)

key-decisions:
  - "@hookform/resolvers/zod import path (not /zod/v4) — targets Zod v3 explicitly per RESEARCH.md Pitfall 7"
  - "Static CARRIER_META constant for Phase 3 carrier picker — avoids API call, Phase 4+ can switch to GET /api/carriers"
  - "Active step div is relative (not absolute) in slide container — occupies flow and sets container height"
  - "Placeholder step components accept control+errors props so WizardShell compiles before Plans 02/03"
  - "Demo Prefill button in card header top-right as ghost button — always visible, not prominent"

patterns-established:
  - "Single useForm<T> + per-step trigger(STEP_FIELDS[step]) — canonical multi-step pattern"
  - "Step components receive (control, errors) props — no local form state, reads from shared form"
  - "STEP_FIELDS Record<number, keys[]> maps each step index to its field names for trigger()"

requirements-completed:
  - INTAKE-01
  - INTAKE-06
  - INTAKE-09

# Metrics
duration: 5min
completed: 2026-02-24
---

# Phase 3 Plan 01: Intake Wizard Shell Summary

**4-step wizard shell at /quote/new with Zod schema, slide transitions, and numbered stepper — react-hook-form single useForm instance + per-step trigger() pattern established**

## Performance

- **Duration:** 5 min
- **Started:** 2026-02-24T19:29:11Z
- **Completed:** 2026-02-24T19:34:00Z
- **Tasks:** 3
- **Files modified:** 15 (11 created, 4 modified)

## Accomplishments

- Wizard route `/quote/new` renders centered card with 4-step numbered stepper, slide transitions, Demo Prefill button, and working Back/Next/Get Quotes navigation
- Zod v3 schema with 11 fields across 4 steps + STEP_FIELDS map for per-step validation trigger()
- All 4 constants files: industries (20 entries), mario-prefill (all 8 carriers), carrier-meta (8 carriers with difficulty badges and estimated steps)
- shadcn UI components added: form, input, select, label, popover, command, checkbox

## Task Commits

Each task was committed atomically:

1. **Task 1: Install form dependencies and add shadcn UI components** - `6154588` (chore)
2. **Task 2: Create Zod validation schema and constants files** - `808a64e` (feat)
3. **Task 3: Create WizardShell, WizardStepper, and page route** - `833eabd` (feat)

## Files Created/Modified

- `src/lib/validators/intake.ts` - Zod v3 schema, BusinessProfileFormData type, STEP_FIELDS map
- `src/lib/constants/industries.ts` - INDUSTRIES const array (20 entries) + Industry type
- `src/lib/constants/mario-prefill.ts` - MARIO_PREFILL demo data (Mario's Pizza LLC, all 8 carriers)
- `src/lib/constants/carrier-meta.ts` - CarrierMeta interface, CARRIER_META (8 carriers), DIFFICULTY_BADGE
- `src/components/quote-form/WizardShell.tsx` - Core orchestrator (200 lines): useForm, step state, slide transitions, nav
- `src/components/quote-form/WizardStepper.tsx` - Numbered step indicator with checkmarks and connecting lines (85 lines)
- `src/components/quote-form/Step1Basics.tsx` - Placeholder (Plans 02 replaces)
- `src/components/quote-form/Step2Details.tsx` - Placeholder (Plans 02 replaces)
- `src/components/quote-form/Step3Coverage.tsx` - Placeholder (Plans 03 replaces)
- `src/components/quote-form/Step4Carriers.tsx` - Placeholder (Plans 03 replaces)
- `src/app/quote/new/page.tsx` - Server component shell with metadata
- `package.json` - react-hook-form@7.71.2, @hookform/resolvers@5.2.2, zipcodes-us@1.1.2 added
- `src/components/ui/` - form.tsx, input.tsx, select.tsx, label.tsx, popover.tsx, command.tsx, checkbox.tsx added

## Decisions Made

- Used `@hookform/resolvers/zod` import path (not `/zod/v4`) — explicitly targets Zod v3 per RESEARCH.md Pitfall 7; avoids version detection ambiguity in resolvers v5
- Static `CARRIER_META` constant for Phase 3 carrier picker — avoids DB roundtrip, Phase 4+ switches to GET /api/carriers when API routes are live
- Active step div uses `relative` positioning in slide container — occupies document flow and sets container height (absolute steps have zero height)
- Placeholder step components accept `control: Control<T>` and `errors: FieldErrors<T>` props — WizardShell compiles now, Plans 02/03 replace bodies without changing interface

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None - all packages installed cleanly, TypeScript compiled with no errors on first attempt.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- WizardShell is the complete orchestrator — Plans 02/03 only need to replace placeholder step component bodies
- STEP_FIELDS maps are already defined — step validation works even with placeholder content
- MARIO_PREFILL and CARRIER_META constants are ready for Plans 02/03 step implementations
- `/quote/new` builds as static route — will become dynamic when Phase 4 wires onSubmit to POST /api/quote

## Self-Check: PASSED

All created files verified present on disk. All task commits verified in git history.

| Check | Result |
|-------|--------|
| src/lib/validators/intake.ts | FOUND |
| src/lib/constants/industries.ts | FOUND |
| src/lib/constants/mario-prefill.ts | FOUND |
| src/lib/constants/carrier-meta.ts | FOUND |
| src/components/quote-form/WizardShell.tsx | FOUND |
| src/components/quote-form/WizardStepper.tsx | FOUND |
| src/app/quote/new/page.tsx | FOUND |
| Commit 6154588 (Task 1) | FOUND |
| Commit 808a64e (Task 2) | FOUND |
| Commit 833eabd (Task 3) | FOUND |

---
*Phase: 03-intake-wizard*
*Completed: 2026-02-24*
