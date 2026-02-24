"use client";

// Step1Basics — Business Basics form step.
// Fields: business name, industry (searchable combobox), entity type (select),
//         ZIP code (with ZIP-to-state auto-fill on blur), state (auto-filled or editable).
//
// Uses useFormContext() to access form.setValue for ZIP-to-state auto-fill.
// WizardShell wraps everything in <Form {...form}> which is FormProvider — so
// useFormContext() is available in all step components.

import { useState } from "react";
import { useFormContext } from "react-hook-form";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { IndustryCombobox } from "./IndustryCombobox";

interface Step1BasicsProps {
  control: Control<BusinessProfileFormData>;
  errors: FieldErrors<BusinessProfileFormData>;
}

export function Step1Basics({ control }: Step1BasicsProps) {
  // stateEditable: false = auto-filled (read-only), true = ZIP not found (manual entry)
  const [stateEditable, setStateEditable] = useState(false);

  // useFormContext gives us setValue to programmatically update the state field
  // after a successful ZIP lookup. FormProvider is set up by WizardShell's <Form>.
  const { setValue } = useFormContext<BusinessProfileFormData>();

  const handleZipBlur = async (zip: string, fieldOnBlur: () => void) => {
    // Always trigger RHF validation on the zip field itself
    fieldOnBlur();

    if (!/^\d{5}$/.test(zip)) {
      // Invalid format — clear state and make it editable so user can type manually
      setValue("state", "", { shouldValidate: false });
      setStateEditable(true);
      return;
    }

    // Dynamic import keeps the large ZIP dataset out of the initial JS bundle
    const { find } = await import("zipcodes-us");
    const result = find(zip);

    if (result.isValid) {
      // stateCode is the 2-letter abbreviation (e.g. "NY")
      setValue("state", result.stateCode, { shouldValidate: true });
      setStateEditable(false);
    } else {
      // ZIP not found — clear and allow manual entry
      setValue("state", "", { shouldValidate: false });
      setStateEditable(true);
    }
  };

  return (
    <div className="space-y-5 py-4">
      {/* Business Name */}
      <FormField
        control={control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Business Name</FormLabel>
            <FormControl>
              <Input placeholder="Mario's Pizza LLC" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Industry */}
      <FormField
        control={control}
        name="industry"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Industry</FormLabel>
            <FormControl>
              <IndustryCombobox
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Entity Type + ZIP — side by side on md+ screens */}
      <div className="grid grid-cols-2 gap-4">
        {/* Entity Type */}
        <FormField
          control={control}
          name="entityType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Entity Type</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select type..." />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="llc">LLC</SelectItem>
                  <SelectItem value="corporation">Corporation</SelectItem>
                  <SelectItem value="sole_proprietorship">Sole Proprietorship</SelectItem>
                  <SelectItem value="partnership">Partnership</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* ZIP Code */}
        <FormField
          control={control}
          name="zip"
          render={({ field }) => (
            <FormItem>
              <FormLabel>ZIP Code</FormLabel>
              <FormControl>
                <Input
                  placeholder="10001"
                  maxLength={5}
                  {...field}
                  onBlur={() => handleZipBlur(field.value, field.onBlur)}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* State — auto-filled or manual */}
      <FormField
        control={control}
        name="state"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              State{" "}
              {!stateEditable && field.value && (
                <span className="ml-1 text-xs text-muted-foreground font-normal">
                  (auto-filled from ZIP)
                </span>
              )}
            </FormLabel>
            <FormControl>
              <Input
                placeholder={stateEditable ? "ST" : ""}
                maxLength={2}
                readOnly={!stateEditable}
                className={!stateEditable && field.value ? "bg-muted text-muted-foreground" : ""}
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
