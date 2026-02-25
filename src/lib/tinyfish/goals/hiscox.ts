/**
 * Hiscox goal template — fully implemented (Phase 6 carrier).
 *
 * Builds a step-by-step natural language goal string for the TinyFish Web Agent
 * to navigate hiscox.com/small-business-insurance and extract a GL quote.
 *
 * Key requirements (from CONTEXT.md):
 * - Explicit URL and step-by-step navigation instructions
 * - Stop at quote results page — do NOT click Buy/Purchase
 * - Must end with "Return result in JSON format" (TinyFish-specific requirement)
 * - monthlyPremium and annualPremium are must-extract fields
 * - Single natural-language string (not a structured multi-step object)
 *
 * Validate in TinyFish Playground before using API credits:
 * copy the output of buildHiscoxGoal() into the Playground with Mario's Pizza data.
 */

import type { BusinessProfile } from "@/types";

/**
 * Maps EntityType values to human-readable labels that match Hiscox's form options.
 */
function entityLabel(entityType: string): string {
  const map: Record<string, string> = {
    llc: "Limited Liability Company (LLC)",
    corporation: "Corporation",
    sole_proprietorship: "Sole Proprietorship",
    partnership: "Partnership",
  };
  return map[entityType] ?? entityType;
}

/**
 * Builds a Hiscox general liability quote goal for the given business profile.
 *
 * Returns a single long natural-language string with all step-by-step instructions
 * and business data interpolated. Safe to log — does not contain API keys or secrets.
 *
 * @example
 * const goal = buildHiscoxGoal({
 *   name: "Mario's Pizza LLC",
 *   entityType: "llc",
 *   zip: "10001",
 *   annualRevenue: 500000,
 *   employeeCount: 8,
 *   yearsInBusiness: 3,
 *   hasClaimsHistory: false,
 *   // ...other required fields
 * });
 */
export function buildHiscoxGoal(business: BusinessProfile): string {
  return `
Navigate to https://www.hiscox.com/small-business-insurance

Click "Get a Quote" or "Start a Quote" to begin the quoting process.

When asked for your ZIP code or location, enter: ${business.zip}

Select "Restaurant" or "Food Service" as the industry or business type (choose the closest matching option).

Select "General Liability" as the coverage type when prompted.

Fill in the business information form with these exact values:
- Business Name: ${business.name}
- Business Entity Type: ${entityLabel(business.entityType)}
- ZIP Code: ${business.zip}
- Annual Revenue: $${business.annualRevenue.toLocaleString()}
- Number of Employees: ${business.employeeCount}
- Years in Business: ${business.yearsInBusiness}
- Any claims in the past 3 years: ${business.hasClaimsHistory ? "Yes" : "No"}

Click "Next" or "Continue" on every form step to advance through all pages.
Do NOT click "Buy", "Purchase", or "Get Policy" — stop at the quote results page.

If the form asks for any information not listed above, use reasonable defaults for a small NYC restaurant.
If prompted about Professional Services, Errors & Omissions (E&O), or other add-on coverages, decline them and continue.
If a CAPTCHA appears, solve it to continue.

Once you reach the quote results page and can see the premium amount:

Return result in JSON format:
{
  "carrier": "hiscox",
  "monthlyPremium": <number — monthly premium in dollars, REQUIRED>,
  "annualPremium": <number — annual premium in dollars, REQUIRED>,
  "perOccurrenceLimit": <number or null — per-occurrence limit in dollars>,
  "aggregateLimit": <number or null — aggregate limit in dollars>,
  "deductible": <number or null — deductible in dollars>,
  "includedCoverages": [<list of coverage names as strings, empty array if not visible>],
  "exclusions": [<list of excluded items as strings, empty array if not listed>],
  "quoteId": "<quote reference number as string if visible on page, otherwise null>",
  "validUntil": "<quote expiration date as ISO 8601 string (YYYY-MM-DD) if visible, otherwise null>"
}

monthlyPremium and annualPremium are required — extract them even if other fields are not visible on the page.
All other fields are optional and should be null if not displayed.
`.trim();
}
