/**
 * Simply Business goal template — fully implemented (Phase 8 carrier).
 *
 * Builds a step-by-step natural language goal string for the TinyFish Web Agent
 * to navigate simplybusiness.com and extract a GL quote.
 *
 * Key requirements:
 * - Simply Business has a clean, modern quote flow
 * - It compares multiple carriers itself (aggregator-like)
 * - Relatively quick flow compared to biBerk/Hartford
 * - Stop at quote results page — do NOT click Buy/Purchase
 * - Must end with "Return result in JSON format" (TinyFish-specific requirement)
 * - monthlyPremium and annualPremium are must-extract fields
 * - Single natural-language string (not a structured multi-step object)
 *
 * Validate in TinyFish Playground before using API credits:
 * copy the output of buildSimplyBusinessGoal() into the Playground with Mario's Pizza data.
 */

import type { BusinessProfile } from "@/types";

/**
 * Maps EntityType values to human-readable labels that match Simply Business's form options.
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
 * Builds a Simply Business general liability quote goal for the given business profile.
 *
 * Returns a single long natural-language string with all step-by-step instructions
 * and business data interpolated. Safe to log — does not contain API keys or secrets.
 *
 * @example
 * const goal = buildSimplyBusinessGoal({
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
export function buildSimplyBusinessGoal(business: BusinessProfile): string {
  return `
You are on the Simply Business website. Get a General Liability insurance quote as quickly as possible. Work quickly — time is limited.

Click "Get a Quote", "Start Quote", or any similar call-to-action to begin the quote flow.

=== BUSINESS DATA (use these exact values) ===
Business Name: ${business.name}
Business Type / Industry: Restaurant (select the closest match — food, restaurant, dining, food service)
Entity Type: ${entityLabel(business.entityType)}
ZIP Code: ${business.zip}
State: ${business.state ?? "NY"}
City: ${business.city ?? "New York"}
Annual Revenue: $${business.annualRevenue.toLocaleString()}
Number of Employees: ${business.employeeCount}
Years in Business: ${business.yearsInBusiness}
Claims History: ${business.hasClaimsHistory ? "Yes" : "No prior claims"}

=== CONTACT INFO (use these defaults) ===
First Name: Mario
Last Name: Rossi
Email: mario@mariospizza.com
Phone: (212) 555-0100
Address: 123 Main Street
City: ${business.city ?? "New York"}
State: ${business.state ?? "NY"}
ZIP: ${business.zip}

=== COVERAGE PREFERENCES ===
Coverage Type: General Liability
Policy Start Date: Today or the earliest available date

=== RULES ===
- Work quickly — time is limited.
- Click "Next", "Continue", or "Get Quote" after each step immediately.
- Select General Liability coverage — NOT professional liability or workers comp.
- Decline ALL optional add-on coverages and extras.
- If asked about additional insureds, say No.
- If Simply Business shows quotes from multiple carriers, extract the FIRST or cheapest one.
- If a CAPTCHA appears, solve it.
- For ANY question not listed above, select No, None, or the smallest/simplest option.
- Do NOT restart the form if stuck. Keep trying the current page.
- Do NOT click "Buy", "Purchase", or "Bind".
- STOP when you see the premium/quote results page.

Once you see the premium amount displayed on screen:

Return result in JSON format:
{
  "carrier": "simply-business",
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

monthlyPremium and annualPremium are required — extract them even if other fields are not visible.
If only one premium is shown, calculate the other (annual = monthly * 12, or monthly = annual / 12).
`.trim();
}
