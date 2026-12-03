// Synthetic demo scenario: a Texas personal-auto total loss.
// All people, organizations, numbers and VINs are fictional.

import { buildChecklist, regulatoryDeadlines } from "./requirements.ts";
import type { ClaimFacts, DocId, DocStatus, Extracted, Requirement, Validation } from "./types.ts";
import { proposeSettlement, validate, type Settlement } from "./validate.ts";

export type Variant = "clean" | "negative_equity";

export const FACTS: ClaimFacts = {
  claimNumber: "PA-2026-482193",
  lob: "personal_auto",
  state: "TX",
  lossType: "collision",
  lossDate: "2026-11-30",
  reportedDate: "2026-11-30",
  insured: { name: "Dana Whitfield", phone: "(512) 555-0147" },
  vehicle: { year: 2021, make: "Honda", model: "CR-V EX", vin: "7FARW2H58ME011187" },
  repairEstimate: 19_640,
  acvEstimate: 25_000,
  deductible: 500,
  lienholder: { name: "Summit Auto Credit", account: "SAC-88412-07" },
  policeReportFiled: true,
  adverseParty: true,
};

export const ADJUSTER = "M. Okafor";

export type Screen =
  | { kind: "cc"; tab: "summary" | "documents" | "activities" | "notes" | "financials" }
  | { kind: "console" }
  | { kind: "phone"; thread: "initial" | "rejected" }
  | { kind: "email" };

export type Phase = "Initiation" | "Gap analysis" | "Outreach" | "Collection" | "Resolution";

export type Step = {
  id: string;
  day: string;
  date: string; // ISO
  time: string;
  phase: Phase;
  title: string;
  narrative: string;
  human?: string;
  screen: Screen;
  status: Record<DocId, DocStatus>;
  validations: Validation[]; // produced at this step
  log: string[];
  settlement?: Settlement;
};

type Script = Omit<Step, "status" | "validations" | "settlement" | "log"> & {
  log?: string[];
  inbound?: Extracted[];
  sets?: Partial<Record<DocId, DocStatus>>;
};

function payoffAmount(v: Variant) {
  return v === "clean" ? 14_212.4 : 26_940.18;
}

const ACV = 24_850;

function script(v: Variant): Script[] {
  const f = FACTS;
  const payoff = payoffAmount(v);
  return [
    {
      id: "fnol",
      day: "Day 0",
      date: "2026-11-30",
      time: "09:14",
      phase: "Initiation",
      title: "FNOL lands in ClaimCenter",
      narrative:
        "Dana reports a rear-end collision through the carrier's app. ClaimCenter creates the claim and assigns it to adjuster M. Okafor, who has 142 other open files. Nothing about this claim is unusual, which is why it would normally sit in a queue.",
      screen: { kind: "cc", tab: "summary" },
      log: [`ClaimCenter event: ClaimAdded ${f.claimNumber}`, "Reading policy, vehicle, contacts, estimate…"],
    },
    {
      id: "gaps",
      day: "Day 0",
      date: "2026-11-30",
      time: "09:15",
      phase: "Gap analysis",
      title: "Agent builds the documentation checklist",
      narrative:
        "Within a minute the agent compares the file against rules for line of business, state, loss type and the carrier's guidelines. The repair estimate is past 75% of ACV, so it adds title, POA, odometer and payoff requirements on day 0, before anyone has to think of them.",
      screen: { kind: "cc", tab: "documents" },
    },
    {
      id: "outreach",
      day: "Day 0",
      date: "2026-11-30",
      time: "09:17",
      phase: "Outreach",
      title: "Outreach drafted, adjuster approves in one click",
      narrative:
        "The agent drafts one request per counterparty in the channel that party actually answers: SMS with a secure upload link for Dana, email for the lender, a CRIS records request for the crash report, and a vendor order for valuation. First contact always needs human approval.",
      human: "Adjuster approves 4 requests (about 40 sec)",
      screen: { kind: "console" },
      sets: { photos: "requested", police: "requested", title: "requested", payoff: "requested", poa: "requested", odometer: "requested", valuation: "requested" },
      log: ["Drafted 4 outreach messages", "Policy: first contact requires adjuster approval", `Approved by ${ADJUSTER} · sent 09:18`],
    },
    {
      id: "insured",
      day: "Day 0",
      date: "2026-11-30",
      time: "19:42",
      phase: "Collection",
      title: "Dana uploads from her phone that evening",
      narrative:
        "No portal login and no phone tag. Dana taps the link after work, takes damage photos and a photo of her title, and e-signs the POA and odometer statement in the same flow.",
      screen: { kind: "phone", thread: "initial" },
      inbound: [
        { doc: "photos", count: 9, usable: 9, damageArea: "rear" },
        { doc: "title", vin: f.vehicle.vin, owner: "Dana Whitfield", lienholderOnTitle: undefined, backSidePresent: false },
        { doc: "poa", signer: "Dana Whitfield", signed: true, vin: f.vehicle.vin },
        { doc: "odometer", signer: "Dana Whitfield", signed: true, miles: 41_288 },
      ],
    },
    {
      id: "reject",
      day: "Day 1",
      date: "2026-12-01",
      time: "07:05",
      phase: "Collection",
      title: "Validation catches a bad title before a person would",
      narrative:
        "The agent checks every document; arrival alone doesn't count. The title photo shows only the front, so the lien section and assignment on the back are missing. Normally this surfaces at settlement two weeks later. The agent re-requests the exact page right away.",
      screen: { kind: "phone", thread: "rejected" },
      inbound: [{ doc: "valuation", vin: f.vehicle.vin, acv: ACV }],
      log: ["Title re-request sent with example image"],
    },
    {
      id: "lender",
      day: "Day 2",
      date: "2026-12-02",
      time: "10:30",
      phase: "Collection",
      title: "Lienholder chased, payoff extracted",
      narrative:
        "Summit Auto Credit didn't reply within 24 hours, so the agent followed up with the account number and Dana's signed authorization. The payoff letter arrives, and the amount, good-through date and remittance details are extracted and checked against the policy.",
      screen: { kind: "email" },
      log: ["No reply in 24h → follow-up #1 with signed authorization"],
      inbound: [
        { doc: "payoff", lender: "Summit Auto Credit", account: "SAC-88412-07", amount: payoff, goodThrough: "2026-12-15" },
        { doc: "title", vin: f.vehicle.vin, owner: "Dana Whitfield", lienholderOnTitle: "Summit Auto Credit", backSidePresent: true },
      ],
    },
    {
      id: "police",
      day: "Day 3",
      date: "2026-12-03",
      time: "14:02",
      phase: "Collection",
      title: "Crash report pulled, subrogation flagged",
      narrative:
        "The CR-3 posts to CRIS. The agent retrieves it, confirms it matches this loss and extracts the citations: the other driver was cited for following too closely. It writes a note and flags a subrogation opportunity.",
      screen: { kind: "cc", tab: "notes" },
      inbound: [
        {
          doc: "police",
          reportNumber: "CR3-26-1130-04471",
          crashDate: "2026-11-30",
          unitVins: ["1HGCV1F34LA902215", f.vehicle.vin],
          citations: [{ unit: 1, statute: "Tex. Transp. Code §545.062", description: "Following too closely" }],
        },
      ],
      log: ["Subrogation opportunity flagged → adverse carrier from CR-3"],
    },
    {
      id: "ready",
      day: "Day 3",
      date: "2026-12-03",
      time: "14:03",
      phase: "Resolution",
      title: v === "clean" ? "Adjuster gets a decision-ready file" : "Agent stops and escalates negative equity",
      narrative:
        v === "clean"
          ? "One activity replaces a dozen diaries. The adjuster opens a summary of what was collected, what was checked and what needs judgment, with the settlement prefilled from source documents. Their time goes to the decision and the call with Dana."
          : "The payoff is larger than the net settlement, so Dana would still owe the lender after the claim pays. The agent does not split the payment. It escalates to the adjuster with the gap amount and a prompt to check for GAP coverage before anyone talks to Dana.",
      human: v === "clean" ? "Adjuster reviews and calls insured (about 15 min)" : "Adjuster reviews the gap and calls insured",
      screen: { kind: "cc", tab: "activities" },
    },
    {
      id: "close",
      day: "Day 4",
      date: "2026-12-04",
      time: "11:20",
      phase: "Resolution",
      title: v === "clean" ? "Paid, closed, subrogation opened" : "Paid after adjuster decision",
      narrative:
        v === "clean"
          ? "The adjuster approves the settlement. Two payments go out, salvage is assigned, the claim closes and subrogation is referred to the adverse carrier. Rental and storage charges stop days earlier than usual."
          : "The adjuster confirms Dana's GAP coverage, notifies her and approves payment of the full net amount to the lender. The agent sends the GAP carrier the documents it already holds, so that claim starts complete too.",
      screen: { kind: "cc", tab: "financials" },
    },
  ];
}

export function runScenario(v: Variant): { checklist: Requirement[]; steps: Step[]; deadlines: ReturnType<typeof regulatoryDeadlines> } {
  const checklist = buildChecklist(FACTS);
  const status = Object.fromEntries(
    (["photos", "police", "title", "payoff", "poa", "odometer", "valuation"] as DocId[]).map((d) => [d, "missing"]),
  ) as Record<DocId, DocStatus>;
  const received: Partial<Record<DocId, Extracted>> = {};
  let allReceivedOn: string | undefined;

  const steps: Step[] = [];
  for (const s of script(v)) {
    const log: string[] = [];
    const validations: Validation[] = [];
    let settlement: Settlement | undefined;

    if (s.id === "gaps") {
      log.push(`${checklist.length} required documents · 0 on file · ${new Set(checklist.map((r) => r.from)).size} counterparties`);
      log.push(`Tex. Ins. Code §542.055: request all items by ${regulatoryDeadlines(FACTS.reportedDate).requestItemsBy}`);
    }
    if (s.log) log.push(...s.log);
    if (s.sets) Object.assign(status, s.sets);

    for (const e of s.inbound ?? []) {
      const r = validate(e, FACTS, s.date);
      validations.push(r);
      status[e.doc] = r.status;
      if (r.status === "verified") received[e.doc] = e;
      const failed = r.checks.filter((c) => !c.ok).map((c) => c.label);
      log.push(r.status === "verified" ? `${e.doc}: ${r.checks.length}/${r.checks.length} checks passed ✓` : `${e.doc}: rejected ✗ (${failed.join("; ")})`);
    }

    if (!allReceivedOn && checklist.every((r) => status[r.doc] === "verified")) {
      allReceivedOn = s.date;
      log.push(`File complete: ${checklist.length}/${checklist.length} verified`);
      log.push(`§542.056 decision due by ${regulatoryDeadlines(FACTS.reportedDate, s.date).decideBy}`);
    }

    if (s.id === "ready" || s.id === "close") {
      const val = received.valuation;
      const pay = received.payoff;
      settlement = proposeSettlement(
        val && val.doc === "valuation" ? val.acv : 0,
        FACTS.deductible,
        pay && pay.doc === "payoff" ? pay.amount : undefined,
      );
      if (s.id === "ready") {
        log.push(
          settlement.escalate
            ? `ESCALATED to ${ADJUSTER}: ${settlement.reason}`
            : `Activity "Ready for settlement decision" → ${ADJUSTER} · proposed ${usd(settlement.toLender)} to lender / ${usd(settlement.toInsured)} to insured`,
        );
      } else {
        log.push(`Payments approved by ${ADJUSTER} · claim closed`);
        if (FACTS.adverseParty) log.push("Subrogation referral sent with CR-3 attached");
      }
    }

    steps.push({ ...s, status: { ...status }, validations, log, settlement });
  }

  return { checklist, steps, deadlines: regulatoryDeadlines(FACTS.reportedDate, allReceivedOn) };
}

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
