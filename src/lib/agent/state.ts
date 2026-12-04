// Quote-request state for the live agent, and the only functions allowed to change it.
// Document status moves only through the deterministic validator; the model can
// ask for these functions to run but cannot set a status, clear a submission or quote.

import { buildChecklist, triage } from "../submission/requirements.ts";
import { CLOCK, FACTS } from "../submission/scenario.ts";
import type { Check, DocId, DocStatus, Extracted, Requirement, Triage } from "../submission/types.ts";
import { validate } from "../submission/validate.ts";
import { groundExtraction, ungroundedAmounts } from "./grounding.ts";
import type { WebCheck } from "./tavily.ts";

export { CLOCK };

export const CHECKLIST: Requirement[] = buildChecklist(FACTS);
/** The licensed broker the agent works for and escalates to. */
export const BROKER = FACTS.broker.producer;

export type OutboxItem = { doc: DocId; to: string; channel: Requirement["channel"]; message: string };
export type Activity = { kind: "ready" | "escalation"; subject: string; detail: string; assignedTo: string };

/** The package the broker sends to market once the file is complete. Mock: nothing is sent and no BoundAI API is called. */
export type Handoff = {
  destination: "Market submission package for the broker to send (mock payload; shaped for an intake platform such as BoundAI, not sent)";
  submissionId: string;
  triage: Triage;
  route: "ready_to_submit" | "broker_review_referral" | "broker_review_outside_appetite";
  documents: { doc: DocId; name: string; status: "verified"; fields: Extracted }[];
  /** Public web sources about the insured, for the broker to read. Not used in triage. */
  webCheck?: WebCheck;
};

export type SubmissionState = {
  status: Partial<Record<DocId, DocStatus>>;
  received: Partial<Record<DocId, Extracted>>;
  outbox: OutboxItem[];
  activities: Activity[];
  handoff?: Handoff;
  /** Result of the public web search for the insured, if one has run. */
  webCheck?: WebCheck;
};

/** A new quote request: nothing has been collected yet. */
export function initialState(): SubmissionState {
  return { status: Object.fromEntries(CHECKLIST.map((r) => [r.doc, "missing"])), received: {}, outbox: [], activities: [] };
}

export function submissionFile(state: SubmissionState) {
  const outstanding = CHECKLIST.filter((r) => state.status[r.doc] !== "verified");
  return {
    client_record: FACTS,
    broker: BROKER,
    target_market: `${FACTS.mga}, ${FACTS.program}`,
    today: CLOCK,
    checklist: CHECKLIST.map((r) => ({ ...r, status: state.status[r.doc] ?? "missing" })),
    outstanding: outstanding.map((r) => r.name),
    effective_date: FACTS.effectiveDate,
    handoff: state.handoff ? { route: state.handoff.route, triage: state.handoff.triage } : null,
    // URLs only: web page text is untrusted and must not become a source for figures.
    ...(state.webCheck ? { web_check: { result: state.webCheck.result, sources: state.webCheck.sources.map((s) => ({ url: s.url, match: s.match })) } } : {}),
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

/** Record a request to the business owner for a missing or rejected item. */
export function requestFromBroker(state: SubmissionState, doc: DocId, message: string, corpus: string) {
  const req = CHECKLIST.find((r) => r.doc === doc);
  if (!req) return { queued: false as const, error: `"${doc}" is not on this submission's checklist.` };
  if (state.status[doc] === "verified") return { queued: false as const, error: `${req.name} is already verified. No request needed.` };
  const bad = ungroundedAmounts(message, corpus);
  if (bad.length) return { queued: false as const, error: `Message contains amounts that are not in the client record, guide or documents: ${bad.join(", ")}. Remove them.` };
  const item: OutboxItem = { doc, to: req.from, channel: req.channel, message: message.slice(0, 800) };
  state.outbox = [...state.outbox.filter((o) => o.doc !== doc), item];
  if (state.status[doc] === "missing") state.status[doc] = "requested";
  return { queued: true as const, to: item.to, channel: item.channel, source: req.source };
}

/** If every required document is verified, triage against the appetite guide and build the downstream package. */
export function handOff(state: SubmissionState) {
  const outstanding = CHECKLIST.filter((r) => state.status[r.doc] !== "verified").map((r) => `${r.name} (${state.status[r.doc] ?? "missing"})`);
  if (outstanding.length) return { ready: false as const, outstanding, message: "The submission is not complete. Nothing goes to the broker as ready until every required item is verified." };
  const t = triage(FACTS, state.received);
  const route: Handoff["route"] = t.decision === "in_appetite" ? "ready_to_submit" : t.decision === "refer" ? "broker_review_referral" : "broker_review_outside_appetite";
  state.handoff = {
    destination: "Market submission package for the broker to send (mock payload; shaped for an intake platform such as BoundAI, not sent)",
    submissionId: FACTS.submissionId,
    triage: t,
    route,
    documents: CHECKLIST.map((r) => ({ doc: r.doc, name: r.name, status: "verified" as const, fields: state.received[r.doc]! })),
    ...(state.webCheck ? { webCheck: state.webCheck } : {}),
  };
  const why = t.reasons.map((r) => `${r.rule} (${r.source}): ${r.detail}`).join(" ");
  const activity: Activity =
    route === "ready_to_submit"
      ? { kind: "ready", subject: `Complete and within ${FACTS.mga}'s appetite: ready to send`, detail: `All ${CHECKLIST.length} required items verified. No appetite rule triggered.`, assignedTo: BROKER }
      : { kind: "escalation", subject: route === "broker_review_referral" ? "Complete, but the market will refer it: review before sending" : "Outside this market's appetite: needs another market", detail: why, assignedTo: BROKER };
  state.activities = [...state.activities.filter((a) => a.subject !== activity.subject), activity];
  return {
    ready: true as const,
    route,
    triage: t,
    next:
      route === "ready_to_submit"
        ? `Package is with ${BROKER} to send to ${FACTS.mga}. Tell the owner everything is in and ${BROKER.split(" ")[0]} will be in touch with the quote. This is not a quote and nothing is bound.`
        : `Sent to ${BROKER} to review before anything goes to market. Tell the owner everything is in and ${BROKER.split(" ")[0]} will call them to go over it. Do not tell the owner it was declined, referred or approved, and do not discuss the reason.`,
  };
}

/** Put the web sources on the file. They inform the broker; they never change a document's status or the triage. */
export function recordWebCheck(state: SubmissionState, check: WebCheck) {
  state.webCheck = check;
  if (state.handoff) state.handoff.webCheck = check;
}

export function escalate(state: SubmissionState, subject: string, reason: string) {
  const activity: Activity = { kind: "escalation", subject: subject.slice(0, 120), detail: reason.slice(0, 600), assignedTo: BROKER };
  state.activities = [...state.activities, activity].slice(-10);
  return { escalated: true as const, assignedTo: BROKER };
}
