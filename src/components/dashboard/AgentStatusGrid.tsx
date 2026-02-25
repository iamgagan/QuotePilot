"use client";

// AgentStatusGrid — responsive 2x4 CSS grid of carrier agent status cells.
//
// Renders one AgentStatusCell per active carrier plus ComingSoonCell for
// carriers not yet available. The full 8-slot grid always renders:
//   - Active carriers (P0): show live status via AgentStatusCell
//   - Coming Soon carriers (P1/P2): show locked placeholder via ComingSoonCell
//
// Receives carrierStatuses as a Record to allow live SSE updates from
// the parent page component. Receives retryCounts to pass retry attempt
// numbers to individual cells.

import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AgentStatusCell } from "./AgentStatusCell";

// ---- Types ----

export interface AgentStatusGridProps {
  carriers: Array<{
    carrierId: string;
    carrierName: string;
    startedAt?: string;
    isComingSoon?: boolean;
  }>;
  /** Live status for each carrier, keyed by carrierId. Defaults to "queued". */
  carrierStatuses: Record<string, string>;
  /** Current retry attempt per carrier (present while retrying). */
  retryCounts?: Record<string, number>;
}

// ---- Coming Soon placeholder cell ----

function ComingSoonCell({ carrierName }: { carrierName: string }) {
  return (
    <div className="rounded-lg border border-dashed border-muted-foreground/20 p-3 flex flex-col gap-1.5 opacity-50">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium truncate text-muted-foreground">
          {carrierName}
        </span>
        <Lock className="size-3 text-muted-foreground" />
      </div>
      <div className="flex items-center">
        <Badge variant="secondary" className="text-xs opacity-70">
          Coming Soon
        </Badge>
      </div>
    </div>
  );
}

// ---- Main component ----

export function AgentStatusGrid({
  carriers,
  carrierStatuses,
  retryCounts,
}: AgentStatusGridProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {carriers.map((carrier) =>
        carrier.isComingSoon ? (
          <ComingSoonCell
            key={carrier.carrierId}
            carrierName={carrier.carrierName}
          />
        ) : (
          <AgentStatusCell
            key={carrier.carrierId}
            carrierId={carrier.carrierId}
            carrierName={carrier.carrierName}
            status={carrierStatuses[carrier.carrierId] ?? "queued"}
            startedAt={carrier.startedAt}
            retryCount={retryCounts?.[carrier.carrierId]}
          />
        )
      )}
    </div>
  );
}
