"use client";

// Step2Details — Business Details form step.
// Fields: annual revenue (with currency formatting), employee count,
//         years in business, claims history (checkbox toggle).
//
// Revenue formatting pattern (RESEARCH.md Pattern 3):
// - Local displayRevenue state controls what the input shows
// - On blur: strip $/, parse float, call field.onChange(number), re-format display
// - useEffect syncs displayRevenue when field.value changes (handles Demo Prefill reset)

import { useState, useEffect } from "react";
import type { Control, FieldErrors } from "react-hook-form";
import type { BusinessProfileFormData } from "@/lib/validators/intake";
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

// Formats a number as USD currency without cents: $500,000
function formatCurrency(value: number): string {
  if (!value || isNaN(value)) return "";
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

interface Step2DetailsProps {
  control: Control<BusinessProfileFormData>;
  errors: FieldErrors<BusinessProfileFormData>;
}

// Inner component for revenue field — needs access to field.value for useEffect
function RevenueField({ control }: { control: Control<BusinessProfileFormData> }) {
  return (
    <FormField
      control={control}
      name="annualRevenue"
      render={({ field }) => {
        // eslint-disable-next-line react-hooks/rules-of-hooks
        const [displayRevenue, setDisplayRevenue] = useState<string>(() =>
          field.value > 0 ? formatCurrency(field.value) : ""
        );

        // Sync displayRevenue when field.value changes externally (e.g., Demo Prefill reset)
        // eslint-disable-next-line react-hooks/rules-of-hooks
        useEffect(() => {
          if (field.value > 0) {
            setDisplayRevenue(formatCurrency(field.value));
          } else {
            setDisplayRevenue("");
          }
        }, [field.value]);

        const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
          setDisplayRevenue(e.target.value);
        };

        const handleBlur = () => {
          // Strip $, commas, whitespace then parse
          const raw = displayRevenue.replace(/[$,\s]/g, "");
          const parsed = parseFloat(raw);
          if (!isNaN(parsed) && parsed > 0) {
            field.onChange(parsed);
            setDisplayRevenue(formatCurrency(parsed));
          } else {
            field.onChange(0);
            setDisplayRevenue("");
          }
          field.onBlur();
        };

        return (
          <FormItem>
            <FormLabel>Annual Revenue</FormLabel>
            <FormControl>
              <Input
                placeholder="$500,000"
                value={displayRevenue}
                onChange={handleChange}
                onBlur={handleBlur}
                inputMode="numeric"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}

export function Step2Details({ control }: Step2DetailsProps) {
  return (
    <div className="space-y-5 py-4">
      {/* Annual Revenue */}
      <RevenueField control={control} />

      {/* Employees + Years — side by side */}
      <div className="grid grid-cols-2 gap-4">
        {/* Number of Employees */}
        <FormField
          control={control}
          name="employeeCount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Number of Employees</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={1}
                  placeholder="8"
                  value={field.value === 0 ? "" : field.value}
                  onChange={(e) => field.onChange(parseInt(e.target.value, 10) || 0)}
                  onBlur={field.onBlur}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Years in Business */}
        <FormField
          control={control}
          name="yearsInBusiness"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Years in Business</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={0}
                  placeholder="3"
                  value={field.value === 0 ? "" : field.value}
                  onChange={(e) => field.onChange(parseInt(e.target.value, 10) || 0)}
                  onBlur={field.onBlur}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Claims History */}
      <FormField
        control={control}
        name="hasClaimsHistory"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Claims History</FormLabel>
            <FormControl>
              <label
                htmlFor="claims-history"
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-md border p-3 transition-colors",
                  field.value
                    ? "border-destructive/50 bg-destructive/5"
                    : "border-border hover:bg-muted/50"
                )}
              >
                <Checkbox
                  id="claims-history"
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                  onBlur={field.onBlur}
                />
                <span className="text-sm">
                  This business has prior insurance claims
                </span>
              </label>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
