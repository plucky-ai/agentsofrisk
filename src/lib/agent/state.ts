// Claim state for the live agent, and the only functions allowed to change it.
// Document status moves only through the deterministic validator; the model
// can ask for these functions to run but cannot set a status or pay anything.

import { buildChecklist, regulatoryDeadlines } from "../claims/requirements.ts";
import { ADJUSTER, FACTS } from "../claims/scenario.ts";
import type { Check, DocId, DocStatus, Extracted, Requirement } from "../claims/types.ts";
import { proposeSettlement, validate, type Settlement } from "../claims/validate.ts";
import { groundExtraction, ungroundedAmounts } from "./grounding.ts";

/** Fixed "today" for the synthetic claim, so the demo gives the same result on any date. */
export const CLAIM_CLOCK = "2026-12-03";

export const CHECKLIST: Requirement[] = buildChecklist(FACTS);

export type OutboxItem = { doc: DocId; to: string; channel: Requirement["channel"]; message: string };
export type Activity = { kind: "ready" | "escalation"; subject: string; detail: string; assignedTo: string };

export type ClaimState = {
  status: Partial<Record<DocId, DocStatus>>;
  received: Partial<Record<DocId, Extracted>>;
  outbox: OutboxItem[];
  activities: Activity[];
  settlement?: Settlement;
};

/** Day-0 outreach has gone out: every required document is requested, none is on file. */
export function initialState(): ClaimState {
  return { status: Object.fromEntries(CHECKLIST.map((r) => [r.doc, "requested"])), received: {}, outbox: [], activities: [] };
}

export function claimFile(state: ClaimState) {
  const outstanding = CHECKLIST.filter((r) => state.status[r.doc] !== "verified");
  return {
    claim: FACTS,
    adjuster: ADJUSTER,
    today: CLAIM_CLOCK,
    checklist: CHECKLIST.map((r) => ({ ...r, status: state.status[r.doc] ?? "missing" })),
    outstanding: outstanding.map((r) => r.doc),
    deadlines: {
      ...regulatoryDeadlines(FACTS.reportedDate, outstanding.length === 0 ? CLAIM_CLOCK : undefined),
      source: "Tex. Ins. Code §542.055 (request items within 15 days of notice), §542.056 (decide within 15 business days of receiving all items)",
    },
    settlement: state.settlement ?? null,
  };
}

export type ExtractionResult =
  | { accepted: false; error: string; grounding: Check[] }
  | { accepted: true; doc: DocId; status: "verified" | "rejected"; checks: Check[]; suggestedFollowUp?: string; note?: string };

/** Ground the extraction in the source text, then validate it against the claim file. */
export function applyExtraction(state: ClaimState, e: Extracted, source: string): ExtractionResult {
  if (!CHECKLIST.some((r) => r.doc === e.doc)) return { accepted: false, error: `"${e.doc}" is not on this claim's checklist.`, grounding: [] };
  const grounding = groundExtraction(e, source);
  if (grounding.some((c) => !c.ok)) {
    return {
      accepted: false,
      error: "Extraction rejected: these values do not appear in the inbound document. Re-read the document and submit only values that are written in it, or escalate.",
      grounding: grounding.filter((c) => !c.ok),
    };
  }
  const v = validate(e, FACTS, CLAIM_CLOCK);
  let note: string | undefined;
  if (v.status === "verified") {
    state.status[e.doc] = "verified";
    state.received[e.doc] = e;
    state.settlement = undefined; // any earlier proposal is stale
  } else if (state.status[e.doc] === "verified") {
    note = "An earlier copy of this document is already verified and stays on file; this copy was rejected.";
  } else {
    state.status[e.doc] = "rejected";
  }
  return { accepted: true, doc: e.doc, status: v.status, checks: v.checks, suggestedFollowUp: v.followUp, note };
}

export function queueFollowUp(state: ClaimState, doc: DocId, message: string, corpus: string) {
  const req = CHECKLIST.find((r) => r.doc === doc);
  if (!req) return { queued: false as const, error: `"${doc}" is not on this claim's checklist.` };
  if (state.status[doc] === "verified") return { queued: false as const, error: `${req.name} is already verified. No follow-up needed.` };
  const bad = ungroundedAmounts(message, corpus);
  if (bad.length) return { queued: false as const, error: `Message contains amounts that are not in the claim file or documents: ${bad.join(", ")}. Remove them.` };
  const item: OutboxItem = { doc, to: req.from, channel: req.channel, message: message.slice(0, 800) };
  state.outbox = [...state.outbox.filter((o) => o.doc !== doc), item];
  return { queued: true as const, to: item.to, channel: item.channel, policy: "Follow-up on an already-approved request; sent within carrier cadence and quiet hours." };
}

export function settle(state: ClaimState) {
  const outstanding = CHECKLIST.filter((r) => state.status[r.doc] !== "verified").map((r) => `${r.name} (${state.status[r.doc] ?? "missing"})`);
  if (outstanding.length) return { ready: false as const, outstanding, message: "File is not complete. No settlement can be proposed until every required document is verified." };
  const val = state.received.valuation;
  const pay = state.received.payoff;
  const s = proposeSettlement(val?.doc === "valuation" ? val.acv : 0, FACTS.deductible, pay?.doc === "payoff" ? pay.amount : undefined);
  state.settlement = s;
  const activity: Activity = s.escalate
    ? { kind: "escalation", subject: "Negative equity: adjuster decision required", detail: s.reason ?? "", assignedTo: ADJUSTER }
    : { kind: "ready", subject: "Ready for settlement decision", detail: `Proposed ${usd(s.toLender)} to lender, ${usd(s.toInsured)} to insured (ACV ${usd(s.acv)} less ${usd(s.deductible)} deductible).`, assignedTo: ADJUSTER };
  state.activities = [...state.activities.filter((a) => a.subject !== activity.subject), activity];
  return {
    ready: true as const,
    settlement: s,
    decideBy: regulatoryDeadlines(FACTS.reportedDate, CLAIM_CLOCK).decideBy,
    next: `Activity created for adjuster ${ADJUSTER}. This is a proposal only: a licensed adjuster must approve before any payment.`,
  };
}

export function escalate(state: ClaimState, subject: string, reason: string) {
  const activity: Activity = { kind: "escalation", subject: subject.slice(0, 120), detail: reason.slice(0, 600), assignedTo: ADJUSTER };
  state.activities = [...state.activities, activity].slice(-10);
  return { escalated: true as const, assignedTo: ADJUSTER };
}

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
