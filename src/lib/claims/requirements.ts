import type { ClaimFacts, Requirement } from "./types.ts";

/** Carrier guideline: start total-loss paperwork early once repair cost passes this share of ACV. */
export const TOTAL_LOSS_EARLY_WARNING = 0.75;

export function likelyTotalLoss(f: ClaimFacts): boolean {
  return f.repairEstimate >= f.acvEstimate * TOTAL_LOSS_EARLY_WARNING;
}

/**
 * Build the required-document checklist from claim facts.
 * Deterministic on purpose: the checklist is a compliance artifact and must be
 * reproducible and explainable, so no model call decides what is required.
 */
export function buildChecklist(f: ClaimFacts): Requirement[] {
  const reqs: Requirement[] = [
    {
      doc: "photos",
      name: "Vehicle damage photos",
      from: f.insured.name,
      channel: "sms",
      reason: "Document damage and support the repair-vs-total decision",
      source: "Carrier auto guideline §3.1",
    },
  ];

  if (f.policeReportFiled) {
    reqs.push({
      doc: "police",
      name: "Texas Peace Officer's Crash Report (CR-3)",
      from: "TxDOT CRIS",
      channel: "records_request",
      reason: f.adverseParty ? "Liability determination and subrogation" : "Confirm facts of loss",
      source: "Carrier auto guideline §4.2",
    });
  }

  if (likelyTotalLoss(f)) {
    reqs.push(
      {
        doc: "valuation",
        name: "Market valuation report",
        from: "Valuation vendor",
        channel: "vendor_order",
        reason: `Repair estimate $${f.repairEstimate.toLocaleString()} ≥ ${TOTAL_LOSS_EARLY_WARNING * 100}% of est. ACV`,
        source: "Carrier total-loss guideline §2",
      },
      {
        doc: "title",
        name: "Certificate of title (front & back)",
        from: f.insured.name,
        channel: "sms",
        reason: "Carrier takes ownership of the salvage vehicle",
        source: "Tex. Transp. Code §501.0925",
      },
      {
        doc: "poa",
        name: "Limited power of attorney (VTR-271)",
        from: f.insured.name,
        channel: "sms",
        reason: "Lets the carrier sign title transfer on the owner's behalf",
        source: "TxDMV Form VTR-271",
      },
      {
        doc: "odometer",
        name: "Odometer disclosure statement",
        from: f.insured.name,
        channel: "sms",
        reason: "Required on transfer of ownership",
        source: "49 CFR Part 580",
      },
    );
    if (f.lienholder) {
      reqs.push({
        doc: "payoff",
        name: "Lien payoff letter",
        from: f.lienholder.name,
        channel: "email",
        reason: "Split the settlement between lender and insured; obtain lien release",
        source: "Carrier total-loss guideline §5",
      });
    }
  }

  return reqs;
}

/** Add n business days (Mon–Fri) to an ISO date. Holidays not modeled. */
export function addBusinessDays(iso: string, n: number): string {
  const d = new Date(iso + "T12:00:00Z");
  let added = 0;
  while (added < n) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) added++;
  }
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Texas prompt-payment clock (Tex. Ins. Code ch. 542, subch. B):
 * acknowledge, begin investigating and request all needed items within 15 days of notice;
 * accept or reject within 15 business days of receiving all items.
 */
export function regulatoryDeadlines(reportedDate: string, allItemsReceived?: string) {
  return {
    requestItemsBy: addDays(reportedDate, 15),
    decideBy: allItemsReceived ? addBusinessDays(allItemsReceived, 15) : undefined,
  };
}
