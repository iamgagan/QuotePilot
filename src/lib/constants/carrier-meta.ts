// Static carrier metadata for the Step 4 carrier picker.
// Source: SPEC.md Appendix A — Carrier Reference Table
// Used client-side in WizardShell/Step4Carriers — avoids DB roundtrip in Phase 3.
// Phase 4+ can switch to a GET /api/carriers endpoint once API routes are wired.

export type Difficulty = "Easy" | "Medium" | "Hard";

export interface CarrierMeta {
  id: string;
  name: string;
  difficulty: Difficulty;
  estimatedSteps: string; // e.g. "5-7"
  coverageTypes: string[]; // Human-readable labels for display
}

export const CARRIER_META: CarrierMeta[] = [
  {
    id: "hartford",
    name: "The Hartford",
    difficulty: "Medium",
    estimatedSteps: "5-7",
    coverageTypes: ["GL", "BOP", "WC"],
  },
  {
    id: "hiscox",
    name: "Hiscox",
    difficulty: "Easy",
    estimatedSteps: "4-6",
    coverageTypes: ["GL", "PL"],
  },
  {
    id: "biberk",
    name: "biBerk",
    difficulty: "Easy",
    estimatedSteps: "4-5",
    coverageTypes: ["GL", "BOP", "WC"],
  },
  {
    id: "next-insurance",
    name: "Next Insurance",
    difficulty: "Easy",
    estimatedSteps: "3-5",
    coverageTypes: ["GL", "PL", "WC"],
  },
  {
    id: "thimble",
    name: "Thimble",
    difficulty: "Easy",
    estimatedSteps: "3-4",
    coverageTypes: ["GL"],
  },
  {
    id: "simply-business",
    name: "Simply Business",
    difficulty: "Medium",
    estimatedSteps: "4-6",
    coverageTypes: ["GL", "BOP", "PL"],
  },
  {
    id: "progressive",
    name: "Progressive Commercial",
    difficulty: "Hard",
    estimatedSteps: "6-8",
    coverageTypes: ["GL", "BOP", "WC"],
  },
  {
    id: "coverwallet",
    name: "CoverWallet",
    difficulty: "Medium",
    estimatedSteps: "5-7",
    coverageTypes: ["GL", "BOP", "PL", "Cyber"],
  },
];

// Tailwind class map for difficulty badges — maps difficulty to color classes.
// Usage: <span className={DIFFICULTY_BADGE[carrier.difficulty]}>{carrier.difficulty}</span>
export const DIFFICULTY_BADGE: Record<Difficulty, string> = {
  Easy: "bg-green-100 text-green-700",
  Medium: "bg-yellow-100 text-yellow-700",
  Hard: "bg-red-100 text-red-700",
};
