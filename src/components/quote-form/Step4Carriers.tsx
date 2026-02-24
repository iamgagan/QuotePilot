"use client";

// Step 4: Carrier Selection — carrier picker grid with difficulty badges.
// INTAKE-05: Multi-select carriers with difficulty metadata + at-least-one validation.
// INTAKE-07: Select All / Deselect All text links.
// INTAKE-08: Card-based carrier selection with difficulty badges and estimated steps.

import { Check } from "lucide-react";
import { Controller } from "react-hook-form";
import type { Control, FieldErrors } from "react-hook-form";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import { CARRIER_META, DIFFICULTY_BADGE } from "@/lib/constants/carrier-meta";
import type { BusinessProfileFormData } from "@/lib/validators/intake";

interface Step4CarriersProps {
  control: Control<BusinessProfileFormData>;
  errors: FieldErrors<BusinessProfileFormData>;
}

const ALL_CARRIER_IDS = CARRIER_META.map((c) => c.id);

export function Step4Carriers({ control, errors: _errors }: Step4CarriersProps) {
  return (
    <div className="py-4">
      <FormField
        control={control}
        name="selectedCarriers"
        render={() => (
          <FormItem>
            <Controller
              control={control}
              name="selectedCarriers"
              render={({ field }) => {
                const selected = field.value as string[];

                const handleToggle = (carrierId: string) => {
                  if (selected.includes(carrierId)) {
                    field.onChange(selected.filter((id) => id !== carrierId));
                  } else {
                    field.onChange([...selected, carrierId]);
                  }
                };

                const handleSelectAll = () => {
                  field.onChange([...ALL_CARRIER_IDS]);
                };

                const handleDeselectAll = () => {
                  field.onChange([]);
                };

                return (
                  <>
                    {/* Header row: helper text + Select All / Deselect All */}
                    <div className="mb-4 flex items-center justify-between">
                      <p className="text-sm text-muted-foreground">
                        Select the carriers you want quotes from.
                      </p>
                      <span className="text-sm text-muted-foreground">
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={handleSelectAll}
                          onKeyDown={(e) => e.key === "Enter" && handleSelectAll()}
                          className="cursor-pointer hover:text-foreground"
                        >
                          Select All
                        </span>
                        {" / "}
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={handleDeselectAll}
                          onKeyDown={(e) => e.key === "Enter" && handleDeselectAll()}
                          className="cursor-pointer hover:text-foreground"
                        >
                          Deselect All
                        </span>
                      </span>
                    </div>

                    {/* Carrier cards grid: 1-col mobile, 2-col sm, 3-col lg */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {CARRIER_META.map((carrier) => {
                        const isSelected = selected.includes(carrier.id);

                        return (
                          <button
                            key={carrier.id}
                            type="button"
                            onClick={() => handleToggle(carrier.id)}
                            className={cn(
                              "relative flex cursor-pointer flex-col gap-2 rounded-lg border-2 p-4 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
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

                            {/* Logo placeholder: colored circle with first letter */}
                            <div className="flex items-center gap-3 pr-7">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
                                {carrier.name.charAt(0)}
                              </div>

                              {/* Carrier name */}
                              <span
                                className={cn(
                                  "text-sm font-medium leading-tight",
                                  isSelected ? "text-primary" : "text-foreground"
                                )}
                              >
                                {carrier.name}
                              </span>
                            </div>

                            {/* Difficulty badge + estimated steps */}
                            <div className="flex items-center gap-2">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "border-transparent text-xs",
                                  DIFFICULTY_BADGE[carrier.difficulty]
                                )}
                              >
                                {carrier.difficulty}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                ~{carrier.estimatedSteps} steps
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                );
              }}
            />

            <FormMessage className="mt-3" />
          </FormItem>
        )}
      />
    </div>
  );
}
