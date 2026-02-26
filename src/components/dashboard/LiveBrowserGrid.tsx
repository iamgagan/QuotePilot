"use client";

// LiveBrowserGrid — responsive grid of live TinyFish browser iframes.
//
// Renders one card per carrier in the current quote run. Each card shows:
//   - Carrier name header with a status badge
//   - An iframe with the live browser view (when streamingUrl is available)
//   - A loading/waiting placeholder (when no URL yet)
//   - The latest agent purpose text (what the agent is doing right now)
//
// Active (running/extracting) cards get a subtle animated border glow.
// Mock-mode URLs (*.tinyfish.local) show a placeholder instead of an iframe.

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  CheckCircle2,
  XCircle,
  Loader2,
  Monitor,
  Clock,
} from "lucide-react";

// ---- Types ----

export interface LiveBrowserGridProps {
  carriers: Array<{
    carrierId: string;
    carrierName: string;
    status: string;
  }>;
  streamingUrls: Record<string, string>;
  purposes: Record<string, string>;
}

// ---- Status badge (reused from AgentStatusCell pattern) ----

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case "queued":
      return (
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
          <Clock className="size-2.5 mr-0.5" />
          Queued
        </Badge>
      );
    case "running":
      return (
        <Badge variant="default" className="text-[10px] px-1.5 py-0 gap-1">
          <span className="size-1.5 rounded-full bg-white animate-pulse inline-block" />
          Running
        </Badge>
      );
    case "extracting":
      return (
        <Badge
          variant="outline"
          className="text-[10px] px-1.5 py-0 border-amber-400 text-amber-600 dark:text-amber-400 gap-1"
        >
          <span className="size-1.5 rounded-full bg-amber-500 animate-pulse inline-block" />
          Extracting
        </Badge>
      );
    case "completed":
      return (
        <Badge className="text-[10px] px-1.5 py-0 bg-green-500 text-white hover:bg-green-600 gap-0.5">
          <CheckCircle2 className="size-2.5" />
          Done
        </Badge>
      );
    case "failed":
      return (
        <Badge variant="destructive" className="text-[10px] px-1.5 py-0 gap-0.5">
          <XCircle className="size-2.5" />
          Failed
        </Badge>
      );
    default:
      return (
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
          {status}
        </Badge>
      );
  }
}

// ---- Mock URL detection ----

function isMockUrl(url: string): boolean {
  return url.includes("tinyfish.local") || url.includes("mock-stream");
}

// ---- Waiting placeholder ----

function WaitingPlaceholder({ status }: { status: string }) {
  const isActive = status === "running" || status === "extracting";
  return (
    <div className="aspect-video bg-muted/50 rounded-md flex flex-col items-center justify-center gap-2">
      {isActive ? (
        <>
          <Loader2 className="size-6 text-muted-foreground animate-spin" />
          <span className="text-xs text-muted-foreground">
            Connecting to browser...
          </span>
        </>
      ) : status === "completed" ? (
        <>
          <CheckCircle2 className="size-6 text-green-500" />
          <span className="text-xs text-muted-foreground">
            Agent finished
          </span>
        </>
      ) : status === "failed" ? (
        <>
          <XCircle className="size-6 text-destructive" />
          <span className="text-xs text-muted-foreground">
            Agent failed
          </span>
        </>
      ) : (
        <>
          <Clock className="size-6 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">
            Waiting to start...
          </span>
        </>
      )}
    </div>
  );
}

// ---- Mock placeholder ----

function MockPlaceholder() {
  return (
    <div className="aspect-video bg-muted/50 rounded-md flex flex-col items-center justify-center gap-2 border border-dashed border-muted-foreground/20">
      <Monitor className="size-6 text-muted-foreground" />
      <span className="text-xs text-muted-foreground">
        Mock mode — no live view
      </span>
    </div>
  );
}

// ---- Single browser card ----

function BrowserCard({
  carrierName,
  status,
  streamingUrl,
  purpose,
}: {
  carrierName: string;
  status: string;
  streamingUrl?: string;
  purpose?: string;
}) {
  const isActive = status === "running" || status === "extracting";
  const hasUrl = !!streamingUrl;
  const isMock = hasUrl && isMockUrl(streamingUrl);

  return (
    <Card
      className={cn(
        "overflow-hidden transition-all duration-500",
        isActive && "ring-2 ring-primary/30 shadow-[0_0_15px_-3px_var(--color-primary)]"
      )}
    >
      <CardHeader className="py-2 px-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xs font-semibold truncate">
            {carrierName}
          </CardTitle>
          <StatusBadge status={status} />
        </div>
      </CardHeader>
      <CardContent className="px-3 pb-2 pt-0 space-y-1.5">
        {/* Iframe or placeholder */}
        {hasUrl && !isMock ? (
          <div className="aspect-video rounded-md overflow-hidden bg-black">
            <iframe
              src={streamingUrl}
              title={`${carrierName} live browser`}
              className="w-full h-full border-0"
              allow="autoplay"
              sandbox="allow-same-origin allow-scripts"
              loading="lazy"
            />
          </div>
        ) : isMock ? (
          <MockPlaceholder />
        ) : (
          <WaitingPlaceholder status={status} />
        )}

        {/* Purpose text — what the agent is doing */}
        {purpose ? (
          <p className="text-[11px] text-muted-foreground truncate leading-tight" title={purpose}>
            {purpose}
          </p>
        ) : (
          <p className="text-[11px] text-muted-foreground/50 leading-tight">
            {isActive ? "Waiting for agent update..." : "\u00A0"}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ---- Main component ----

export function LiveBrowserGrid({
  carriers,
  streamingUrls,
  purposes,
}: LiveBrowserGridProps) {
  // Show carriers that have a streamingUrl OR are actively running/extracting
  const visibleCarriers = carriers.filter((c) => {
    if (streamingUrls[c.carrierId]) return true;
    const s = c.status;
    return s === "running" || s === "extracting";
  });

  if (visibleCarriers.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Monitor className="size-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">Live Agent View</h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {visibleCarriers.map((carrier) => (
          <BrowserCard
            key={carrier.carrierId}
            carrierName={carrier.carrierName}
            status={carrier.status}
            streamingUrl={streamingUrls[carrier.carrierId]}
            purpose={purposes[carrier.carrierId]}
          />
        ))}
      </div>
    </div>
  );
}
