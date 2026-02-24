"use client";

// Step 3: Coverage Types — toggle card selection for 5 coverage types.
// INTAKE-04: Multi-select coverage types with at-least-one validation.
// Uses FormField + Controller pattern for the coverageTypes array field.

import { Check } from "lucide-react";
import { Controller } from "react-hook-form";
import type { Control, FieldErrors } from "react-hook-form";

import { cn } from "@/lib/utils";
import {
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import type { BusinessProfileFormData } from "@/lib/validators/intake";

interface Step3CoverageProps {
  control: Control<BusinessProfileFormData>;
  errors: FieldErrors<BusinessProfileFormData>;
}

// Coverage type options with plain-language labels and descriptions (COMP-08 spirit — no jargon).
const COVERAGE_OPTIONS = [
  {
    value: "gl" as const,
    label: "General Liability",
    description: "Covers third-party injuries and property damage",
  },
  {
    value: "bop" as const,
    label: "Business Owner's Policy",
    description: "Bundles general liability with property coverage",
  },
  {
    value: "workers_comp" as const,
    label: "Workers' Compensation",
    description: "Covers employee injuries and illnesses",
  },
  {
    value: "professional_liability" as const,
    label: "Professional Liability",
    description: "Covers errors and negligence in your services",
  },
  {
    value: "cyber" as const,
    label: "Cyber Insurance",
    description: "Covers data breaches and cyber attacks",
  },
] as const;

type CoverageValue = (typeof COVERAGE_OPTIONS)[number]["value"];

export function Step3Coverage({ control, errors: _errors }: Step3CoverageProps) {
  return (
    <div className="py-4">
      <FormField
        control={control}
        name="coverageTypes"
        render={() => (
          <FormItem>
            <p className="mb-4 text-sm text-muted-foreground">
              Select the types of coverage you need.
            </p>

            {/* 2-column grid on desktop, 1-column on mobile */}
            <Controller
              control={control}
              name="coverageTypes"
              render={({ field }) => (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {COVERAGE_OPTIONS.map((option) => {
                    const isSelected = (field.value as CoverageValue[]).includes(option.value);

                    const handleToggle = () => {
                      const current = field.value as CoverageValue[];
                      if (isSelected) {
                        field.onChange(current.filter((v) => v !== option.value));
                      } else {
                        field.onChange([...current, option.value]);
                      }
                    };

                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={handleToggle}
                        className={cn(
                          "relative flex cursor-pointer items-start gap-3 rounded-lg border-2 p-4 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                          isSelected
                            ? "border-primary bg-primary/5"
                            : "border-border bg-background hover:border-primary/50 hover:bg-muted/30"
                        )}
                        aria-pressed={isSelected}
                      >
                        {/* Checkmark in top-right corner */}
                        <span
                          className={cn(
                            "absolute right-3 top-3 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-150",
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-muted-foreground/30 bg-background"
                          )}
                        >
                          {isSelected && <Check className="h-3 w-3" strokeWidth={3} />}
                        </span>

                        {/* Content */}
                        <div className="pr-8">
                          <p
                            className={cn(
                              "text-sm font-medium leading-tight",
                              isSelected ? "text-primary" : "text-foreground"
                            )}
                          >
                            {option.label}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {option.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            />

            <FormMessage className="mt-3" />
          </FormItem>
        )}
      />
    </div>
  );
}
