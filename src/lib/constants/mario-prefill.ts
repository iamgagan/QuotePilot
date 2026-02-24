// Mario's Pizza LLC demo prefill data for one-click wizard reset.
// Usage: form.reset(MARIO_PREFILL) in WizardShell.handleDemoPrefill()
// Test business: Restaurant, NYC 10001, $500K revenue, 8 employees, 3 years, no claims.
// All 8 carriers selected so the demo shows the full comparison dashboard.

import type { BusinessProfileFormData } from "@/lib/validators/intake";

export const MARIO_PREFILL: BusinessProfileFormData = {
  // Step 1: Business Basics
  name: "Mario's Pizza LLC",
  industry: "Restaurant / Food Service",
  entityType: "llc",
  zip: "10001",
  state: "NY",

  // Step 2: Business Details
  annualRevenue: 500000,
  employeeCount: 8,
  yearsInBusiness: 3,
  hasClaimsHistory: false,

  // Step 3: Coverage Selection
  coverageTypes: ["gl", "bop"],

  // Step 4: All 8 carriers selected
  selectedCarriers: [
    "hartford",
    "hiscox",
    "biberk",
    "next-insurance",
    "thimble",
    "simply-business",
    "progressive",
    "coverwallet",
  ],
};
