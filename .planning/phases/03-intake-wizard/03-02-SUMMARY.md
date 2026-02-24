---
phase: 03-intake-wizard
plan: 02
subsystem: ui
tags: [react-hook-form, zod, shadcn, combobox, popover, command, zipcodes-us, wizard, form-fields, typescript]

# Dependency graph
requires:
  - phase: 03-intake-wizard
    plan: 01
    provides: WizardShell with FormProvider, placeholder Step1/Step2 components, Zod schema, shadcn form/input/select/popover/command/checkbox components

provides:
  - IndustryCombobox: shadcn Popover+Command searchable dropdown (controlled, receives value/onChange/onBlur)
  - Step1Basics: 5-field business basics form (name, industry combobox, entity type select, ZIP, auto-filled state)
  - Step2Details: 4-field business details form (revenue with $X,XXX formatting, employees, years, claims checkbox)
  - ZIP-to-state auto-fill via dynamic import zipcodes-us find() on blur
  - Revenue currency formatting via toLocaleString en-US USD on blur with Demo Prefill sync via useEffect

affects:
  - 03-03: Step3Coverage and Step4Carriers remain as placeholders — identical pattern to replace
  - 04-api: WizardShell onSubmit currently console.log — all Step 1 + 2 data now collected correctly

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Dynamic import zipcodes-us to avoid bundling large ZIP dataset upfront (inside onBlur handler)
    - useFormContext() in step components to access setValue — available because WizardShell uses <Form> (FormProvider)
    - RevenueField extracted as named component to use useState/useEffect inside FormField render prop correctly
    - Controlled combobox pattern: IndustryCombobox receives value/onChange/onBlur from parent FormField render prop

key-files:
  created:
    - src/components/quote-form/IndustryCombobox.tsx (searchable industry dropdown, 76 lines)
  modified:
    - src/components/quote-form/Step1Basics.tsx (full implementation replacing placeholder, 158 lines)
    - src/components/quote-form/Step2Details.tsx (full implementation replacing placeholder, 172 lines)

key-decisions:
  - "Dynamic import zipcodes-us inside ZIP onBlur handler — avoids bundling large dataset at page load; acceptable UX latency since onBlur is user-triggered"
  - "Use find() + stateCode (2-letter) from zipcodes-us — plan said lookup()/result.state but actual API is find()/result.stateCode; both semantically correct"
  - "RevenueField extracted as separate named component — useState/useEffect in FormField render callback works but extracting makes hooks intent clearer"
  - "Claims history as labeled checkbox with conditional border styling — cleaner than toggle pair for the clean wizard aesthetic"

patterns-established:
  - "Dynamic import inside client-side event handlers for large datasets (zipcodes-us, ~5MB)"
  - "useFormContext() for cross-field setValue in step components — no setValue prop drilling needed"
  - "Extract sub-components for FormField renders that need local state/effects"

requirements-completed:
  - INTAKE-01
  - INTAKE-02
  - INTAKE-03
  - INTAKE-06

# Metrics
duration: 3min
completed: 2026-02-24
---

# Phase 3 Plan 02: Intake Wizard Step 1 + Step 2 Summary

**Searchable IndustryCombobox + Step1Basics with ZIP-to-state auto-fill (zipcodes-us dynamic import) + Step2Details with $X,XXX revenue formatting and claims checkbox**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-24T19:39:45Z
- **Completed:** 2026-02-24T19:42:31Z
- **Tasks:** 2
- **Files modified:** 3 (1 created, 2 replaced)

## Accomplishments

- IndustryCombobox: shadcn Popover+Command searchable dropdown filtering 20 industries on keystroke, check icon on selected item
- Step1Basics: business name, industry combobox, entity type select (4 options), ZIP (maxLength=5) with auto-fill that sets stateCode on blur; invalid/unknown ZIP makes state editable for manual input
- Step2Details: revenue Input with local displayRevenue state, formats to `$X,XXX` on blur, syncs via useEffect when Demo Prefill resets form; employees/years as number inputs; claims history as labeled checkbox with red-tinted border when checked

## Task Commits

Each task was committed atomically:

1. **Task 1: IndustryCombobox and Step1Basics with ZIP-to-state auto-fill** - `5031b8c` (feat)
2. **Task 2: Step2Details with revenue formatting and claims toggle** - `f96f94a` (feat)

**Plan metadata:** `(docs commit — see below)`

## Files Created/Modified

- `src/components/quote-form/IndustryCombobox.tsx` - Reusable searchable combobox using shadcn Popover+Command, controlled via value/onChange/onBlur props (76 lines)
- `src/components/quote-form/Step1Basics.tsx` - Full Step 1 implementation: 5 fields with labels, ZIP-to-state auto-fill, useFormContext for setValue (158 lines)
- `src/components/quote-form/Step2Details.tsx` - Full Step 2 implementation: revenue formatting, number inputs, styled claims checkbox (172 lines)

## Decisions Made

- Used `find()` + `result.stateCode` from zipcodes-us rather than plan's `lookup()` + `result.state` — the actual published API exports `find()` returning `{ stateCode, isValid, ... }` where `stateCode` is the 2-letter abbreviation. Semantically identical result.
- Dynamic import for zipcodes-us inside the ZIP `onBlur` handler — keeps the large ZIP dataset out of initial page JS bundle. Acceptable latency since it's only triggered by user interaction.
- Extracted `RevenueField` as a named component to avoid ESLint rules-of-hooks warnings for `useState`/`useEffect` inside a FormField render callback.
- Claims history as a styled labeled checkbox (not a toggle button pair) — simpler, accessible, fits the wizard's clean aesthetic.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - API Correction] Used correct zipcodes-us API (find/stateCode vs lookup/state)**
- **Found during:** Task 1 (Step1Basics implementation)
- **Issue:** Plan referenced `lookup()` and `result.state` but the actual zipcodes-us@1.1.2 package exports `find()` returning `ZipLookupResult` with `stateCode` (2-letter) and `state` (full name). The plan's `result.state` would return the full state name ("New York") instead of the abbreviation ("NY").
- **Fix:** Used `find(zip)` and `result.stateCode` — semantically correct 2-letter abbreviation for the state form field
- **Files modified:** `src/components/quote-form/Step1Basics.tsx`
- **Verification:** TypeScript compiles clean, build passes
- **Committed in:** `5031b8c` (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 - Bug/API correction)
**Impact on plan:** Required fix — using `result.state` would put "New York" in a maxLength=2 field and fail Zod validation (max 2 chars).

## Issues Encountered

None — TypeScript compiled on first attempt, build passed cleanly.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Step 1 and Step 2 fully functional with all BusinessProfile fields from steps 0 and 1
- Step 3 (Coverage) and Step 4 (Carriers) still use Plan 01 placeholder bodies — Plan 03 replaces them
- Demo Prefill populates all Step 1 + 2 fields correctly via form.reset(MARIO_PREFILL)
- IndustryCombobox reusable if needed elsewhere
- Build is static at /quote/new — Phase 4 wires onSubmit to POST /api/quote

## Self-Check: PASSED

| Check | Result |
|-------|--------|
| src/components/quote-form/IndustryCombobox.tsx | FOUND |
| src/components/quote-form/Step1Basics.tsx | FOUND |
| src/components/quote-form/Step2Details.tsx | FOUND |
| Commit 5031b8c (Task 1) | FOUND |
| Commit f96f94a (Task 2) | FOUND |
| npm run build | PASSED |
| npx tsc --noEmit | PASSED |

---
*Phase: 03-intake-wizard*
*Completed: 2026-02-24*
