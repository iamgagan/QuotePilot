"use client";

// Placeholder — Plans 02/03 will replace this with the full Step 1 implementation.
// Accepts control + errors props so WizardShell compiles now.

import type { Control, FieldErrors } from "react-hook-form";
import type { BusinessProfileFormData } from "@/lib/validators/intake";

interface Step1BasicsProps {
  control: Control<BusinessProfileFormData>;
  errors: FieldErrors<BusinessProfileFormData>;
}

export function Step1Basics({ control: _control, errors: _errors }: Step1BasicsProps) {
  return (
    <div className="py-8 text-center text-muted-foreground">
      <p className="text-sm">Step 1: Business Basics (placeholder)</p>
      <p className="mt-1 text-xs">Full implementation coming in Plan 02.</p>
    </div>
  );
}
