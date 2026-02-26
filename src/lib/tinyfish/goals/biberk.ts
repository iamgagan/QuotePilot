/**
 * biBerk goal template — fully implemented (Phase 6 carrier).
 *
 * Builds a step-by-step natural language goal string for the TinyFish Web Agent
 * to navigate biberk.com and extract a GL quote.
 *
 * Key requirements (from CONTEXT.md):
 * - Explicit URL and step-by-step navigation instructions
 * - Use direct GL URL to avoid ambiguity (per RESEARCH.md)
 * - Stop at quote results page — do NOT click Buy/Purchase
 * - Must end with "Return result in JSON format" (TinyFish-specific requirement)
 * - monthlyPremium and annualPremium are must-extract fields
 * - Single natural-language string (not a structured multi-step object)
 *
 * Validate in TinyFish Playground before using API credits:
 * copy the output of buildBiberkGoal() into the Playground with Mario's Pizza data.
 */

import type { BusinessProfile } from "@/types";

/**
 * Maps EntityType values to human-readable labels that match biBerk's form options.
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
 * Builds a biBerk general liability quote goal for the given business profile.
 *
 * Returns a single long natural-language string with all step-by-step instructions
 * and business data interpolated. Safe to log — does not contain API keys or secrets.
 *
 * @example
 * const goal = buildBiberkGoal({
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
export function buildBiberkGoal(business: BusinessProfile): string {
  return `
You are on the biBerk General Liability quote page. Complete every form step as quickly as possible.

=== BUSINESS DATA (use these exact values) ===
Industry: Search "Restaurant" and select "Hospitality: Fast Food Restaurants" (or closest restaurant match)
Has employees: Yes
Number of employees: ${business.employeeCount}
Location: I lease a space from others
Assets: Select Furniture and Inventory/Stock
ZIP Code: ${business.zip}
Coverage: General Liability
Years in business: ${business.yearsInBusiness} years ago
Entity type: ${entityLabel(business.entityType)}
Business name: ${business.name}
Multiple buildings: No
Annual revenue: $${business.annualRevenue.toLocaleString()}

=== CONTACT INFO (use these defaults) ===
First name: Mario
Last name: Rossi
Email: mario@mariospizza.com
Phone: (212) 555-0100
Address: 123 Main Street
City: ${business.city ?? "New York"}

=== ADDITIONAL QUESTIONS (answer quickly) ===
Number of units in building: 1
Years of experience: ${business.yearsInBusiness}
Square footage: 1500
Seating capacity: 30
Playgrounds/amusement: No
Number of liability claims: 0
Current policy: No
Prior insurance: Never, no prior insurance
Hired/Non-owned auto coverage: No
Add insured/loss payee: No
Pest control: No
For ALL other questions not listed: select No, None, or the smallest/simplest option.

=== RULES ===
- Click "Next" or "Continue" after each page immediately.
- Decline ALL optional add-on coverages.
- If a CAPTCHA appears, solve it.
- Do NOT click "Buy", "Purchase", or "Bind".
- STOP when you see the premium/quote results page.

Once you see the premium, return this JSON:

Return result in JSON format:
{
  "carrier": "biberk",
  "monthlyPremium": <number — monthly premium in dollars, REQUIRED>,
  "annualPremium": <number — annual premium in dollars, REQUIRED>,
  "perOccurrenceLimit": <number or null>,
  "aggregateLimit": <number or null>,
  "deductible": <number or null>,
  "includedCoverages": [<list of coverage names>],
  "exclusions": [],
  "quoteId": "<quote ID if visible, else null>",
  "validUntil": null
}
`.trim();
}
