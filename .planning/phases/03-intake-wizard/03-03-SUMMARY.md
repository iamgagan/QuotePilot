---
phase: 03-intake-wizard
plan: 03
subsystem: ui
tags: [react-hook-form, zod, shadcn, wizard, coverage-selection, carrier-picker, toggle-cards, typescript, tailwind]

# Dependency graph
requires:
  - phase: 03-intake-wizard
    plan: 01
    provides: WizardShell with FormProvider, placeholder Step3/Step4 components, Zod schema, CARRIER_META constant, shadcn form/input/badge components
  - phase: 03-intake-wizard
    plan: 02
    provides: Step1Basics and Step2Details fully implemented — confirmed single useForm + control/errors prop pattern for step components

provides:
  - Step3Coverage: 5 coverage type toggle cards with plain-language labels, 2-column grid, at-least-one validation
  - Step4Carriers: 8 carrier cards in responsive grid, color-coded difficulty badges (Easy/Medium/Hard), Select All / Deselect All text links
  - Complete 4-step intake wizard end-to-end: basics -> details -> coverage -> carriers -> console.log on submit
  - Demo Prefill populates all fields across all 4 steps in one click via form.reset(MARIO_PREFILL)
  - Visual user verification of the complete wizard flow (all 14 checks approved)

affects:
  - 04-api: WizardShell onSubmit currently console.log BusinessProfileFormData — Phase 4 wires to POST /api/quote
  - 04-api: selectedCarriers array in form data drives which carrier agents to dispatch

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Toggle card UX for multi-select arrays — clickable cards with primary border + checkmark on selection, neutral border when deselected
    - FormField + Controller pattern for array fields (coverageTypes, selectedCarriers) — toggle value in/out on click, field.onChange([...updated])
    - CARRIER_META + DIFFICULTY_BADGE constants drive Step4 rendering — no hardcoded carrier data in component
    - Select All / Deselect All as text links (cursor-pointer, not buttons) — field.onChange([...allIds]) and field.onChange([])

key-files:
  created: []
  modified:
    - src/components/quote-form/Step3Coverage.tsx (full implementation replacing placeholder, ~90 lines)
    - src/components/quote-form/Step4Carriers.tsx (full implementation replacing placeholder, ~120 lines)

key-decisions:
  - "Toggle card UX for coverage types — more visual and tactile than plain checkboxes, fits the clean wizard aesthetic per CONTEXT.md"
  - "Select All / Deselect All as text links (not buttons) — less dominant visually, clear affordance, consistent with CONTEXT.md spec for carrier picker"
  - "Logo placeholder as colored div with carrier initial letter — avoids external image dependencies for Phase 3; Phase 7+ can swap in real logos"
  - "CARRIER_META import drives all 8 carrier cards declaratively — no carrier data hardcoded in component, consistent with Plan 01 decision"

patterns-established:
  - "Toggle card for array fields: map over options, check includes(), toggle in/out of array, field.onChange([...updated])"
  - "Color-coded difficulty badge via DIFFICULTY_BADGE[carrier.difficulty] — Easy (green), Medium (yellow), Hard (red)"

requirements-completed:
  - INTAKE-04
  - INTAKE-05
  - INTAKE-07
  - INTAKE-08

# Metrics
duration: 5min
completed: 2026-02-24
---

# Phase 3 Plan 03: Intake Wizard Step 3 + Step 4 Summary

**Step3Coverage (5 coverage toggle cards with plain-language labels + at-least-one validation) + Step4Carriers (8 carrier cards with color-coded difficulty badges + Select All/Deselect All) — complete 4-step intake wizard verified end-to-end**

## Performance

- **Duration:** 5 min
- **Started:** 2026-02-24T19:39:59Z
- **Completed:** 2026-02-24T19:45:00Z
- **Tasks:** 3 (2 auto + 1 human-verify checkpoint)
- **Files modified:** 2

## Accomplishments

- Step3Coverage: 5 coverage type toggle cards (GL, BOP, Workers Comp, Professional Liability, Cyber) with plain-language descriptions, 2-column desktop / 1-column mobile grid, at-least-one validation, FormField+Controller pattern for coverageTypes array
- Step4Carriers: 8 carrier cards in responsive 3-column grid, each showing logo placeholder, carrier name, color-coded difficulty badge (Easy=green, Medium=yellow, Hard=red), estimated steps count; Select All / Deselect All text links; at-least-one validation
- Complete 4-step wizard flow verified by user: all 14 end-to-end checks passed — stepper, field validation, ZIP auto-fill, revenue formatting, Demo Prefill across all steps, console.log on submit, slide transitions

## Task Commits

Each task was committed atomically:

1. **Task 1: Create Step3Coverage with coverage type multi-select** - `ef08e8e` (feat)
2. **Task 2: Create Step4Carriers with carrier picker grid, difficulty badges, and Select All/Deselect All** - `263b0bf` (feat)
3. **Task 3: Verify complete wizard flow end-to-end** - Human checkpoint — no code commit (user verification)

## Files Created/Modified

- `src/components/quote-form/Step3Coverage.tsx` - Full Step 3 implementation: 5 coverage toggle cards, plain-language labels/descriptions, 2-col grid, FormField+Controller for array, at-least-one error via FormMessage (~90 lines)
- `src/components/quote-form/Step4Carriers.tsx` - Full Step 4 implementation: 8 carrier cards from CARRIER_META, difficulty badge colors from DIFFICULTY_BADGE, logo placeholder divs, Select All/Deselect All text links, FormField+Controller for selectedCarriers array (~120 lines)

## Decisions Made

- Toggle card UX for coverage types rather than plain checkboxes — more visual and tactile, fits the clean one-thing-at-a-time wizard aesthetic
- Select All / Deselect All rendered as text links (`cursor-pointer` spans) rather than shadcn Button components — less visually dominant, matches CONTEXT.md spec
- Carrier logo placeholder as a colored `div` with the carrier's initial letter — avoids external image dependencies for Phase 3; Phase 7+ can swap in real carrier logos
- CARRIER_META + DIFFICULTY_BADGE constants from `@/lib/constants/carrier-meta` drive all 8 carrier cards declaratively — no carrier data hardcoded in component

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None - TypeScript compiled cleanly on first attempt, build passed, user approved all 14 verification checks.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Complete 4-step intake wizard at `/quote/new` is fully functional: all 9 INTAKE requirements satisfied across Plans 01-03
- `WizardShell.onSubmit` currently `console.log`s `BusinessProfileFormData` — Phase 4 wires this to `POST /api/quote` to create a quote session in MongoDB and initiate carrier agent dispatch
- `selectedCarriers` array in the submitted form data is ready for Phase 4+ agent dispatch loop
- Demo Prefill covers all 8 carriers so testing through the full pipeline will be straightforward
- Build is static at `/quote/new` — becomes dynamic in Phase 4 when the API route exists

## Self-Check: PASSED

| Check | Result |
|-------|--------|
| src/components/quote-form/Step3Coverage.tsx | FOUND |
| src/components/quote-form/Step4Carriers.tsx | FOUND |
| Commit ef08e8e (Task 1) | FOUND |
| Commit 263b0bf (Task 2) | FOUND |
| User checkpoint approval | CONFIRMED |

---
*Phase: 03-intake-wizard*
*Completed: 2026-02-24*
