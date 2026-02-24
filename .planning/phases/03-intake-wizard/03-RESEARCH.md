# Phase 3: Intake Wizard - Research

**Researched:** 2026-02-24
**Domain:** React multi-step form, react-hook-form + Zod v3, shadcn/ui, ZIP-to-state lookup
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Wizard Layout & Flow**
- Centered card layout on the page — single card with step content inside (Stripe/Typeform feel)
- Numbered stepper bar at the top: (1) Basics — (2) Details — (3) Coverage — (4) Carriers. Active step highlighted, completed steps get a checkmark
- Slide left/right transitions between steps (horizontal carousel-style)
- Back button on the left, Next button on the right at the card footer. Final step shows "Get Quotes" instead of Next
- Step 1 has no Back button

**Form Field Design**
- Labels above inputs — visible labels, not floating or placeholder-only
- Industry selector: searchable dropdown (type to filter from ~20 industries)
- Entity type: standard dropdown (LLC, Corporation, Sole Proprietor, Partnership, etc.)
- Numeric fields (revenue, employees, years): plain text input with auto-formatting on blur (revenue gets $X,XXX format; employees and years are simple numbers)
- ZIP code: standard text input, state auto-fills on blur

**Validation Feedback**
- Validation fires on blur (per field) and on submit (clicking Next)
- Invalid fields: red border + red error message text directly below the field
- Next button is always enabled — clicking it triggers validation and shows errors if invalid
- ZIP code validation: if invalid or not found, show error on ZIP field, let user type state manually (state field becomes editable text input)

**Carrier Picker**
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

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| INTAKE-01 | User can enter business basics (name, industry, entity type, ZIP) in a guided wizard step | react-hook-form useForm + Zod step schema; shadcn Input + Select components |
| INTAKE-02 | State auto-fills from ZIP code on blur | `zipcodes-us` npm package (browser-compatible, TypeScript); onBlur handler calls lookup, setValue |
| INTAKE-03 | User can enter business details (revenue, employees, years in business, claims history) | react-hook-form controlled inputs; onBlur auto-formatting for currency; boolean toggle for claims |
| INTAKE-04 | User can select coverage types (GL, BOP, Workers Comp, Professional Liability, Cyber) | react-hook-form Controller + array state; at-least-one Zod refinement |
| INTAKE-05 | User can select/deselect carriers with Select All / Deselect All controls | Controlled array in useForm; setValue to toggle all |
| INTAKE-06 | Form validates inline with field-specific error messages | zodResolver + mode: "onBlur"; FormMessage renders errors under each field |
| INTAKE-07 | User can see carrier difficulty and estimated steps before selecting | Carrier metadata from SPEC Appendix A; hardcode in a static `carrierMeta` map |
| INTAKE-08 | Demo prefill button populates all fields with Mario's Pizza LLC test data (one-click demo setup) | form.reset(MARIO_PREFILL) resets all fields in one call; triggers re-render |
| INTAKE-09 | Industry selector uses a controlled list of 20 common industries validated to work across all 8 carriers | Static INDUSTRIES array in a constants file; Combobox (searchable select) from shadcn |
</phase_requirements>

---

## Summary

Phase 3 builds a purely client-side, 4-step intake wizard at `/quote/new`. The technology is well-understood: react-hook-form v7 (currently 7.71.x) with `@hookform/resolvers` v5 and the pre-installed Zod v3 (3.25.76). The critical architecture choice is **one `useForm` instance for the whole wizard** — the entire `BusinessProfile` shape is one Zod schema, and per-step validation uses `trigger(fieldNames[])` before advancing. This avoids state reconciliation complexity from separate-form-per-step approaches.

The project already has `shadcn/ui` installed with `card`, `button`, and `badge` components. Phase 3 needs to add `form`, `input`, `select`, and `label` via `npx shadcn add`. The searchable industry dropdown (INTAKE-09) requires a `combobox` pattern — shadcn does not ship a built-in `<Combobox>` component; instead, the pattern combines `Popover` + `Command` from shadcn. ZIP-to-state lookup uses the `zipcodes-us` npm package (TypeScript, browser-safe, ~1 MB uncompressed; loaded only on client). Slide transitions between steps are implemented in pure Tailwind CSS (`translate-x` + `transition-transform`) — no Framer Motion dependency needed.

The `Carrier` interface in `src/lib/carriers/seed.ts` lacks `difficulty` and `estimatedSteps` fields. These must be added to the interface and seed data (from SPEC Appendix A). The wizard does **not** call any API in Phase 3 — it collects and validates data, then emits a `BusinessProfile`-shaped object to a parent `onSubmit` handler. The `/api/quote` POST call happens in Phase 4.

**Primary recommendation:** Single `useForm` instance + per-step `trigger()` + shadcn Form primitives + pure Tailwind slide transitions.

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| react-hook-form | ^7.71.2 (latest stable) | Form state, registration, submit handling | Performance leader (uncontrolled inputs, minimal re-renders), v7 API is stable |
| @hookform/resolvers | ^5.2.2 (latest stable) | zodResolver bridge between RHF and Zod | Official integration maintained by RHF team |
| zod | ^3.25.76 (already installed) | Schema validation and TypeScript inference | Already in project; user decision: stay on v3 (v4 not compatible with resolvers yet) |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| zipcodes-us | ^1.1.2 | Client-side ZIP → state lookup | onBlur handler for ZIP field; no API key, browser-safe |
| shadcn form | (via `npx shadcn add`) | FormField, FormItem, FormLabel, FormControl, FormMessage | All form fields; provides accessible error display |
| shadcn input | (via `npx shadcn add`) | Styled text input | Name, ZIP, state, revenue, employees, years |
| shadcn select | (via `npx shadcn add`) | Styled dropdown | Entity type dropdown |
| shadcn label | (via `npx shadcn add`) | Accessible labels | Standalone labels outside Form wrapper if needed |
| shadcn popover + command | (via `npx shadcn add`) | Searchable combobox pattern | Industry selector (INTAKE-09) |
| shadcn checkbox | (via `npx shadcn add`) | Coverage type selection | Step 3 coverage checkboxes (one discretion option) |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| zipcodes-us (1.1.2, 4mo ago) | zippopotam.us free API | API adds network dependency + latency; CONTEXT.md implies instant auto-fill |
| zipcodes-us | zip-state (1.0.3, 3yr old) | zip-state is state-only, ~5KB; adequate if bundle size matters more than freshness |
| Tailwind translate-x transitions | Framer Motion | Framer Motion adds ~30KB gzip; Tailwind CSS transitions are sufficient for this use case |
| Single useForm instance + trigger() | Separate useForm per step | Per-step approach complicates merging data at submission; single instance is simpler |
| shadcn Popover+Command combobox | react-select or downshift | react-select adds external dep; shadcn pattern is already in the design system |

**Installation:**
```bash
npm install react-hook-form @hookform/resolvers zipcodes-us
npx shadcn add form input select label popover command checkbox
```

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── app/
│   └── quote/
│       └── new/
│           └── page.tsx           # Server component shell, imports WizardShell
├── components/
│   ├── quote-form/
│   │   ├── WizardShell.tsx        # "use client" — useForm, step state, slide animation
│   │   ├── WizardStepper.tsx      # Top step indicator bar (numbered, checkmark on complete)
│   │   ├── Step1Basics.tsx        # Fields: name, industry, ZIP, state, entityType
│   │   ├── Step2Details.tsx       # Fields: annualRevenue, employeeCount, yearsInBusiness, hasClaimsHistory
│   │   ├── Step3Coverage.tsx      # Coverage type multi-select
│   │   ├── Step4Carriers.tsx      # Carrier picker grid with difficulty badges
│   │   └── IndustryCombobox.tsx   # Popover+Command searchable dropdown
│   └── ui/                        # shadcn primitives (already exists)
├── lib/
│   ├── constants/
│   │   ├── industries.ts          # INDUSTRIES array (20 entries, string values)
│   │   └── mario-prefill.ts       # MARIO_PREFILL: BusinessProfile shape for demo reset
│   └── carriers/
│       └── seed.ts                # Add difficulty + estimatedSteps to Carrier interface
└── types/
    └── index.ts                   # BusinessProfile already defined here — no changes needed
```

### Pattern 1: Single useForm Instance + Per-Step trigger()

**What:** One `useForm<BusinessProfileFormData>` lives in `WizardShell`. All 4 step components receive `control` and `formState.errors` as props. Clicking Next calls `trigger(stepFields[currentStep])` — if invalid, RHF populates `errors` and the step components display them. Only the final step button calls `handleSubmit`.

**When to use:** Always for multi-step forms where all data submits in one POST at the end.

```typescript
// Source: react-hook-form advanced usage + official multi-step pattern
// WizardShell.tsx
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { businessProfileSchema } from "@/lib/validators/intake";
import type { BusinessProfileFormData } from "@/lib/validators/intake";

const STEP_FIELDS: Record<number, (keyof BusinessProfileFormData)[]> = {
  0: ["name", "industry", "entityType", "zip", "state"],
  1: ["annualRevenue", "employeeCount", "yearsInBusiness", "hasClaimsHistory"],
  2: ["coverageTypes"],
  3: ["selectedCarriers"],
};

export function WizardShell() {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<"forward" | "back">("forward");

  const form = useForm<BusinessProfileFormData>({
    resolver: zodResolver(businessProfileSchema),
    mode: "onBlur",
    defaultValues: {
      name: "",
      industry: "",
      entityType: "llc",
      zip: "",
      state: "",
      annualRevenue: 0,
      employeeCount: 1,
      yearsInBusiness: 0,
      hasClaimsHistory: false,
      coverageTypes: ["gl"],
      selectedCarriers: ["hartford", "hiscox", "biberk",
                         "next-insurance", "thimble", "simply-business",
                         "progressive", "coverwallet"],
    },
  });

  const handleNext = async () => {
    const isValid = await form.trigger(STEP_FIELDS[step]);
    if (!isValid) return;
    setDirection("forward");
    setStep((s) => s + 1);
  };

  const handleBack = () => {
    setDirection("back");
    setStep((s) => s - 1);
  };

  const onSubmit = (data: BusinessProfileFormData) => {
    // Phase 4: POST /api/quote
    console.log("Submit:", data);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        {/* Stepper, step content, footer nav */}
      </form>
    </Form>
  );
}
```

### Pattern 2: Zod Schema with Step-Aware Structure

**What:** One top-level Zod schema for the full `BusinessProfile`. Use `.refine()` for cross-field rules (e.g., at-least-one coverage). Fields are plain — no nested step objects — so `trigger(fieldArray)` works cleanly.

```typescript
// Source: Zod v3 docs + project types/index.ts
// src/lib/validators/intake.ts

import { z } from "zod";

export const businessProfileSchema = z.object({
  // Step 1
  name: z.string().min(2, "Business name must be at least 2 characters").max(100),
  industry: z.string().min(1, "Please select an industry"),
  entityType: z.enum(["llc", "corporation", "sole_proprietorship", "partnership"]),
  zip: z.string().regex(/^\d{5}$/, "Enter a valid 5-digit ZIP code"),
  state: z.string().min(2, "State is required").max(2),

  // Step 2
  annualRevenue: z.number().min(1, "Revenue must be at least $1").max(50_000_000),
  employeeCount: z.number().int().min(1).max(500),
  yearsInBusiness: z.number().int().min(0).max(100),
  hasClaimsHistory: z.boolean(),

  // Step 3
  coverageTypes: z.array(z.enum(["gl", "bop", "workers_comp", "professional_liability", "cyber"]))
    .min(1, "Select at least one coverage type"),

  // Step 4
  selectedCarriers: z.array(z.string()).min(1, "Select at least one carrier"),
});

export type BusinessProfileFormData = z.infer<typeof businessProfileSchema>;
```

### Pattern 3: Controlled Numeric Input with onBlur Formatting

**What:** Revenue is stored as a number in RHF but displayed as formatted string. Use a controlled local state for display, convert to number on blur.

```typescript
// Revenue field in Step2Details.tsx
<FormField
  control={form.control}
  name="annualRevenue"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Annual Revenue</FormLabel>
      <FormControl>
        <Input
          placeholder="$500,000"
          value={displayRevenue}
          onChange={(e) => setDisplayRevenue(e.target.value)}
          onBlur={() => {
            // Strip $, commas → parse float → store as number
            const raw = displayRevenue.replace(/[$,]/g, "");
            const num = parseFloat(raw) || 0;
            field.onChange(num);
            field.onBlur();
            // Re-format display
            setDisplayRevenue(num > 0 ? `$${num.toLocaleString()}` : "");
          }}
        />
      </FormControl>
      <FormMessage />
    </FormItem>
  )}
/>
```

### Pattern 4: ZIP → State Auto-Fill on Blur

**What:** On ZIP field blur, call `zipcodes-us` lookup. On match, `setValue("state", result.state, { shouldValidate: true })`. On miss, clear state and make it editable (controlled by local `stateEditable` boolean).

```typescript
// Step1Basics.tsx
import { lookup } from "zipcodes-us";

const handleZipBlur = (zip: string) => {
  if (/^\d{5}$/.test(zip)) {
    const result = lookup(zip);
    if (result) {
      form.setValue("state", result.state, { shouldValidate: true });
      setStateEditable(false);
    } else {
      form.setValue("state", "");
      setStateEditable(true); // ZIP not found — let user type state manually
    }
  }
};
```

### Pattern 5: Slide Transition (Pure Tailwind CSS)

**What:** The step content area is a `relative overflow-hidden` container. Each step is `absolute inset-0` with `transition-transform duration-300`. Active step is `translate-x-0`, incoming forward step starts at `translate-x-full` and animates to `0`, exiting step animates to `-translate-x-full`.

```tsx
// WizardShell.tsx — slide container
<div className="relative overflow-hidden">
  {STEPS.map((StepComponent, index) => (
    <div
      key={index}
      className={cn(
        "transition-transform duration-300 ease-in-out",
        index === step ? "translate-x-0" :
        index < step ? "-translate-x-full absolute inset-0" :
        "translate-x-full absolute inset-0"
      )}
    >
      <StepComponent control={form.control} errors={form.formState.errors} />
    </div>
  ))}
</div>
```

### Pattern 6: Demo Prefill

**What:** A single `form.reset(MARIO_PREFILL)` call resets all fields simultaneously. This is the correct RHF API — `reset` merges defaultValues with provided data and triggers re-render.

```typescript
// src/lib/constants/mario-prefill.ts
import type { BusinessProfileFormData } from "@/lib/validators/intake";

export const MARIO_PREFILL: BusinessProfileFormData = {
  name: "Mario's Pizza LLC",
  industry: "Restaurant / Food Service",
  entityType: "llc",
  zip: "10001",
  state: "NY",
  annualRevenue: 500000,
  employeeCount: 8,
  yearsInBusiness: 3,
  hasClaimsHistory: false,
  coverageTypes: ["gl", "bop"],
  selectedCarriers: ["hartford", "hiscox", "biberk",
                     "next-insurance", "thimble", "simply-business",
                     "progressive", "coverwallet"],
};
```

### Pattern 7: Carrier Metadata with Difficulty

**What:** The current `Carrier` interface in `seed.ts` lacks `difficulty` and `estimatedSteps`. These must be added and seeded with values from SPEC Appendix A. The carrier picker in Step 4 reads from a static copy (or from the DB via an API route).

**Carrier metadata from SPEC Appendix A:**

| Carrier ID | Difficulty | Steps |
|------------|-----------|-------|
| hartford | Medium | 5-7 |
| hiscox | Easy | 4-6 |
| biberk | Easy | 4-5 |
| next-insurance | Easy | 3-5 |
| thimble | Easy | 3-4 |
| simply-business | Medium | 4-6 |
| progressive | Hard | 6-8 |
| coverwallet | Medium | 5-7 |

**Decision needed:** The carrier picker in Step 4 needs this data client-side. Two options:
1. Add `difficulty` + `estimatedSteps` to the `Carrier` interface in `seed.ts` + MongoDB document (simplest, data comes from a GET /api/carriers endpoint)
2. Hardcode a static `CARRIER_META` map in a constants file (avoids API call in Phase 3)

**Recommendation:** Option 2 (static `CARRIER_META`) for Phase 3. Phase 4 introduces the API routes, so loading carriers from a DB endpoint is cleaner in Phase 4+. The carrier picker can use static data now and switch to dynamic later without changing the component interface.

### Anti-Patterns to Avoid

- **Separate `useForm` per step:** Merging 4 separate form states at submission is error-prone. Single instance + `trigger()` is cleaner.
- **`mode: "onChange"` for all fields:** Results in validation on every keystroke. Use `mode: "onBlur"` per CONTEXT.md decisions — validates when user leaves field.
- **Calling `handleSubmit` on intermediate steps:** Only the final step button submits. Intermediate "Next" buttons must be `type="button"` to prevent form submission.
- **Storing revenue as string in Zod schema:** Keep as `number` in schema. Display formatting is a presentation concern — use local display state.
- **Importing zipcodes-us in a Server Component:** It bundles ZIP data (~1MB). Must stay in a Client Component (`"use client"`) to avoid inflating the server bundle.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Field error display | Custom error message div with conditional rendering | shadcn `FormMessage` | Handles ARIA `aria-describedby` linking automatically |
| Form state management | Custom useState for each field | react-hook-form | Handles validation, dirty state, touched state, submit state |
| ZIP code database | Hardcoded state prefixes or external API | `zipcodes-us` | Full US ZIP database, TypeScript, browser-safe, no API key |
| Zod schema validation integration | Manual `schema.safeParse()` in submit handler | `zodResolver` from `@hookform/resolvers` | Integrates with RHF errors map so FormMessage auto-displays |
| Searchable dropdown | Custom filtered input + dropdown | shadcn `Popover` + `Command` | Keyboard nav, ARIA combobox role, accessible filtering built-in |

**Key insight:** shadcn form primitives handle all ARIA linking (aria-invalid, aria-describedby) automatically when used correctly. Hand-rolling error display breaks screen reader announcements.

---

## Common Pitfalls

### Pitfall 1: `mode: "onBlur"` Does Not Validate on First Next Click Without trigger()

**What goes wrong:** User skips a field (never blurs it), clicks Next — `onBlur` mode won't have fired for that field, so no error appears despite being required.
**Why it happens:** `mode: "onBlur"` only fires when the input receives and loses focus. Fields never focused are never validated.
**How to avoid:** Always call `await form.trigger(STEP_FIELDS[step])` on the Next click handler. `trigger()` forces validation of all specified fields regardless of whether they've been touched.
**Warning signs:** Required fields passing validation without user input.

### Pitfall 2: `type="submit"` on Intermediate Next Buttons

**What goes wrong:** All steps submit the form, bypassing per-step validation.
**Why it happens:** Any `<button>` inside a `<form>` without explicit `type="button"` defaults to `type="submit"`.
**How to avoid:** Intermediate Next buttons must be `type="button"`. Only the final "Get Quotes" button is `type="submit"`.

### Pitfall 3: zipcodes-us in a Server Component

**What goes wrong:** Large JSON data bundle (~1MB) included in server response instead of client bundle, or `window is not defined` crash.
**Why it happens:** The package bundles all US ZIP data as JSON. In a server component, Node.js would load this at request time.
**How to avoid:** Only import `zipcodes-us` inside a `"use client"` component. The component doing ZIP lookup (Step1Basics or WizardShell) must have `"use client"` directive.

### Pitfall 4: Revenue Field as String in RHF

**What goes wrong:** Zod schema expects `number`, but the input element stores strings. `zodResolver` throws type mismatch errors or silently fails.
**Why it happens:** HTML `<input type="text">` always returns strings. RHF does not coerce types.
**How to avoid:** Use a local `displayRevenue` string state for the input display. On blur, parse to number and call `field.onChange(parsedNumber)`. Alternatively, add `.transform()` to the Zod field: `z.string().transform((v) => parseFloat(v.replace(/[$,]/g, "")))` and use z.coerce patterns.

### Pitfall 5: Carrier Data Not Available Client-Side for Step 4

**What goes wrong:** Step 4 renders with no carrier cards because `getCarriers()` is a server-side async function and can't be called in a Client Component.
**Why it happens:** The carrier registry reads from MongoDB — only valid server-side.
**How to avoid:** Use the static `CARRIER_META` constant (see Pattern 7) for Phase 3. The component is fully self-contained without a DB roundtrip.

### Pitfall 6: form.reset() on Prefill Doesn't Persist Across Steps

**What goes wrong:** Prefill populates Step 1 fields visually but Step 2-4 fields remain empty.
**Why it happens:** React key-based reconciliation or stale closures in step components.
**How to avoid:** `form.reset(MARIO_PREFILL)` replaces the entire form state at once. All step components must read from `form.control` (not local state) — if they do, all fields update immediately. Do NOT initialize step component local state from `form.getValues()` in `useState` initializer (stale value).

### Pitfall 7: @hookform/resolvers v5 Zod Import Path

**What goes wrong:** GitHub issues show `@hookform/resolvers` v5 may require `import { z } from "zod/v4"` or throw errors if the resolver auto-detects Zod version incorrectly.
**Why it happens:** `@hookform/resolvers` v5.x added support for Zod v4, which ships alongside v3 in the `zod` package as `zod/v4`. The resolver may need explicit configuration.
**How to avoid:** After installing, import as `import { zodResolver } from "@hookform/resolvers/zod"` (not `/zod/v4`). The v3 import path `@hookform/resolvers/zod` explicitly targets Zod v3. If issues arise, pin `@hookform/resolvers@3.9.0` (last v3-only release) which has no v4 ambiguity.

---

## Code Examples

Verified patterns from official sources and project context:

### shadcn Form Wrapper with FormField + FormMessage

```typescript
// Source: https://ui.shadcn.com/docs/components/form
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";

// Inside WizardShell render:
<Form {...form}>
  <form onSubmit={form.handleSubmit(onSubmit)}>
    <FormField
      control={form.control}
      name="name"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Business Name</FormLabel>
          <FormControl>
            <Input placeholder="Mario's Pizza LLC" {...field} />
          </FormControl>
          <FormMessage /> {/* Renders Zod error message, styled red */}
        </FormItem>
      )}
    />
  </form>
</Form>
```

### shadcn Combobox (Popover + Command) for Industry

```typescript
// Source: https://ui.shadcn.com/docs/components/combobox
// Industry selector pattern — searchable dropdown
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

<FormField
  control={form.control}
  name="industry"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Industry</FormLabel>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <FormControl>
            <Button variant="outline" role="combobox">
              {field.value || "Select industry..."}
            </Button>
          </FormControl>
        </PopoverTrigger>
        <PopoverContent>
          <Command>
            <CommandInput placeholder="Search industries..." />
            <CommandList>
              {INDUSTRIES.map((ind) => (
                <CommandItem
                  key={ind}
                  onSelect={() => {
                    field.onChange(ind);
                    setOpen(false);
                  }}
                >
                  {ind}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <FormMessage />
    </FormItem>
  )}
/>
```

### Industries Constant (INTAKE-09)

```typescript
// Source: SPEC.md references + carrier-validated industry categories
// src/lib/constants/industries.ts

export const INDUSTRIES = [
  "Restaurant / Food Service",
  "Retail Store",
  "Professional Services / Consulting",
  "Construction / Contracting",
  "Healthcare / Medical",
  "Technology / Software",
  "Real Estate",
  "Auto Repair / Service",
  "Beauty / Personal Care",
  "Landscaping / Lawn Care",
  "Cleaning Services",
  "Fitness / Gym",
  "Photography / Media",
  "Accounting / Finance",
  "Legal Services",
  "Marketing / Advertising",
  "Transportation / Delivery",
  "Event Planning",
  "Education / Tutoring",
  "Manufacturing / Production",
] as const;

export type Industry = typeof INDUSTRIES[number];
```

Note: The SPEC mentions "~20 industries validated to work across all 8 carriers" but does not enumerate them. The list above is derived from the test businesses mentioned in SPEC (Restaurant, Professional Services, Auto Repair, Landscaping) and common small business categories. **This list should be validated against each carrier's form dropdown in Phase 5+ Playground testing.**

### Carrier Metadata Static Constant (for Step 4)

```typescript
// src/lib/constants/carrier-meta.ts
// Source: SPEC.md Appendix A — Carrier Reference Table

export type Difficulty = "Easy" | "Medium" | "Hard";

export interface CarrierMeta {
  id: string;
  name: string;
  difficulty: Difficulty;
  estimatedSteps: string; // "5-7"
  coverageTypes: string[];
}

export const CARRIER_META: CarrierMeta[] = [
  { id: "hartford",       name: "The Hartford",          difficulty: "Medium", estimatedSteps: "5-7", coverageTypes: ["GL", "BOP", "WC"] },
  { id: "hiscox",         name: "Hiscox",                difficulty: "Easy",   estimatedSteps: "4-6", coverageTypes: ["GL", "PL"] },
  { id: "biberk",         name: "biBerk",                difficulty: "Easy",   estimatedSteps: "4-5", coverageTypes: ["GL", "BOP", "WC"] },
  { id: "next-insurance", name: "Next Insurance",        difficulty: "Easy",   estimatedSteps: "3-5", coverageTypes: ["GL", "PL", "WC"] },
  { id: "thimble",        name: "Thimble",               difficulty: "Easy",   estimatedSteps: "3-4", coverageTypes: ["GL"] },
  { id: "simply-business",name: "Simply Business",       difficulty: "Medium", estimatedSteps: "4-6", coverageTypes: ["GL", "BOP", "PL"] },
  { id: "progressive",   name: "Progressive Commercial", difficulty: "Hard",   estimatedSteps: "6-8", coverageTypes: ["GL", "BOP", "WC"] },
  { id: "coverwallet",    name: "CoverWallet",           difficulty: "Medium", estimatedSteps: "5-7", coverageTypes: ["GL", "BOP", "PL", "Cyber"] },
];

export const DIFFICULTY_BADGE: Record<Difficulty, string> = {
  Easy:   "bg-green-100 text-green-700",
  Medium: "bg-yellow-100 text-yellow-700",
  Hard:   "bg-red-100 text-red-700",
};
```

### Extend Carrier Interface for Future DB Sync

```typescript
// Extend src/lib/carriers/seed.ts — add to Carrier interface
export interface Carrier {
  id: string;
  name: string;
  slug: string;
  priority: "P0" | "P1" | "P2";
  portalUrl: string;
  enabled: boolean;
  coverageTypes: string[];
  difficulty?: "Easy" | "Medium" | "Hard";  // ADD
  estimatedSteps?: string;                   // ADD e.g. "5-7"
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `react-hook-form` v6 `register` only | v7 `Controller` + shadcn Form primitives | 2021 (v7) | Controlled inputs now first-class; shadcn integration relies on Controller pattern |
| `@hookform/resolvers` v3 (Zod v3 only) | v5 (Zod v3 + v4 support) | Sep 2025 | Both work; use `/zod` import path to target v3 explicitly |
| Zod v3 standalone | Zod package ships both v3 and v4 paths | Mid-2025 | `import { z } from "zod"` is still v3; `import { z } from "zod/v4"` is v4 |
| Separate state library for multi-step (little-state-machine) | Single useForm + trigger() | ~2022 | Official RHF docs updated; no external state library needed |

**Deprecated/outdated:**
- `little-state-machine`: RHF docs used to recommend it for wizard forms. The single-useForm + trigger() pattern is now idiomatic and avoids an extra dependency.
- `react-select`: Widely used but adds ~25KB. shadcn Popover+Command covers the searchable dropdown use case within the design system.

---

## Open Questions

1. **@hookform/resolvers v5 + Zod v3 compatibility edge cases**
   - What we know: GitHub issues (#811, #4992) show some users hit module resolution errors when `@hookform/resolvers` v5 auto-detects Zod version. The `/zod` import path explicitly targets v3.
   - What's unclear: Whether v5.2.2 fully resolves the detection issue or if the project's Zod v3 (3.25.76) triggers any edge case.
   - Recommendation: Install `@hookform/resolvers@^5.2.2`, use `import { zodResolver } from "@hookform/resolvers/zod"`, and immediately write a smoke test. If issues arise, pin to `@hookform/resolvers@3.9.0`.

2. **Industry list validation against carriers**
   - What we know: SPEC says "20 common industries validated to work across all 8 carriers" but doesn't enumerate them. The 20 entries proposed above are informed by test business data in SPEC.
   - What's unclear: Whether specific industries trigger "ineligible" responses on any carrier (e.g., "Auto Repair" on Thimble).
   - Recommendation: Use the proposed list for Phase 3. INTAKE-09 validation against carriers is a Phase 5-8 concern (requires Playground runs). Flag the list as "preliminary" in code comments.

3. **zipcodes-us bundle size impact**
   - What we know: The package bundles all US ZIP data. Not yet measured in this project's Next.js bundle.
   - What's unclear: Exact gzip size in this project's build output.
   - Recommendation: Import with dynamic import or check if Next.js tree-shaking handles it: `const { lookup } = await import("zipcodes-us")` inside the onBlur handler. Measure bundle with `npm run build` after installing.

---

## Sources

### Primary (HIGH confidence)
- https://react-hook-form.com/advanced-usage — Wizard form pattern, trigger() usage
- https://react-hook-form.com/get-started — zodResolver + useForm pattern
- https://ui.shadcn.com/docs/components/form — FormField, FormItem, FormMessage usage
- https://ui.shadcn.com/docs/components/combobox — Popover+Command combobox pattern
- Project `src/types/index.ts` — BusinessProfile interface (ground truth for schema shape)
- Project `src/lib/carriers/seed.ts` — Carrier interface (confirmed no difficulty/estimatedSteps)
- Project `package.json` — Confirmed: zod 3.25.76 installed; react-hook-form NOT installed
- SPEC.md Appendix A (lines 1482-1491) — Carrier difficulty + steps data
- SPEC.md Flow 2 (lines 160-217) — Wizard field specs + validation rules

### Secondary (MEDIUM confidence)
- https://blog.logrocket.com/building-reusable-multi-step-form-react-hook-form-zod/ — trigger() per-step pattern, verified against RHF docs
- WebSearch: "@hookform/resolvers latest version 5.2.2, published Sep 2025" — version confirmed via npm search result
- WebSearch: "react-hook-form latest 7.71.2, published Feb 2026" — version confirmed via GitHub releases link

### Tertiary (LOW confidence)
- WebSearch: zipcodes-us v1.1.2, "browser-safe, TypeScript" — package claims confirmed but bundle size in Next.js 16 not directly measured; flagged in Open Questions

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — react-hook-form + zodResolver is the canonical pattern, verified via official docs; versions confirmed via npm search
- Architecture: HIGH — Single useForm + trigger() pattern confirmed in official advanced docs; shadcn Form primitives documented at ui.shadcn.com
- Pitfalls: HIGH — Type mismatch (#4), server component import (#3), onBlur gap (#1) are well-documented in RHF GitHub discussions

**Research date:** 2026-02-24
**Valid until:** 2026-03-24 (react-hook-form and @hookform/resolvers move fast; re-verify versions if > 30 days)
