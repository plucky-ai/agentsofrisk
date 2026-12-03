export type DocId =
  | "photos"
  | "police"
  | "title"
  | "payoff"
  | "poa"
  | "odometer"
  | "valuation";

export type DocStatus = "missing" | "requested" | "rejected" | "received" | "verified";

/** Facts the agent reads from ClaimCenter (Claim, Policy, Exposures, Contacts). */
export type ClaimFacts = {
  claimNumber: string;
  lob: "personal_auto";
  state: "TX";
  lossType: "collision";
  lossDate: string; // ISO date
  reportedDate: string; // ISO date
  insured: { name: string; phone: string };
  vehicle: { year: number; make: string; model: string; vin: string };
  repairEstimate: number;
  acvEstimate: number;
  deductible: number;
  lienholder?: { name: string; account: string };
  policeReportFiled: boolean;
  adverseParty: boolean;
};

export type Requirement = {
  doc: DocId;
  name: string;
  from: string;
  channel: "sms" | "email" | "records_request" | "vendor_order";
  reason: string;
  source: string;
};

/** What the extraction step pulls out of an inbound document. */
export type Extracted =
  | { doc: "photos"; count: number; usable: number; damageArea: string }
  | {
      doc: "title";
      vin: string;
      owner: string;
      lienholderOnTitle?: string;
      backSidePresent: boolean;
    }
  | { doc: "payoff"; lender: string; account: string; amount: number; goodThrough: string }
  | { doc: "poa"; signer: string; signed: boolean; vin: string }
  | { doc: "odometer"; signer: string; signed: boolean; miles: number }
  | { doc: "valuation"; vin: string; acv: number }
  | {
      doc: "police";
      reportNumber: string;
      crashDate: string;
      unitVins: string[];
      citations: { unit: number; statute: string; description: string }[];
    };

export type Check = { label: string; ok: boolean; detail?: string };

export type Validation = {
  doc: DocId;
  status: "verified" | "rejected";
  checks: Check[];
  /** Exact ask to send back to the counterparty when rejected. */
  followUp?: string;
};
