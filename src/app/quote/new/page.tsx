// Server component shell for the intake wizard.
// WizardShell is a "use client" component — all form state lives client-side.
// This page just provides the route and metadata.

import type { Metadata } from "next";
import { WizardShell } from "@/components/quote-form/WizardShell";

export const metadata: Metadata = {
  title: "Get Quotes — QuotePilot",
  description: "Get commercial insurance quotes from multiple carriers in minutes.",
};

export default function NewQuotePage() {
  return <WizardShell />;
}
