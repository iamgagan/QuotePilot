"use client";

// Placeholder — Plan 03 will replace this with the full Step 3 implementation.
// Accepts control + errors props so WizardShell compiles now.

import type { Control, FieldErrors } from "react-hook-form";
import type { BusinessProfileFormData } from "@/lib/validators/intake";

interface Step3CoverageProps {
  control: Control<BusinessProfileFormData>;
  errors: FieldErrors<BusinessProfileFormData>;
}

export function Step3Coverage({ control: _control, errors: _errors }: Step3CoverageProps) {
  return (
    <div className="py-8 text-center text-muted-foreground">
      <p className="text-sm">Step 3: Coverage Selection (placeholder)</p>
      <p className="mt-1 text-xs">Full implementation coming in Plan 03.</p>
    </div>
  );
}
