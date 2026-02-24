// QuoteResultCard — displays the extracted quote result for a single carrier.
//
// Shows the big monthly (or annual) premium front and center, coverage limits,
// deductible, included coverages, carrier badge, and credit usage footer.
// All financial fields are null-safe — NormalizedQuote fields may be null when
// the carrier didn't return them (isPartial flag handles this case).

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import type { NormalizedQuote } from "@/types";

// ---- Types ----

export interface QuoteResultCardProps {
  quote: NormalizedQuote;
  carrierName: string;
  creditsUsed?: number;
}

// ---- Helpers ----

function formatCurrency(value: number | null | undefined): string {
  if (value == null) return "N/A";
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

function formatPremiumMonthly(value: number | null | undefined): string {
  if (value == null) return "N/A";
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }) + "/mo";
}

function formatPremiumAnnual(value: number | null | undefined): string {
  if (value == null) return "";
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }) + "/yr";
}

// ---- Carrier logo placeholder ----

function CarrierLogo({ name }: { name: string }) {
  const initial = name.charAt(0).toUpperCase();
  // Deterministic color from carrier name length for variety
  const colors = [
    "bg-blue-500",
    "bg-indigo-500",
    "bg-violet-500",
    "bg-emerald-500",
    "bg-orange-500",
  ];
  const color = colors[name.length % colors.length];

  return (
    <div
      className={`size-8 rounded-md ${color} flex items-center justify-center text-white text-sm font-bold shrink-0`}
      aria-label={`${name} logo`}
    >
      {initial}
    </div>
  );
}

// ---- Main component ----

export function QuoteResultCard({
  quote,
  carrierName,
  creditsUsed,
}: QuoteResultCardProps) {
  const {
    monthlyPremium,
    annualPremium,
    perOccurrenceLimit,
    aggregateLimit,
    deductible,
    includedCoverages,
    isPartial,
    coverageType,
  } = quote;

  // Determine which premium to show prominently
  const showMonthly = monthlyPremium != null;
  const hasPremium = monthlyPremium != null || annualPremium != null;

  return (
    <Card className="border border-green-200 dark:border-green-900 bg-card shadow-sm">
      {/* Carrier header */}
      <CardHeader className="pb-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CarrierLogo name={carrierName} />
            <div>
              <p className="text-sm font-semibold">{carrierName}</p>
              <p className="text-xs text-muted-foreground capitalize">
                {coverageType.replace("_", " ")}
              </p>
            </div>
          </div>
          <div className="flex gap-1.5">
            {/* Placeholder quality badge — actual ratings come in Phase 7 */}
            <Badge variant="outline" className="text-xs border-amber-300 text-amber-700 dark:text-amber-400">
              A+ Rated
            </Badge>
            {isPartial && (
              <Badge variant="secondary" className="text-xs">
                Partial data
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      {/* Premium — main focal point */}
      <CardContent className="pt-4 pb-2">
        <div className="text-center mb-4">
          {hasPremium ? (
            <>
              <p className="text-4xl font-bold tracking-tight">
                {showMonthly
                  ? formatPremiumMonthly(monthlyPremium)
                  : formatPremiumAnnual(annualPremium)}
              </p>
              {/* Annual equivalent when showing monthly */}
              {showMonthly && annualPremium != null && (
                <p className="text-sm text-muted-foreground mt-1">
                  {formatPremiumAnnual(annualPremium)} annually
                </p>
              )}
              {/* If only annual known, show monthly estimate note */}
              {!showMonthly && annualPremium != null && (
                <p className="text-sm text-muted-foreground mt-1">
                  Annual premium
                </p>
              )}
            </>
          ) : (
            <div className="text-center">
              <p className="text-2xl font-semibold text-muted-foreground">
                Premium unavailable
              </p>
              {isPartial && (
                <p className="text-xs text-muted-foreground mt-1">
                  Some data could not be extracted
                </p>
              )}
            </div>
          )}
        </div>

        {/* Coverage details row */}
        <div className="grid grid-cols-3 gap-3 py-3 border-t border-b">
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-0.5">Per Occurrence</p>
            <p className="text-sm font-semibold">
              {formatCurrency(perOccurrenceLimit)}
            </p>
          </div>
          <div className="text-center border-x">
            <p className="text-xs text-muted-foreground mb-0.5">Aggregate Limit</p>
            <p className="text-sm font-semibold">
              {formatCurrency(aggregateLimit)}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-0.5">Deductible</p>
            <p className="text-sm font-semibold">
              {formatCurrency(deductible)}
            </p>
          </div>
        </div>

        {/* Included coverages */}
        {includedCoverages.length > 0 && (
          <div className="mt-3">
            <p className="text-xs text-muted-foreground mb-1.5">
              Included coverages
            </p>
            <div className="flex flex-wrap gap-1">
              {includedCoverages.map((cov) => (
                <Badge key={cov} variant="secondary" className="text-xs">
                  {cov}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>

      {/* Footer: credits used */}
      {creditsUsed !== undefined && (
        <CardFooter className="pt-0">
          <p className="text-xs text-muted-foreground">
            {creditsUsed === 0
              ? "Mock mode — 0 credits used"
              : `${creditsUsed.toLocaleString()} credits used`}
          </p>
        </CardFooter>
      )}
    </Card>
  );
}
