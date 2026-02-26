"use client";

// QuoteResultsView — client component orchestrating the results page.
//
// Subscribes to live SSE updates via useQuoteStream and renders the full
// Phase 5 real-time dashboard:
//   - CompletionBanner (conditional) — green summary when all agents finish
//   - AgentStatusGrid (hero) — animated 2x4 grid with per-carrier status
//   - Quote result cards — CarrierStatusCard + QuoteResultCard for completed carriers
//   - Failed carrier cards — CarrierStatusCard with error details + retry for failed carriers
//   - StreamingTimeline — real-time event log with auto-scroll
//
// Business summary header is collapsible. On page refresh with a completed run,
// final state renders immediately without animation replay (handled by
// useQuoteStream initializing from initialRun).

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuoteStream } from "@/hooks/useQuoteStream";
import { useElapsedTimer } from "@/lib/utils/elapsed";
import { DEFAULT_CARRIERS } from "@/lib/carriers/constants";
import { CarrierStatusCard } from "./CarrierStatusCard";
import { QuoteResultCard } from "./QuoteResultCard";
import { AgentStatusGrid } from "./AgentStatusGrid";
import { CompletionBanner } from "./CompletionBanner";
import { StreamingTimeline } from "./StreamingTimeline";
import { LiveBrowserGrid } from "./LiveBrowserGrid";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChevronDown,
  ChevronUp,
  PlusCircle,
} from "lucide-react";

// ---- Serialized QuoteRun type ----
// JSON-serialized form of QuoteRun: Dates → ISO strings, ObjectIds → string.
// Exported so the server page.tsx can reference the same type.

export interface SerializedCarrierResult {
  carrierId: string;
  carrierName: string;
  status: string;
  quote?: import("@/types").NormalizedQuote;
  error?: string;
  creditsUsed: number;
  startedAt?: string;  // ISO string (was Date)
  completedAt?: string;
}

export interface SerializedBusiness {
  name: string;
  industry: string;
  entityType: string;
  zip: string;
  state: string;
  annualRevenue: number;
  employeeCount: number;
  yearsInBusiness: number;
  hasClaimsHistory: boolean;
  coverageTypes: string[];
}

export interface SerializedQuoteRun {
  _id: string;
  business: SerializedBusiness;
  carrierResults: SerializedCarrierResult[];
  status: string;
  selectedCarriers: string[];
  createdAt: string;
}

// ---- Props ----

interface QuoteResultsViewProps {
  initialRun: SerializedQuoteRun;
  quoteRunId: string;
}

// ---- Helper: format revenue ----

function formatRevenue(amount: number): string {
  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(1)}M`;
  }
  if (amount >= 1_000) {
    return `$${(amount / 1_000).toFixed(0)}K`;
  }
  return `$${amount.toLocaleString()}`;
}

// ---- Main component ----

export function QuoteResultsView({
  initialRun,
  quoteRunId,
}: QuoteResultsViewProps) {
  const router = useRouter();
  const [businessExpanded, setBusinessExpanded] = useState(false);

  // Build QuoteRunClientData shape from the serialized run.
  // Pass carrierName and completedAt so useQuoteStream can pre-populate
  // timeline events and build the carrierNameMap on page refresh.
  const initialRunClientData = {
    status: initialRun.status,
    carrierResults: initialRun.carrierResults.map((r) => ({
      carrierId: r.carrierId,
      carrierName: r.carrierName,
      status: r.status,
      quote: r.quote,
      error: r.error,
      creditsUsed: r.creditsUsed,
      completedAt: r.completedAt,
    })),
  };

  // Build carrierNameMap for SSE timeline events (live status transitions)
  const carrierNameMap: Record<string, string> = {};
  for (const r of initialRun.carrierResults) {
    if (r.carrierName) carrierNameMap[r.carrierId] = r.carrierName;
  }

  const { carrierStatuses, quoteData, isComplete, errors, credits, timelineEvents, retryCounts, streamingUrls, purposes } =
    useQuoteStream(quoteRunId, initialRunClientData, initialRun.createdAt, carrierNameMap);

  // Total elapsed timer for CompletionBanner — stops ticking when run completes
  const totalElapsed = useElapsedTimer(initialRun.createdAt, isComplete);

  // Build merged 8-slot carriers array for AgentStatusGrid:
  // Active carriers (from the run) + Coming Soon slots for the rest.
  const activeCarrierIds = new Set(initialRun.carrierResults.map((r) => r.carrierId));
  const comingSoonCarriers = DEFAULT_CARRIERS
    .filter((c) => !activeCarrierIds.has(c.id))
    .map((c) => ({
      carrierId: c.id,
      carrierName: c.name,
      isComingSoon: true as const,
    }));
  const gridCarriers = [
    ...initialRun.carrierResults.map((r) => ({
      carrierId: r.carrierId,
      carrierName: r.carrierName,
      startedAt: r.startedAt,
      isComingSoon: false as const,
    })),
    ...comingSoonCarriers,
  ];

  const business = initialRun.business;

  // Retry handler: POST /api/quote with same business and just the one carrier,
  // then navigate to the new quoteRunId.
  async function handleRetry(carrierId: string) {
    try {
      const res = await fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          business,
          carriers: [carrierId],
        }),
      });
      if (!res.ok) throw new Error("Failed to start retry quote");
      const { quoteRunId: newId } = (await res.json()) as {
        quoteRunId: string;
      };
      router.push(`/quote/${newId}`);
    } catch (err) {
      console.error("Retry failed:", err);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      {/* ---- Page header ---- */}
      <header className="border-b bg-card">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold tracking-tight">QuotePilot</span>
            <Badge variant="secondary" className="text-xs">Beta</Badge>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/quote/new")}
            className="gap-1.5"
          >
            <PlusCircle className="size-4" />
            New Quote
          </Button>
        </div>
      </header>

      {/* ---- Main content ---- */}
      <main className="max-w-4xl mx-auto px-4 py-6 space-y-4">

        {/* ---- Business summary header (collapsible) ---- */}
        <Card>
          <CardHeader className="py-3">
            <button
              type="button"
              onClick={() => setBusinessExpanded((v) => !v)}
              className="w-full text-left cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 flex-wrap">
                  <CardTitle className="text-sm font-semibold">
                    {business.name}
                  </CardTitle>
                  <span className="text-xs text-muted-foreground">
                    {business.industry}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    &bull;
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {business.zip}, {business.state}
                  </span>
                </div>
                {businessExpanded ? (
                  <ChevronUp className="size-4 text-muted-foreground shrink-0" />
                ) : (
                  <ChevronDown className="size-4 text-muted-foreground shrink-0" />
                )}
              </div>
            </button>
          </CardHeader>

          {/* Expanded business details */}
          {businessExpanded && (
            <CardContent className="pt-0 pb-4">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">Revenue</dt>
                  <dd className="font-medium">{formatRevenue(business.annualRevenue)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Employees</dt>
                  <dd className="font-medium">{business.employeeCount}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Years in Business</dt>
                  <dd className="font-medium">{business.yearsInBusiness}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Entity Type</dt>
                  <dd className="font-medium capitalize">
                    {business.entityType.replace(/_/g, " ")}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Claims History</dt>
                  <dd className="font-medium">
                    {business.hasClaimsHistory ? "Yes" : "None"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Coverage Types</dt>
                  <dd className="font-medium uppercase">
                    {business.coverageTypes.join(", ")}
                  </dd>
                </div>
                {initialRun.selectedCarriers.length > 0 && (
                  <div className="col-span-2">
                    <dt className="text-xs text-muted-foreground mb-1">
                      Selected Carriers
                    </dt>
                    <dd className="flex gap-1 flex-wrap">
                      {initialRun.selectedCarriers.map((c) => (
                        <Badge key={c} variant="secondary" className="text-xs capitalize">
                          {c}
                        </Badge>
                      ))}
                    </dd>
                  </div>
                )}
              </dl>
            </CardContent>
          )}
        </Card>

        {/* ---- Completion banner (conditional — only when done) ---- */}
        <CompletionBanner
          isComplete={isComplete}
          carrierStatuses={carrierStatuses}
          totalElapsedSeconds={totalElapsed}
        />

        {/* ---- Hero: Agent status grid ---- */}
        <AgentStatusGrid
          carriers={gridCarriers}
          carrierStatuses={carrierStatuses}
          retryCounts={retryCounts}
        />

        {/* ---- Live browser grid (iframes for active agents) ---- */}
        {!isComplete && (
          <LiveBrowserGrid
            carriers={initialRun.carrierResults.map((r) => ({
              carrierId: r.carrierId,
              carrierName: r.carrierName,
              status: carrierStatuses[r.carrierId] ?? r.status,
            }))}
            streamingUrls={streamingUrls}
            purposes={purposes}
          />
        )}

        {/* ---- Completed carrier quote result cards ---- */}
        <div className="space-y-4">
          {initialRun.carrierResults
            .filter((r) => {
              const liveStatus = carrierStatuses[r.carrierId] ?? r.status;
              return liveStatus === "completed";
            })
            .map((r) => {
              const liveQuote = quoteData[r.carrierId] ?? r.quote;
              const liveCredits = credits[r.carrierId] ?? r.creditsUsed;
              return liveQuote ? (
                <div
                  key={r.carrierId}
                  className="animate-in fade-in slide-in-from-bottom-4 duration-300"
                >
                  <CarrierStatusCard
                    carrierId={r.carrierId}
                    carrierName={r.carrierName}
                    status="completed"
                    startedAt={r.startedAt}
                  >
                    <QuoteResultCard
                      quote={liveQuote}
                      carrierName={r.carrierName}
                      creditsUsed={liveCredits}
                    />
                  </CarrierStatusCard>
                </div>
              ) : null;
            })}
        </div>

        {/* ---- Failed carrier cards — show error details + retry ---- */}
        <div className="space-y-4">
          {initialRun.carrierResults
            .filter((r) => {
              const liveStatus = carrierStatuses[r.carrierId] ?? r.status;
              return liveStatus === "failed";
            })
            .map((r) => (
              <div
                key={r.carrierId}
                className="animate-in fade-in slide-in-from-bottom-4 duration-300"
              >
                <CarrierStatusCard
                  carrierId={r.carrierId}
                  carrierName={r.carrierName}
                  status="failed"
                  error={errors[r.carrierId] ?? r.error}
                  startedAt={r.startedAt}
                  onRetry={() => handleRetry(r.carrierId)}
                />
              </div>
            ))}
        </div>

        {/* ---- Streaming timeline ---- */}
        <StreamingTimeline events={timelineEvents} isComplete={isComplete} />
      </main>
    </div>
  );
}
