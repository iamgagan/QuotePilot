"use client";

// AgentStatusGrid — responsive 2x4 CSS grid of carrier agent status cells.
//
// Renders one AgentStatusCell per carrier in a responsive grid:
//   - 2 columns on mobile
//   - 4 columns from sm breakpoint and up
//
// Works with 1-8 carriers (not hardcoded). CSS grid auto-places cells.
// Receives carrierStatuses as a Record to allow live SSE updates from
// the parent page component.

import { AgentStatusCell } from "./AgentStatusCell";

// ---- Types ----

export interface AgentStatusGridProps {
  carriers: Array<{
    carrierId: string;
    carrierName: string;
    startedAt?: string;
  }>;
  /** Live status for each carrier, keyed by carrierId. Defaults to "queued". */
  carrierStatuses: Record<string, string>;
}

// ---- Main component ----

export function AgentStatusGrid({
  carriers,
  carrierStatuses,
}: AgentStatusGridProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {carriers.map((carrier) => (
        <AgentStatusCell
          key={carrier.carrierId}
          carrierId={carrier.carrierId}
          carrierName={carrier.carrierName}
          status={carrierStatuses[carrier.carrierId] ?? "queued"}
          startedAt={carrier.startedAt}
        />
      ))}
    </div>
  );
}
