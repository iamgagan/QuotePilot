# Phase 3: Intake Wizard - Context

**Gathered:** 2026-02-24
**Status:** Ready for planning

<domain>
## Phase Boundary

Users can enter their business information through a guided 4-step wizard that validates input and lets them select carriers. The 4 steps are: (1) Business Basics, (2) Business Details, (3) Coverage Types, (4) Carrier Selection. Quote submission and results display are separate phases.

</domain>

<decisions>
## Implementation Decisions

### Wizard Layout & Flow
- Centered card layout on the page — single card with step content inside (Stripe/Typeform feel)
- Numbered stepper bar at the top: (1) Basics — (2) Details — (3) Coverage — (4) Carriers. Active step highlighted, completed steps get a checkmark
- Slide left/right transitions between steps (horizontal carousel-style)
- Back button on the left, Next button on the right at the card footer. Final step shows "Get Quotes" instead of Next
- Step 1 has no Back button

### Form Field Design
- Labels above inputs — visible labels, not floating or placeholder-only
- Industry selector: searchable dropdown (type to filter from ~20 industries)
- Entity type: standard dropdown (LLC, Corporation, Sole Proprietor, Partnership, etc.)
- Numeric fields (revenue, employees, years): plain text input with auto-formatting on blur (revenue gets $X,XXX format; employees and years are simple numbers)
- ZIP code: standard text input, state auto-fills on blur

### Validation Feedback
- Validation fires on blur (per field) and on submit (clicking Next)
- Invalid fields: red border + red error message text directly below the field
- Next button is always enabled — clicking it triggers validation and shows errors if invalid
- ZIP code validation: if invalid or not found, show error on ZIP field, let user type state manually (state field becomes editable text input)

### Carrier Picker
- Carriers displayed as cards in a grid (2-3 cards per row), click to select/deselect
- Each card shows: carrier name, logo placeholder, difficulty badge, estimated steps
- Difficulty shown as color badge (green=Easy, yellow=Medium, red=Hard) + "~N steps" text
- Select All / Deselect All as clickable text links above the carrier grid
- Demo Prefill button in the top-right corner of the card header — small secondary button/link, always visible but not prominent (dev/demo tool)

### Claude's Discretion
- Exact spacing, typography, and card dimensions
- Loading skeleton design
- Step indicator animation details
- Coverage type selection UX (checkboxes, toggle cards, etc.)
- Claims history field format (yes/no toggle, count input, etc.)

</decisions>

<specifics>
## Specific Ideas

- Wizard should feel focused and clean — one thing at a time, not overwhelming
- Demo Prefill populates ALL fields across ALL steps with Mario's Pizza LLC data in one click
- Carrier cards should make it easy to visually scan difficulty across all 8 carriers at once

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 03-intake-wizard*
*Context gathered: 2026-02-24*
