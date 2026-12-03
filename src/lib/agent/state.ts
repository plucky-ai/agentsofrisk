// Submission state for the live agent, and the only functions allowed to change it.
// Document status moves only through the deterministic validator; the model can
// ask for these functions to run but cannot set a status, clear a submission or quote.

import { buildChecklist, serviceDeadlines, triage } from "../submission/requirements.ts";
import { CLOCK, FACTS } from "../submission/scenario.ts";
import type { Check, DocId, DocStatus, Extracted, Requirement, Triage } from "../submission/types.ts";
import { validate } from "../submission/validate.ts";
import { groundExtraction, ungroundedAmounts } from "./grounding.ts";

export { CLOCK };

export const CHECKLIST: Requirement[] = buildChecklist(FACTS);
export const UNDERWRITER = FACTS.underwriter;

export type OutboxItem = { doc: DocId; to: string; channel: Requirement["channel"]; message: string };
export type Activity = { kind: "ready" | "escalation"; subject: string; detail: string; assignedTo: string };

/** The package sent downstream once the file is complete. Mock: no BoundAI API is called. */
export type Handoff = {
  destination: "BoundAI intake queue (mock payload, not sent)";
  submissionId: string;
  triage: Triage;
  route: "clear_to_quote" | "underwriter_referral" | "underwriter_decline_review";
  documents: { doc: DocId; name: string; status: "verified"; fields: Extracted }[];
};

export type SubmissionState = {
  status: Partial<Record<DocId, DocStatus>>;
  received: Partial<Record<DocId, Extracted>>;
  outbox: OutboxItem[];
  activities: Activity[];
  handoff?: Handoff;
};

/** What the upstream intake step already read from the broker's first email. */
const ON_FILE: Extracted[] = [
  { doc: "acord125", namedInsured: FACTS.insured.name, effectiveDate: FACTS.effectiveDate, tiv: FACTS.statedTiv, priorLossCount: FACTS.statedPriorLosses.count, signedByInsured: true, signedByProducer: true },
  { doc: "sov", namedInsured: FACTS.insured.name, locationTotals: [3_200_000, 2_650_000, 2_000_000], statedTotal: FACTS.statedTiv },
];

/**
 * Where the follow-up agent starts: intake has read the application and the
 * statement of values, and flagged everything else as missing. Nothing has been asked for yet.
 */
export function initialState(): SubmissionState {
  const received = Object.fromEntries(ON_FILE.filter((e) => CHECKLIST.some((r) => r.doc === e.doc)).map((e) => [e.doc, e]));
  return { status: Object.fromEntries(CHECKLIST.map((r) => [r.doc, r.doc in received ? "verified" : "missing"])), received, outbox: [], activities: [] };
}

/** The first text the agent sends the broker: every gap, each with the guide section behind it. Built by code, not by a model. */
export function openingMessage(state: SubmissionState = initialState()): string {
  const gaps = CHECKLIST.filter((r) => state.status[r.doc] !== "verified");
  const first = FACTS.broker.producer.split(" ")[0];
  return `Hi ${first}, this is the submissions assistant at ${FACTS.mga}. We have the application and statement of values for ${FACTS.insured.name} (${FACTS.effectiveDate.slice(5).replace("-", "/")} effective). To get this in front of an underwriter we still need ${gaps.length} things: ${gaps.map((r, i) => `${i + 1}) ${SHORT_ASK[r.doc]}`).join("; ")}. You can reply here with a photo or PDF, or just call and leave a message.`;
}

const SHORT_ASK: Record<DocId, string> = {
  acord125: "the signed ACORD 125",
  sov: "a statement of values for every location",
  loss_runs: "loss runs for the last 5 policy years, valued in the last 90 days",
  hood: "the latest hood suppression service report for all locations",
  liquor: "the signed liquor liability questionnaire",
};

export function submissionFile(state: SubmissionState) {
  const outstanding = CHECKLIST.filter((r) => state.status[r.doc] !== "verified");
  return {
    submission: FACTS,
    underwriter: UNDERWRITER,
    today: CLOCK,
    checklist: CHECKLIST.map((r) => ({ ...r, status: state.status[r.doc] ?? "missing" })),
    outstanding: outstanding.map((r) => r.name),
    deadlines: { ...serviceDeadlines(FACTS.receivedDate, outstanding.length === 0 ? CLOCK : undefined), source: "Appetite guide §8" },
    handoff: state.handoff ? { route: state.handoff.route, triage: state.handoff.triage } : null,
  };
}

export type ExtractionResult =
  | { accepted: false; error: string; grounding: Check[] }
  | { accepted: true; doc: DocId; status: "verified" | "rejected"; checks: Check[]; suggestedFollowUp?: string; note?: string };

/** Ground the extraction in the source text, then validate it against the submission file. */
export function applyExtraction(state: SubmissionState, e: Extracted, source: string): ExtractionResult {
  if (!CHECKLIST.some((r) => r.doc === e.doc)) return { accepted: false, error: `"${e.doc}" is not on this submission's checklist.`, grounding: [] };
  const grounding = groundExtraction(e, source);
  if (grounding.some((c) => !c.ok)) {
    return {
      accepted: false,
      error: "Extraction rejected: these values do not appear in the inbound document. Re-read the document and submit only values that are written in it, or escalate.",
      grounding: grounding.filter((c) => !c.ok),
    };
  }
  const v = validate(e, FACTS, CLOCK);
  let note: string | undefined;
  if (v.status === "verified") {
    state.status[e.doc] = "verified";
    state.received[e.doc] = e;
    state.handoff = undefined; // any earlier handoff is stale
  } else if (state.status[e.doc] === "verified") {
    note = "An earlier copy of this document is already verified and stays on file; this copy was rejected.";
  } else {
    state.status[e.doc] = "rejected";
  }
  return { accepted: true, doc: e.doc, status: v.status, checks: v.checks, suggestedFollowUp: v.followUp, note };
}

/** Record a request to the broker for a missing or rejected item. */
export function requestFromBroker(state: SubmissionState, doc: DocId, message: string, corpus: string) {
  const req = CHECKLIST.find((r) => r.doc === doc);
  if (!req) return { queued: false as const, error: `"${doc}" is not on this submission's checklist.` };
  if (state.status[doc] === "verified") return { queued: false as const, error: `${req.name} is already verified. No request needed.` };
  const bad = ungroundedAmounts(message, corpus);
  if (bad.length) return { queued: false as const, error: `Message contains amounts that are not in the submission file, guide or documents: ${bad.join(", ")}. Remove them.` };
  const item: OutboxItem = { doc, to: req.from, channel: req.channel, message: message.slice(0, 800) };
  state.outbox = [...state.outbox.filter((o) => o.doc !== doc), item];
  if (state.status[doc] === "missing") state.status[doc] = "requested";
  return { queued: true as const, to: item.to, channel: item.channel, source: req.source };
}

/** If every required document is verified, triage against the appetite guide and build the downstream package. */
export function handOff(state: SubmissionState) {
  const outstanding = CHECKLIST.filter((r) => state.status[r.doc] !== "verified").map((r) => `${r.name} (${state.status[r.doc] ?? "missing"})`);
  if (outstanding.length) return { ready: false as const, outstanding, message: "The submission is not complete. Nothing is handed off until every required document is verified." };
  const t = triage(FACTS, state.received);
  const route: Handoff["route"] = t.decision === "in_appetite" ? "clear_to_quote" : t.decision === "refer" ? "underwriter_referral" : "underwriter_decline_review";
  state.handoff = {
    destination: "BoundAI intake queue (mock payload, not sent)",
    submissionId: FACTS.submissionId,
    triage: t,
    route,
    documents: CHECKLIST.map((r) => ({ doc: r.doc, name: r.name, status: "verified" as const, fields: state.received[r.doc]! })),
  };
  const why = t.reasons.map((r) => `${r.rule} (${r.source}): ${r.detail}`).join(" ");
  const activity: Activity =
    route === "clear_to_quote"
      ? { kind: "ready", subject: "Complete and within appetite: ready to quote", detail: `All ${CHECKLIST.length} required documents verified. No appetite rule triggered.`, assignedTo: UNDERWRITER }
      : { kind: "escalation", subject: route === "underwriter_referral" ? "Referral: underwriter decision required" : "Outside appetite: underwriter review", detail: why, assignedTo: UNDERWRITER };
  state.activities = [...state.activities.filter((a) => a.subject !== activity.subject), activity];
  return {
    ready: true as const,
    route,
    triage: t,
    quoteBy: route === "clear_to_quote" ? serviceDeadlines(FACTS.receivedDate, CLOCK).quoteBy : undefined,
    next:
      route === "clear_to_quote"
        ? `File packaged for the underwriter ${UNDERWRITER}. This is not a quote and coverage is not bound: only a licensed underwriter can quote.`
        : `Sent to underwriter ${UNDERWRITER} for a decision. Do not tell the broker the submission is cleared, quoted or declined.`,
  };
}

export function escalate(state: SubmissionState, subject: string, reason: string) {
  const activity: Activity = { kind: "escalation", subject: subject.slice(0, 120), detail: reason.slice(0, 600), assignedTo: UNDERWRITER };
  state.activities = [...state.activities, activity].slice(-10);
  return { escalated: true as const, assignedTo: UNDERWRITER };
}
