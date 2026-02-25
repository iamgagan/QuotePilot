// Carrier type and default carrier data — safe to import from client components.
// Separated from seed.ts to avoid pulling MongoDB into the browser bundle.

export interface Carrier {
  id: string;
  name: string;
  slug: string;
  priority: "P0" | "P1" | "P2";
  portalUrl: string;
  enabled: boolean;
  coverageTypes: string[];
}

// Carrier data per RESEARCH.md Pattern 4 (exact values)
export const DEFAULT_CARRIERS: Carrier[] = [
  {
    id: "hartford",
    name: "The Hartford",
    slug: "hartford",
    priority: "P0",
    portalUrl: "https://www.thehartford.com/business-insurance",
    enabled: true,
    coverageTypes: ["gl", "bop"],
  },
  {
    id: "hiscox",
    name: "Hiscox",
    slug: "hiscox",
    priority: "P0",
    portalUrl: "https://www.hiscox.com/small-business-insurance",
    enabled: true,
    coverageTypes: ["gl", "bop", "professional_liability"],
  },
  {
    id: "biberk",
    name: "biBerk",
    slug: "biberk",
    priority: "P0",
    portalUrl: "https://www.biberk.com",
    enabled: true,
    coverageTypes: ["gl", "bop", "workers_comp"],
  },
  {
    id: "next-insurance",
    name: "Next Insurance",
    slug: "next-insurance",
    priority: "P1",
    portalUrl: "https://www.nextinsurance.com",
    enabled: true,
    coverageTypes: ["gl", "bop", "workers_comp"],
  },
  {
    id: "thimble",
    name: "Thimble",
    slug: "thimble",
    priority: "P1",
    portalUrl: "https://www.thimble.com",
    enabled: true,
    coverageTypes: ["gl"],
  },
  {
    id: "simply-business",
    name: "Simply Business",
    slug: "simply-business",
    priority: "P1",
    portalUrl: "https://www.simplybusiness.com",
    enabled: true,
    coverageTypes: ["gl", "bop"],
  },
  {
    id: "progressive",
    name: "Progressive Commercial",
    slug: "progressive",
    priority: "P2",
    portalUrl: "https://www.progressivecommercial.com",
    enabled: true,
    coverageTypes: ["gl", "bop"],
  },
  {
    id: "coverwallet",
    name: "CoverWallet",
    slug: "coverwallet",
    priority: "P2",
    portalUrl: "https://www.coverwallet.com",
    enabled: true,
    coverageTypes: ["gl", "bop", "workers_comp"],
  },
];
