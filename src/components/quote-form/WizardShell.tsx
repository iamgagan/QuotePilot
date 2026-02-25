"use client";

// WizardShell — Core orchestrator for the 4-step business intake wizard.
//
// Architecture (per RESEARCH.md Pattern 1):
// - Single useForm<BusinessProfileFormData> instance shared across all 4 steps
// - Each step component receives control + errors props — reads from shared form state
// - Per-step validation via trigger(STEP_FIELDS[step]) on Next click
// - Only the final "Get Quotes" button calls handleSubmit
// - Slide transitions implemented in pure Tailwind CSS (no Framer Motion)
//
// Phase 4 wires onSubmit to POST /api/quote — currently logs to console.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronLeft, ChevronRight, Sparkles, Loader2 } from "lucide-react";

import { businessProfileSchema, STEP_FIELDS } from "@/lib/validators/intake";
import type { BusinessProfileFormData } from "@/lib/validators/intake";
import { MARIO_PREFILL } from "@/lib/constants/mario-prefill";
import { Form } from "@/components/ui/form";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { WizardStepper } from "./WizardStepper";
import { Step1Basics } from "./Step1Basics";
import { Step2Details } from "./Step2Details";
import { Step3Coverage } from "./Step3Coverage";
import { Step4Carriers } from "./Step4Carriers";

const STEP_LABELS = ["Basics", "Details", "Coverage", "Carriers"];
const TOTAL_STEPS = 4;

// Step component definitions — Plans 02/03 replace the placeholder implementations
const STEP_COMPONENTS = [Step1Basics, Step2Details, Step3Coverage, Step4Carriers];

export function WizardShell() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<BusinessProfileFormData>({
    resolver: zodResolver(businessProfileSchema),
    mode: "onBlur",
    defaultValues: {
      name: "",
      industry: "",
      entityType: "llc",
      zip: "",
      state: "",
      annualRevenue: 0,
      employeeCount: 1,
      yearsInBusiness: 0,
      hasClaimsHistory: false,
      coverageTypes: ["gl"],
      // All 8 carriers selected by default — user can deselect in Step 4
      selectedCarriers: [
        "hartford",
        "hiscox",
        "biberk",
        "next-insurance",
        "thimble",
        "simply-business",
        "progressive",
        "coverwallet",
      ],
    },
  });

  // handleNext: validate current step fields before advancing.
  // MUST be type="button" — not form submit. See RESEARCH.md Pitfall 2.
  const handleNext = async () => {
    const isValid = await form.trigger(STEP_FIELDS[step]);
    if (!isValid) return;
    setDirection("forward");
    setStep((s) => s + 1);
  };

  const handleBack = () => {
    setDirection("back");
    setStep((s) => s - 1);
  };

  // POST /api/quote — dispatches Hartford agent in background, navigates to results page
  const [submitError, setSubmitError] = useState<string | null>(null);

  const onSubmit = async (data: BusinessProfileFormData) => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const response = await fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          business: {
            name: data.name,
            industry: data.industry,
            entityType: data.entityType,
            zip: data.zip,
            state: data.state,
            annualRevenue: data.annualRevenue,
            employeeCount: data.employeeCount,
            yearsInBusiness: data.yearsInBusiness,
            hasClaimsHistory: data.hasClaimsHistory,
            coverageTypes: data.coverageTypes,
          },
          carriers: data.selectedCarriers,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        setSubmitError(json.error ?? "Failed to create quote request");
        setIsSubmitting(false);
        return;
      }
      router.push(`/quote/${json.quoteRunId}`);
    } catch {
      setSubmitError("Network error — please check your connection and try again");
      setIsSubmitting(false);
    }
  };

  // Demo prefill: reset entire form to Mario's Pizza LLC test data.
  // form.reset() replaces all fields simultaneously — avoids stale closure issues.
  // Reset step to 0 so user can review from the beginning.
  const handleDemoPrefill = () => {
    form.reset(MARIO_PREFILL);
    setStep(0);
    setDirection("forward");
  };

  // Slide transition logic (RESEARCH.md Pattern 5):
  // Active step: relative (occupies flow, sets container height) + translate-x-0
  // Past steps: absolute inset-0 + -translate-x-full (off left edge)
  // Future steps: absolute inset-0 + translate-x-full (off right edge)
  const getStepTransform = (index: number) => {
    if (index === step) return "translate-x-0 relative";
    if (index < step) return "-translate-x-full absolute inset-0";
    return "translate-x-full absolute inset-0";
  };

  const isLastStep = step === TOTAL_STEPS - 1;
  const isFirstStep = step === 0;

  return (
    <div className="flex min-h-screen items-start justify-center px-4 py-12">
      <Card className="w-full max-w-2xl shadow-lg">
        {/* Card header: title + Demo Prefill button */}
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-xl font-semibold">Get a Quote</CardTitle>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleDemoPrefill}
            className="h-7 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            title="Fill with Mario's Pizza LLC demo data"
          >
            <Sparkles className="h-3 w-3" />
            Demo Prefill
          </Button>
        </CardHeader>

        {/* Stepper bar */}
        <WizardStepper
          currentStep={step}
          totalSteps={TOTAL_STEPS}
          labels={STEP_LABELS}
        />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            {/* Step content with slide transitions */}
            <CardContent className="relative overflow-hidden px-6 pb-2">
              {STEP_COMPONENTS.map((StepComponent, index) => (
                <div
                  key={index}
                  className={cn(
                    "w-full transition-transform duration-300 ease-in-out",
                    getStepTransform(index)
                  )}
                  aria-hidden={index !== step}
                >
                  <StepComponent
                    control={form.control}
                    errors={form.formState.errors}
                  />
                </div>
              ))}
            </CardContent>

            {/* Submit error banner */}
            {submitError && (
              <div className="mx-6 mb-2 rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {submitError}
              </div>
            )}

            {/* Footer navigation */}
            <CardFooter className="flex justify-between gap-4 px-6 pt-4 pb-6">
              {/* Back button — hidden on step 0 */}
              {!isFirstStep ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBack}
                  className="gap-1.5"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Back
                </Button>
              ) : (
                // Empty div maintains flex layout when Back is hidden
                <div />
              )}

              {/* Next / Get Quotes button */}
              {isLastStep ? (
                <Button type="submit" className="gap-1.5" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Getting Quotes...
                    </>
                  ) : (
                    <>
                      Get Quotes
                      <ChevronRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              ) : (
                <Button type="button" onClick={handleNext} className="gap-1.5">
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              )}
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
}
