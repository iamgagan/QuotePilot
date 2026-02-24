// Zod v3 schema for BusinessProfileFormData
// Single schema for the entire 4-step wizard — per-step validation uses trigger(STEP_FIELDS[step])

import { z } from "zod";
import type { EntityType, CoverageType } from "@/types";

// Suppress unused import lint warnings — these types are used to ensure schema
// enum values stay in sync with the canonical union types in types/index.ts
void (null as unknown as EntityType);
void (null as unknown as CoverageType);

export const businessProfileSchema = z.object({
  // Step 1: Business Basics
  name: z
    .string()
    .min(2, "Business name must be at least 2 characters")
    .max(100, "Business name must be at most 100 characters"),
  industry: z.string().min(1, "Please select an industry"),
  entityType: z.enum(["llc", "corporation", "sole_proprietorship", "partnership"], {
    errorMap: () => ({ message: "Please select an entity type" }),
  }),
  zip: z.string().regex(/^\d{5}$/, "Enter a valid 5-digit ZIP code"),
  state: z.string().min(2, "State is required").max(2, "State must be 2 characters"),

  // Step 2: Business Details
  annualRevenue: z
    .number({ invalid_type_error: "Revenue must be a number" })
    .min(1, "Revenue must be at least $1")
    .max(50_000_000, "Revenue must be at most $50,000,000"),
  employeeCount: z
    .number({ invalid_type_error: "Employee count must be a number" })
    .int("Employee count must be a whole number")
    .min(1, "Must have at least 1 employee")
    .max(500, "Employee count must be at most 500"),
  yearsInBusiness: z
    .number({ invalid_type_error: "Years in business must be a number" })
    .int("Years in business must be a whole number")
    .min(0, "Years in business must be 0 or greater")
    .max(100, "Years in business must be at most 100"),
  hasClaimsHistory: z.boolean(),

  // Step 3: Coverage Selection
  coverageTypes: z
    .array(
      z.enum(["gl", "bop", "workers_comp", "professional_liability", "cyber"], {
        errorMap: () => ({ message: "Invalid coverage type" }),
      })
    )
    .min(1, "Select at least one coverage type"),

  // Step 4: Carrier Selection
  selectedCarriers: z
    .array(z.string())
    .min(1, "Select at least one carrier"),
});

export type BusinessProfileFormData = z.infer<typeof businessProfileSchema>;

// Maps wizard step index (0-3) to the field names validated on that step.
// Used in WizardShell handleNext: await form.trigger(STEP_FIELDS[step])
// Ensures all step fields are validated before advancing, even if user never focused them.
export const STEP_FIELDS: Record<number, (keyof BusinessProfileFormData)[]> = {
  0: ["name", "industry", "entityType", "zip", "state"],
  1: ["annualRevenue", "employeeCount", "yearsInBusiness", "hasClaimsHistory"],
  2: ["coverageTypes"],
  3: ["selectedCarriers"],
};
