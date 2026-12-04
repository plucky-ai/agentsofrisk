// Synthetic demo scenario: a Texas restaurant group asks its insurance agency for a
// quote, and the agency targets an MGA's restaurant package program. All people, organizations and numbers are fictional.

import type { SubmissionFacts } from "./types.ts";

export const FACTS: SubmissionFacts = {
  submissionId: "SUB-2026-118204",
  mga: "Pecan Street Specialty",
  program: "Restaurant Package (Property + General Liability)",
  state: "TX",
  receivedDate: "2026-12-01",
  effectiveDate: "2027-01-01",
  broker: { agency: "Lone Star Risk Partners", producer: "Jordan Reyes", email: "jreyes@lonestarrisk.example" },
  insured: { name: "Whitfield Hospitality Group LLC", dba: "Riverside Kitchen", contact: "Dana Whitfield", contactRole: "Managing Member", phone: "(512) 555-0147" },
  classOfBusiness: "full_service_restaurant",
  yearsInBusiness: 9,
  annualSales: 6_400_000,
  liquorPctStated: 22,
  locations: [
    { id: 1, address: "1180 Riverside Dr, Austin TX 78741" },
    { id: 2, address: "402 Congress Ave, Austin TX 78701" },
    { id: 3, address: "9100 Burnet Rd, Austin TX 78758" },
  ],
  statedTiv: 7_850_000,
  statedPriorLosses: { count: 2, totalIncurred: 31_450 },
  glLimits: { occurrence: 1_000_000, aggregate: 2_000_000 },
  underwriter: "M. Okafor",
};

/** Fixed "today" for the synthetic submission, so the demo gives the same result on any date. */
export const CLOCK = "2026-12-03";
