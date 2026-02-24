"use client";

// Numbered step indicator bar for the 4-step wizard.
// Active step: filled primary color circle + bold label.
// Completed steps (index < currentStep): checkmark icon + muted label.
// Future steps: outlined circle + muted label.
// Connecting lines between circles: solid for completed/active, dashed for future.

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface WizardStepperProps {
  currentStep: number; // 0-indexed
  totalSteps: number;
  labels: string[];
}

export function WizardStepper({ currentStep, totalSteps, labels }: WizardStepperProps) {
  return (
    <nav aria-label="Form progress" className="px-4 py-4">
      <ol className="flex items-center justify-between">
        {Array.from({ length: totalSteps }).map((_, index) => {
          const isCompleted = index < currentStep;
          const isActive = index === currentStep;
          const isFuture = index > currentStep;
          const isLast = index === totalSteps - 1;

          return (
            <li
              key={index}
              className={cn(
                "flex items-center",
                !isLast && "flex-1"
              )}
            >
              {/* Step circle + label */}
              <div className="flex flex-col items-center gap-1.5">
                {/* Circle */}
                <div
                  aria-current={isActive ? "step" : undefined}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors",
                    isCompleted && "border-primary bg-primary text-primary-foreground",
                    isActive && "border-primary bg-primary text-primary-foreground",
                    isFuture && "border-muted-foreground/30 bg-background text-muted-foreground/60"
                  )}
                >
                  {isCompleted ? (
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                  ) : (
                    <span>{index + 1}</span>
                  )}
                </div>

                {/* Label */}
                <span
                  className={cn(
                    "text-xs leading-tight",
                    isCompleted && "text-muted-foreground",
                    isActive && "font-semibold text-foreground",
                    isFuture && "text-muted-foreground/50"
                  )}
                >
                  {labels[index]}
                </span>
              </div>

              {/* Connecting line (not rendered after last step) */}
              {!isLast && (
                <div
                  className={cn(
                    "mx-2 mb-5 h-0.5 flex-1",
                    isCompleted
                      ? "bg-primary"
                      : "border-t-2 border-dashed border-muted-foreground/25 bg-transparent"
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
