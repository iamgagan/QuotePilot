"use client";

// CarrierStatusCard — real-time status card for a single carrier's quote run.
//
// Displays step progression (Queued → Running → Extracting → Complete),
// an elapsed time counter while running, a failure state with expandable error
// details and a Retry button, and expands to reveal children (QuoteResultCard)
// on completion.
//
// On page refresh with a terminal status (completed/failed), the component
// renders the final state immediately without replaying any entrance animations.

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardAction,
  CardFooter,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, ChevronDown, ChevronUp, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

// ---- Types ----

export interface CarrierStatusCardProps {
  carrierId: string;
  carrierName: string;
  /** queued | running | extracting | completed | failed */
  status: string;
  /** Raw error message when status is "failed" */
  error?: string;
  /** ISO date string from server — used to compute elapsed time */
  startedAt?: string;
  /** Called when the user clicks the Retry button */
  onRetry?: () => void;
  /** Slot for QuoteResultCard, revealed when status is "completed" */
  children?: React.ReactNode;
}

// ---- Step definitions ----

const STEPS = [
  { key: "queued", label: "Queued" },
  { key: "running", label: "Running" },
  { key: "extracting", label: "Extracting" },
  { key: "completed", label: "Complete" },
] as const;

const STEP_ORDER: Record<string, number> = {
  queued: 0,
  running: 1,
  extracting: 2,
  completed: 3,
  failed: 3, // failed is at the same depth as completed but renders differently
};

// ---- Elapsed timer helpers ----

function formatElapsed(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

function getElapsedSeconds(startedAt: string): number {
  const start = new Date(startedAt).getTime();
  const now = Date.now();
  return Math.max(0, Math.floor((now - start) / 1000));
}

// ---- Border color per status ----

function borderClass(status: string): string {
  switch (status) {
    case "queued":
      return "border-l-4 border-l-muted-foreground/30";
    case "running":
      return "border-l-4 border-l-primary";
    case "extracting":
      return "border-l-4 border-l-amber-500";
    case "completed":
      return "border-l-4 border-l-green-500";
    case "failed":
      return "border-l-4 border-l-destructive";
    default:
      return "border-l-4 border-l-muted-foreground/30";
  }
}

// ---- Status badge ----

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case "queued":
      return <Badge variant="secondary">Queued</Badge>;
    case "running":
      return (
        <Badge variant="default" className="gap-1.5">
          <span className="size-1.5 rounded-full bg-white animate-pulse inline-block" />
          Running...
        </Badge>
      );
    case "extracting":
      return (
        <Badge
          variant="outline"
          className="border-amber-400 text-amber-600 dark:text-amber-400 gap-1.5"
        >
          <span className="size-1.5 rounded-full bg-amber-500 animate-pulse inline-block" />
          Extracting...
        </Badge>
      );
    case "completed":
      return (
        <Badge className="bg-green-500 text-white hover:bg-green-600 gap-1">
          <CheckCircle2 className="size-3" />
          Complete
        </Badge>
      );
    case "failed":
      return (
        <Badge variant="destructive" className="gap-1">
          <XCircle className="size-3" />
          Failed
        </Badge>
      );
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

// ---- Step dot ----

function StepDot({
  stepIndex,
  currentIndex,
  isFailed,
}: {
  stepIndex: number;
  currentIndex: number;
  isFailed: boolean;
}) {
  const isComplete = stepIndex < currentIndex;
  const isCurrent = stepIndex === currentIndex;

  if (isFailed && stepIndex === 3) {
    // Final dot turns red on failure
    return (
      <div className="size-2 rounded-full bg-destructive" title="Failed" />
    );
  }

  if (isComplete) {
    return (
      <div
        className="size-2 rounded-full bg-green-500"
        title={STEPS[stepIndex].label}
      />
    );
  }

  if (isCurrent && !isFailed) {
    return (
      <div
        className="size-2 rounded-full bg-primary animate-pulse"
        title={STEPS[stepIndex].label}
      />
    );
  }

  return (
    <div
      className="size-2 rounded-full bg-muted-foreground/30"
      title={STEPS[stepIndex].label}
    />
  );
}

// ---- Main component ----

export function CarrierStatusCard({
  carrierId: _carrierId,
  carrierName,
  status,
  error,
  startedAt,
  onRetry,
  children,
}: CarrierStatusCardProps) {
  const isTerminal = status === "completed" || status === "failed";
  const isFailed = status === "failed";
  const isCompleted = status === "completed";

  // Elapsed timer — stops when terminal
  const [elapsed, setElapsed] = useState<number>(
    startedAt ? getElapsedSeconds(startedAt) : 0
  );

  useEffect(() => {
    if (!startedAt || isTerminal) return;

    const interval = setInterval(() => {
      setElapsed(getElapsedSeconds(startedAt));
    }, 1000);

    return () => clearInterval(interval);
  }, [startedAt, isTerminal]);

  // Error details toggle
  const [showErrorDetails, setShowErrorDetails] = useState(false);

  const currentStepIndex = STEP_ORDER[status] ?? 0;

  return (
    <Card className={cn("overflow-hidden transition-all", borderClass(status))}>
      {/* Header row: carrier name + status badge */}
      <CardHeader>
        <CardTitle className="text-base">{carrierName}</CardTitle>
        <CardAction>
          <div className="flex items-center gap-3">
            {/* Elapsed timer */}
            {startedAt && !isTerminal && (
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatElapsed(elapsed)}
              </span>
            )}
            {startedAt && isTerminal && elapsed > 0 && (
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatElapsed(elapsed)}
              </span>
            )}
            <StatusBadge status={status} />
          </div>
        </CardAction>
      </CardHeader>

      {/* Step progression dots */}
      <CardContent className="pt-0">
        <div className="flex items-center gap-2 mb-3">
          {STEPS.map((step, i) => (
            <div key={step.key} className="flex items-center gap-2">
              <StepDot
                stepIndex={i}
                currentIndex={currentStepIndex}
                isFailed={isFailed}
              />
              <span
                className={cn(
                  "text-xs",
                  i < currentStepIndex
                    ? "text-green-600 dark:text-green-400"
                    : i === currentStepIndex && !isFailed
                      ? "text-primary font-medium"
                      : isFailed && i === 3
                        ? "text-destructive"
                        : "text-muted-foreground/50"
                )}
              >
                {step.label}
              </span>
              {i < STEPS.length - 1 && (
                <div
                  className={cn(
                    "h-px w-4 flex-shrink-0",
                    i < currentStepIndex ? "bg-green-400" : "bg-muted-foreground/20"
                  )}
                />
              )}
            </div>
          ))}
        </div>

        {/* Failure state */}
        {isFailed && (
          <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 space-y-2">
            <p className="text-sm text-destructive font-medium">
              {carrierName} couldn&apos;t complete the quote.
            </p>

            {error && (
              <button
                type="button"
                onClick={() => setShowErrorDetails((v) => !v)}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                {showErrorDetails ? (
                  <ChevronUp className="size-3" />
                ) : (
                  <ChevronDown className="size-3" />
                )}
                {showErrorDetails ? "Hide details" : "Show details"}
              </button>
            )}

            {showErrorDetails && error && (
              <pre className="text-xs text-muted-foreground bg-muted/50 rounded p-2 overflow-x-auto whitespace-pre-wrap break-all">
                {error}
              </pre>
            )}

            {onRetry && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRetry}
                className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                Retry
              </Button>
            )}
          </div>
        )}

        {/* Completed: reveal children (QuoteResultCard) */}
        {isCompleted && children && (
          <div className="mt-3">{children}</div>
        )}
      </CardContent>

      {/* Footer: subtle "quote run" info when not terminal */}
      {!isTerminal && (
        <CardFooter className="pt-0">
          <p className="text-xs text-muted-foreground">
            Fetching quote from {carrierName}...
          </p>
        </CardFooter>
      )}
    </Card>
  );
}
