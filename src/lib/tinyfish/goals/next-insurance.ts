/**
 * Next Insurance goal template — fully implemented (Phase 6 carrier).
 *
 * Builds a step-by-step natural language goal string for the TinyFish Web Agent
 * to navigate nextinsurance.com and extract a GL quote.
 *
 * Key requirements:
 * - Next Insurance has a fast, simple 3-5 minute online quote flow
 * - Direct GL quote URL to skip homepage navigation
 * - Stop at quote results page — do NOT click Buy/Purchase
 * - Must end with "Return result in JSON format" (TinyFish-specific requirement)
 * - monthlyPremium and annualPremium are must-extract fields
 * - Single natural-language string (not a structured multi-step object)
 *
 * Validate in TinyFish Playground before using API credits.
 */

import type { BusinessProfile } from "@/types";

/**
 * Maps EntityType values to labels matching Next Insurance's form options.
 */
function entityLabel(entityType: string): string {
  const map: Record<string, string> = {
    llc: "LLC",
    corporation: "Corporation",
    sole_proprietorship: "Sole Proprietorship",
    partnership: "Partnership",
  };
  return map[entityType] ?? entityType;
}

/**
 * Builds a Next Insurance general liability quote goal for the given business profile.
 *
 * Returns a single long natural-language string with all step-by-step instructions
 * and business data interpolated. Safe to log — does not contain API keys or secrets.
 */
export function buildNextInsuranceGoal(business: BusinessProfile): string {
  return `
You are on the Next Insurance website. Get a General Liability insurance quote as quickly as possible. Work quickly — time is limited.

=== BUSINESS DATA (use these exact values) ===
Business name: ${business.name}
Entity type: ${entityLabel(business.entityType)}
Industry/Business type: Restaurant (search "Restaurant" or "Food" and pick the closest match)
ZIP Code: ${business.zip}
State: ${business.state ?? "NY"}
City: ${business.city ?? "New York"}
Address: 123 Main Street
Annual revenue: $${business.annualRevenue.toLocaleString()}
Number of employees: ${business.employeeCount}
Years in business: ${business.yearsInBusiness}
Claims history: No prior claims

=== CONTACT INFO ===
First name: Mario
Last name: Rossi
Email: mario@mariospizza.com
Phone: (212) 555-0100

=== INSTRUCTIONS ===
1. Start by selecting or searching for the business type — pick Restaurant or the closest food/dining match.
2. Fill in all required fields with the data above.
3. Select General Liability coverage when asked about coverage types.
4. Click "Next", "Continue", or "Get Quote" after each step immediately.
5. If asked about optional add-ons or extra coverages, decline them all.
6. If asked about prior insurance, select No or None.
7. For ANY question not covered above, select No, None, the smallest option, or skip if possible.
8. Do NOT restart the form if stuck. Keep trying the current page.
9. If a CAPTCHA appears, solve it.
10. Do NOT click "Buy", "Purchase", or "Bind".
11. STOP when you see the premium/quote results page showing pricing.

Once you see the premium, return this JSON:

Return result in JSON format:
{
  "carrier": "next-insurance",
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
