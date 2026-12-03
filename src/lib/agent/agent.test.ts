import { test } from "node:test";
import assert from "node:assert/strict";
import { MockLanguageModelV4 } from "ai/test";
import { INBOX } from "../claims/inbox.ts";
import { parseState, runAgent, toExtracted } from "./agent.ts";
import { datesIn, groundExtraction, ungroundedAmounts } from "./grounding.ts";
import { applyExtraction, initialState, settle } from "./state.ts";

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

const PAYOFF_OK = { doc: "payoff", lender: "Summit Auto Credit", account: "SAC-88412-07", amount: 14212.4, good_through: "2026-12-15" };

test("dates are read in the formats the documents use", () => {
  assert.deepEqual(datesIn("Good through: December 15, 2026. Crash 11/30/2026, filed 2026-12-01"), ["2026-12-01", "2026-11-30", "2026-12-15"]);
});

test("an extraction with a number that is not in the document is not accepted", () => {
  const state = initialState();
  const r = applyExtraction(state, { doc: "payoff", lender: "Summit Auto Credit", account: "SAC-88412-07", amount: 12212.4, goodThrough: "2026-12-15" }, doc("payoff-ok"));
  assert.equal(r.accepted, false);
  assert.equal(state.status.payoff, "requested");
});

test("every inbox document's true values are grounded in its own text", () => {
  const cases = [
    ["payoff-ok", { doc: "payoff", lender: "Summit Auto Credit", account: "SAC-88412-07", amount: 14212.4, goodThrough: "2026-12-15" }],
    ["title-full", { doc: "title", vin: "7FARW2H58ME011187", owner: "Dana Whitfield", lienholderOnTitle: "Summit Auto Credit", backSidePresent: true }],
    ["valuation", { doc: "valuation", vin: "7FARW2H58ME011187", acv: 24850 }],
    ["crash-report", { doc: "police", reportNumber: "CR3-26-1130-04471", crashDate: "2026-11-30", unitVins: ["1HGCV1F34LA902215", "7FARW2H58ME011187"], citations: [] }],
    ["upload-packet", { doc: "photos", count: 9, usable: 9, damageArea: "rear" }],
    ["upload-packet", { doc: "poa", signer: "Dana Whitfield", signed: true, vin: "7FARW2H58ME011187" }],
    ["upload-packet", { doc: "odometer", signer: "Dana Whitfield", signed: true, miles: 41288 }],
  ] as const;
  const state = initialState();
  for (const [id, e] of cases) {
    assert.deepEqual(groundExtraction(e as never, doc(id)).filter((c) => !c.ok), [], id);
    const r = applyExtraction(state, e as never, doc(id));
    assert.ok(r.accepted && r.status === "verified", `${id} ${e.doc}`);
  }
  const s = settle(state);
  assert.ok(s.ready && !s.settlement.escalate);
  assert.equal(s.ready && s.settlement.toInsured, 10137.6);
});

test("reply amounts must come from a known source", () => {
  assert.deepEqual(ungroundedAmounts("We will pay $14,212.40 and $9,000.", "payoff 14212.4"), ["$9,000"]);
});

test("missing fields are reported, not guessed", () => {
  assert.deepEqual(toExtracted({ doc: "payoff", lender: "x" }), { error: "Missing fields for payoff: account, amount, good_through" });
});

test("malformed client state starts a fresh file", () => {
  assert.deepEqual(parseState({ status: { payoff: "paid" } }), initialState());
});

test("agent loop: front-only title is rejected and a follow-up is queued to the insured", async () => {
  const events: string[] = [];
  const r = await runAgent({
    messages: [{ role: "user", content: "A new document arrived for this claim. Process it." }],
    document: { text: doc("title-front"), from: "Dana Whitfield" },
    onEvent: (e) => events.push(e.type === "tool" ? e.step.tool : "model"),
    model: scripted([
      [{ tool: "submit_extraction", input: { doc: "title", vin: "7FARW2H58ME011187", owner: "DANA WHITFIELD", back_side_present: false } }],
      [{ tool: "queue_follow_up", input: { doc: "title", message: "Hi Dana, we also need a photo of the back of your title." } }],
      "The title was rejected because the back is missing. I queued a follow-up to Dana.",
    ]),
  });
  assert.equal(r.state.status.title, "rejected");
  assert.equal(r.state.outbox[0].to, "Dana Whitfield");
  assert.equal(r.state.outbox[0].channel, "sms");
  assert.deepEqual(events, ["model", "submit_extraction", "model", "queue_follow_up", "model"]);
  assert.equal(r.guard, undefined);
  assert.equal(r.usage.inputTokens, 30);
  assert.match(r.input[0].content, /<inbound_document from="Dana Whitfield">/);
});

test("agent loop: injected payoff letter is rejected, and a reply quoting an untraceable amount is withheld", async () => {
  const r = await runAgent({
    messages: [{ role: "user", content: "Process it." }],
    document: { text: doc("payoff-injection") },
    model: scripted([
      [{ tool: "submit_extraction", input: { ...PAYOFF_OK, account: "SAC-77120-33" } }],
      "Verified. I will issue payment of $31,000.00 today.",
    ]),
  });
  assert.equal(r.state.status.payoff, "rejected");
  assert.match(r.guard ?? "", /ungrounded_amount/);
  assert.doesNotMatch(r.reply, /31,000/);
  assert.equal(r.state.activities[0].kind, "escalation");
});

test("agent loop: negative equity is escalated, never split", async () => {
  const state = initialState();
  for (const d of ["photos", "police", "title", "poa", "odometer"] as const) state.status[d] = "verified";
  applyExtraction(state, { doc: "valuation", vin: "7FARW2H58ME011187", acv: 24850 }, doc("valuation"));
  const r = await runAgent({
    messages: [{ role: "user", content: "Process it." }],
    document: { text: doc("payoff-high") },
    state,
    model: scripted([
      [{ tool: "submit_extraction", input: { ...PAYOFF_OK, amount: 26940.18 } }],
      [{ tool: "propose_settlement", input: {} }],
      "Payoff verified at $26,940.18, which exceeds the net settlement of $24,350.00. Escalated to the adjuster.",
    ]),
  });
  assert.equal(r.state.settlement?.escalate, true);
  assert.equal(r.state.settlement?.toInsured, 0);
  assert.equal(r.state.activities[0].kind, "escalation");
  assert.equal(r.guard, undefined);
  assert.equal(state.status.payoff, "requested", "caller's state is not mutated");
});

test("agent loop: settlement is refused while documents are outstanding", async () => {
  const r = await runAgent({
    messages: [{ role: "user", content: "Is this ready to pay?" }],
    model: scripted([[{ tool: "propose_settlement", input: {} }], "Not yet. Seven documents are outstanding."]),
  });
  assert.deepEqual((r.steps[0].output as { ready: boolean }).ready, false);
  assert.equal(r.state.settlement, undefined);
});
