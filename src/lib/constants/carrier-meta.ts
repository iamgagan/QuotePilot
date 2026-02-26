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
    id: "biberk",
    name: "biBerk",
    difficulty: "Easy",
    estimatedSteps: "60-75",
    coverageTypes: ["GL", "BOP", "WC"],
  },
  {
    id: "next-insurance",
    name: "Next Insurance",
    difficulty: "Easy",
    estimatedSteps: "70-90",
    coverageTypes: ["GL", "PL", "WC"],
  },
  {
    id: "thimble",
    name: "Thimble",
    difficulty: "Medium",
    estimatedSteps: "50-70",
    coverageTypes: ["GL"],
  },
  {
    id: "simply-business",
    name: "Simply Business",
    difficulty: "Medium",
    estimatedSteps: "60-80",
    coverageTypes: ["GL", "BOP", "PL"],
  },
];

// Tailwind class map for difficulty badges — maps difficulty to color classes.
// Usage: <span className={DIFFICULTY_BADGE[carrier.difficulty]}>{carrier.difficulty}</span>
export const DIFFICULTY_BADGE: Record<Difficulty, string> = {
  Easy: "bg-green-100 text-green-700",
  Medium: "bg-yellow-100 text-yellow-700",
  Hard: "bg-red-100 text-red-700",
};
