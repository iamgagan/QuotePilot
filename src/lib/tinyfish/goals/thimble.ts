/**
 * Thimble goal template — fully implemented (Phase 8 carrier).
 *
 * Builds a step-by-step natural language goal string for the TinyFish Web Agent
 * to navigate thimble.com and extract a GL quote.
 *
 * Key requirements:
 * - Thimble has a very simple, fast online quote flow (fewer fields than biBerk/Hartford)
 * - Specializes in on-demand/short-term insurance
 * - Stop at quote results page — do NOT click Buy/Purchase
 * - Must end with "Return result in JSON format" (TinyFish-specific requirement)
 * - monthlyPremium and annualPremium are must-extract fields
 * - Single natural-language string (not a structured multi-step object)
 *
 * Validate in TinyFish Playground before using API credits:
 * copy the output of buildThimbleGoal() into the Playground with Mario's Pizza data.
 */

import type { BusinessProfile } from "@/types";

/**
 * Maps EntityType values to human-readable labels that match Thimble's form options.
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
 * Builds a Thimble general liability quote goal for the given business profile.
 *
 * Returns a single long natural-language string with all step-by-step instructions
 * and business data interpolated. Safe to log — does not contain API keys or secrets.
 *
 * @example
 * const goal = buildThimbleGoal({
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
export function buildThimbleGoal(business: BusinessProfile): string {
  return `
You are on the Thimble insurance website. Get a General Liability quote as quickly as possible.

CRITICAL: Do NOT navigate back to the homepage or restart the form at any point. If you get stuck on any page, keep trying different approaches on that SAME page — click buttons, press Enter, scroll down, try Tab key, click different elements. NEVER go back to the beginning.

Click "Get a Quote" or any similar call-to-action to start the quote flow.

=== BUSINESS DATA (use these exact values) ===
Business Name: ${business.name}
Business Type / Industry: Restaurant (select the closest match — food, restaurant, dining)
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
Coverage Duration: 1 year (annual policy, NOT short-term/on-demand)
Policy Start Date: Today or the earliest available date

=== DATE PICKER INSTRUCTIONS ===
When you reach the policy start date page:
- Accept the default date shown if one is pre-filled. Just click Continue/Next immediately.
- If there is a date picker widget, click on it, select today's date or the earliest available date, then click Continue.
- If the Continue button appears disabled or unresponsive on the date page, try these approaches in order:
  1. Click directly on the date input field and type today's date
  2. Press Tab then Enter
  3. Scroll down to find a different Continue/Next button
  4. Click on any visible date in the calendar widget, then click Continue
- Do NOT give up on this page — it is the last step before the quote.

=== RULES ===
- CRITICAL: NEVER restart the form. NEVER navigate to the homepage. If stuck, try different interactions on the current page.
- Work quickly — Thimble has a simple form, finish it fast.
- Click "Next", "Continue", or "Get Quote" after each step immediately.
- Select General Liability coverage — NOT professional liability or workers comp.
- Decline ALL optional add-on coverages and extras.
- If asked about additional insureds, say No.
- If a CAPTCHA appears, solve it.
- For ANY question not listed above, select No, None, or the smallest/simplest option.
- Do NOT click "Buy", "Purchase", or "Bind".
- STOP when you see the premium/quote results page.

Once you see the premium amount displayed on screen:

Return result in JSON format:
{
  "carrier": "thimble",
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
