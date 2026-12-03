export type DocId = "application" | "sov" | "loss_runs" | "hood" | "liquor";

export type DocStatus = "missing" | "requested" | "rejected" | "received" | "verified";

/** The agency's record of the client and the quote request. Documents are checked against this. */
export type SubmissionFacts = {
  submissionId: string;
  mga: string;
  program: string;
  state: string;
  receivedDate: string; // ISO date
  effectiveDate: string; // ISO date
  broker: { agency: string; producer: string; email: string };
  insured: { name: string; dba: string; contact: string; contactRole: string; phone: string };
  classOfBusiness: ClassOfBusiness;
  yearsInBusiness: number;
  annualSales: number;
  liquorPctStated: number;
  locations: { id: number; address: string }[];
  statedTiv: number;
  statedPriorLosses: { count: number; totalIncurred: number };
  glLimits: { occurrence: number; aggregate: number };
  underwriter: string;
};

export type ClassOfBusiness = "full_service_restaurant" | "fast_casual_restaurant" | "bar_or_tavern" | "nightclub" | "other";

export type Requirement = {
  doc: DocId;
  name: string;
  from: string;
  channel: "sms";
  reason: string;
  source: string;
};

/** What the agent reads out of an inbound document. */
export type Extracted =
  | { doc: "application"; namedInsured: string; effectiveDate: string; locationCount: number; annualSales: number; liquorPct: number; yearsInBusiness: number; priorLossCount: number }
  | { doc: "sov"; namedInsured: string; locationTotals: number[]; statedTotal: number }
  | { doc: "loss_runs"; namedInsured: string; valuationDate: string; policyYears: number[]; claimCount: number; totalIncurred: number; largestLoss: number }
  | { doc: "hood"; vendor: string; serviceDate: string; locationsCovered: number; ul300: boolean }
  | { doc: "liquor"; namedInsured: string; liquorPct: number; signed: boolean };

export type Check = { label: string; ok: boolean; detail?: string };

export type Validation = {
  doc: DocId;
  status: "verified" | "rejected";
  checks: Check[];
  /** Exact ask to send back to the business owner when rejected. */
  followUp?: string;
};

export type TriageDecision = "in_appetite" | "refer" | "decline_recommended";
export type TriageReason = { rule: string; source: string; detail: string };
export type Triage = { decision: TriageDecision; reasons: TriageReason[] };
