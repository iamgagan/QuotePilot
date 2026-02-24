"use client";

// Placeholder — Plans 02/03 will replace this with the full Step 2 implementation.
// Accepts control + errors props so WizardShell compiles now.

import type { Control, FieldErrors } from "react-hook-form";
import type { BusinessProfileFormData } from "@/lib/validators/intake";

interface Step2DetailsProps {
  control: Control<BusinessProfileFormData>;
  errors: FieldErrors<BusinessProfileFormData>;
}

export function Step2Details({ control: _control, errors: _errors }: Step2DetailsProps) {
  return (
    <div className="py-8 text-center text-muted-foreground">
      <p className="text-sm">Step 2: Business Details (placeholder)</p>
      <p className="mt-1 text-xs">Full implementation coming in Plan 02.</p>
    </div>
  );
}
