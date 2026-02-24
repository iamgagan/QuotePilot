// Preliminary list — validate against carrier dropdowns in Phase 5+ Playground testing.
// SPEC says "~20 industries validated to work across all 8 carriers" but does not enumerate them.
// This list is derived from test businesses in SPEC + common small business categories.
// Flag any carriers that reject specific industries during Phase 5-8 Playground runs.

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

export type Industry = (typeof INDUSTRIES)[number];
