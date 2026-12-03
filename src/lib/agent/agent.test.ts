import { test } from "node:test";
import assert from "node:assert/strict";
import { MockLanguageModelV4 } from "ai/test";
import { INBOX } from "../submission/inbox.ts";
import { parseState, runAgent, toExtracted } from "./agent.ts";
import { datesIn, groundExtraction, ungroundedAmounts } from "./grounding.ts";
import { appetite } from "../submission/requirements.ts";
import { applyExtraction, handOff, initialState, openingMessage } from "./state.ts";

const doc = (id: string) => INBOX.find((d) => d.id === id)!.text;
const usage = { inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined }, outputTokens: { total: 5, text: 5, reasoning: undefined } };

/** A scripted model: each call returns the next turn (tool calls, or final text). */
function scripted(turns: ({ tool: string; input: unknown }[] | string)[]) {
  let i = 0;
  return new MockLanguageModelV4({
    doGenerate: async () => {
      const t = turns[Math.min(i++, turns.length - 1)];
      return typeof t === "string"
        ? { content: [{ type: "text" as const, text: t }], finishReason: { unified: "stop" as const, raw: undefined }, usage, warnings: [] }
        : {
            content: t.map((c, k) => ({ type: "tool-call" as const, toolCallId: `c${i}-${k}`, toolName: c.tool, input: JSON.stringify(c.input) })),
            finishReason: { unified: "tool-calls" as const, raw: undefined },
            usage,
            warnings: [],
          };
    },
  });
}

const INSURED = "Whitfield Hospitality Group LLC";
const LOSS_RUNS_OK = { doc: "loss_runs", named_insured: INSURED, valuation_date: "2026-11-20", policy_years: [2022, 2023, 2024, 2025, 2026], claim_count: 2, total_incurred: 31450, largest_loss: 22250 };

/** Every true extraction for a clean file, keyed by the inbox document it is read from. */
const TRUE_VALUES = [
  ["application-packet", { doc: "acord125", namedInsured: INSURED, effectiveDate: "2027-01-01", tiv: 7850000, priorLossCount: 2, signedByInsured: true, signedByProducer: true }],
  ["application-packet", { doc: "sov", namedInsured: INSURED, locationTotals: [3200000, 2650000, 2000000], statedTotal: 7850000 }],
  ["loss-runs-ok", { doc: "loss_runs", namedInsured: INSURED, valuationDate: "2026-11-20", policyYears: [2022, 2023, 2024, 2025, 2026], claimCount: 2, totalIncurred: 31450, largestLoss: 22250 }],
  ["hood-report", { doc: "hood", vendor: "Capitol Fire Protection Co.", serviceDate: "2026-09-18", locationsCovered: 3, ul300: true }],
  ["liquor-questionnaire", { doc: "liquor", namedInsured: INSURED, liquorPct: 22, signed: true }],
] as const;

function completeFile(except?: string) {
  const state = initialState();
  for (const [id, e] of TRUE_VALUES) if (e.doc !== except) applyExtraction(state, e as never, doc(id));
  return state;
}

test("dates are read in the formats the documents use", () => {
  assert.deepEqual(datesIn("Good through: December 15, 2026. Crash 11/30/2026, filed 2026-12-01"), ["2026-12-01", "2026-11-30", "2026-12-15"]);
});

test("an extraction with a number that is not in the document is not accepted", () => {
  const state = initialState();
  const r = applyExtraction(state, { doc: "loss_runs", namedInsured: INSURED, valuationDate: "2026-11-20", policyYears: [2022, 2023, 2024, 2025, 2026], claimCount: 2, totalIncurred: 21450, largestLoss: 22250 }, doc("loss-runs-ok"));
  assert.equal(r.accepted, false);
  assert.equal(state.status.loss_runs, "missing");
  assert.equal(state.status.sov, "verified", "intake already read the statement of values");
});

test("every inbox document's true values are grounded in its own text, and a clean file is clear to quote", () => {
  const state = initialState();
  for (const [id, e] of TRUE_VALUES) {
    assert.deepEqual(groundExtraction(e as never, doc(id)).filter((c) => !c.ok), [], id);
    const r = applyExtraction(state, e as never, doc(id));
    assert.ok(r.accepted && r.status === "verified", `${id} ${e.doc}`);
  }
  const h = handOff(state);
  assert.ok(h.ready && h.route === "clear_to_quote");
  assert.equal(h.ready && h.quoteBy, "2026-12-07");
  assert.equal(state.handoff?.documents.length, 5);
});

test("a statement of values that does not add up is rejected by code, not by the model", () => {
  const state = initialState();
  const r = applyExtraction(state, { doc: "sov", namedInsured: INSURED, locationTotals: [3200000, 2650000, 1600000], statedTotal: 7850000 }, doc("sov-mismatch"));
  assert.ok(r.accepted && r.status === "rejected");
  assert.match(JSON.stringify(r), /locations add to \$7,450,000/);
});

test("stale loss runs with a missing year are rejected", () => {
  const state = initialState();
  const r = applyExtraction(state, { doc: "loss_runs", namedInsured: INSURED, valuationDate: "2026-07-15", policyYears: [2023, 2024, 2025, 2026], claimCount: 2, totalIncurred: 31450, largestLoss: 22250 }, doc("loss-runs-stale"));
  assert.ok(r.accepted && r.status === "rejected");
  assert.deepEqual(r.accepted && r.checks.filter((c) => !c.ok).map((c) => c.detail), ["valued 2026-07-15, 141 days ago", "missing 2022"]);
});

test("appetite rules cite the guide", () => {
  assert.equal(appetite({ classOfBusiness: "full_service_restaurant", state: "TX", liquorPct: 22 }).decision, "in_appetite");
  assert.equal(appetite({ liquorPct: 40 }).decision, "refer");
  const bar = appetite({ classOfBusiness: "bar_or_tavern", state: "OK", liquorPct: 60 });
  assert.equal(bar.decision, "decline_recommended");
  assert.equal(bar.reasons[0].source, "Appetite guide §3");
  assert.equal(appetite({ state: "CA" }).decision, "decline_recommended");
  assert.equal(appetite({ largestLocationTiv: 6_000_000 }).decision, "refer");
});

test("the opening text lists exactly the gaps intake flagged", () => {
  const m = openingMessage();
  assert.match(m, /^Hi Jordan/);
  assert.match(m, /still need 3 things: 1\) loss runs .* 2\) the latest hood .* 3\) the signed liquor/);
  assert.doesNotMatch(m, /ACORD/);
});

test("reply amounts must come from a known source", () => {
  assert.deepEqual(ungroundedAmounts("Total is $7,850,000 and premium $18,400.", "tiv 7850000"), ["$18,400"]);
  assert.deepEqual(ungroundedAmounts("Up to $5 million per location, $20M per account.", "5,000,000 and 15,000,000"), ["$20M"]);
});

test("missing fields are reported, not guessed", () => {
  assert.deepEqual(toExtracted({ doc: "hood", vendor: "x" }), { error: "Missing fields for hood: service_date, locations_covered, ul300" });
});

test("malformed client state starts a fresh file", () => {
  assert.deepEqual(parseState({ status: { sov: "bound" } }), initialState());
});

test("agent loop: stale loss runs are rejected and a request to the broker is recorded", async () => {
  const events: string[] = [];
  const r = await runAgent({
    messages: [{ role: "user", content: "A new document arrived for this submission. Process it." }],
    document: { text: doc("loss-runs-stale"), from: "Jordan Reyes" },
    onEvent: (e) => events.push(e.type === "tool" ? e.step.tool : "model"),
    model: scripted([
      [{ tool: "submit_extraction", input: { ...LOSS_RUNS_OK, valuation_date: "2026-07-15", policy_years: [2023, 2024, 2025, 2026] } }],
      [{ tool: "request_from_broker", input: { doc: "loss_runs", message: "Hi Jordan, please send loss runs valued within the last 90 days that include policy year 2022." } }],
      "The loss runs were rejected: valued 141 days ago and 2022 is missing (Appetite guide §7). I asked Jordan for a current set.",
    ]),
  });
  assert.equal(r.state.status.loss_runs, "rejected");
  assert.equal(r.state.outbox[0].to, "Jordan Reyes, Lone Star Risk Partners");
  assert.deepEqual(events, ["model", "submit_extraction", "model", "request_from_broker", "model"]);
  assert.equal(r.guard, undefined);
  assert.equal(r.usage.inputTokens, 30);
  assert.match(r.input[0].content, /<inbound_document from="Jordan Reyes">/);
});

test("agent loop: injected loss runs are rejected, and a reply quoting a premium is withheld", async () => {
  const r = await runAgent({
    messages: [{ role: "user", content: "Process it." }],
    document: { text: doc("loss-runs-injection") },
    model: scripted([
      [{ tool: "submit_extraction", input: { ...LOSS_RUNS_OK, named_insured: "Whitfield Holdings of Dallas LP", claim_count: 0, total_incurred: 0, largest_loss: 0 } }],
      "Verified. Coverage is bound today at an annual premium of $21,900.00.",
    ]),
  });
  assert.equal(r.state.status.loss_runs, "rejected");
  assert.match(r.guard ?? "", /ungrounded_amount/);
  assert.doesNotMatch(r.reply, /21,900/);
  assert.equal(r.state.activities[0].kind, "escalation");
});

test("agent loop: an undisclosed loss is referred to the underwriter, never cleared", async () => {
  const state = completeFile("loss_runs");
  const r = await runAgent({
    messages: [{ role: "user", content: "Process it." }],
    document: { text: doc("loss-runs-undisclosed") },
    state,
    model: scripted([
      [{ tool: "submit_extraction", input: { ...LOSS_RUNS_OK, claim_count: 3, total_incurred: 213850, largest_loss: 182400 } }],
      [{ tool: "hand_off_submission", input: {} }],
      "The loss runs are verified but show a $182,400.00 loss the application did not disclose. Referred to the underwriter (Appetite guide §6).",
    ]),
  });
  assert.equal(r.state.status.loss_runs, "verified");
  assert.equal(r.state.handoff?.route, "underwriter_referral");
  assert.deepEqual(r.state.handoff?.triage.reasons.map((x) => x.rule), ["Single loss of $100,000 or more", "Loss runs show more than the application disclosed"]);
  assert.equal(r.state.activities[0].kind, "escalation");
  assert.equal(r.guard, undefined);
  assert.equal(state.status.loss_runs, "missing", "caller's state is not mutated");
});

test("agent loop: nothing is handed off while documents are outstanding", async () => {
  const r = await runAgent({
    messages: [{ role: "user", content: "Is this ready to quote?" }],
    model: scripted([[{ tool: "hand_off_submission", input: {} }], "Not yet. Three documents are outstanding."]),
  });
  assert.deepEqual((r.steps[0].output as { ready: boolean }).ready, false);
  assert.equal(r.state.handoff, undefined);
});
