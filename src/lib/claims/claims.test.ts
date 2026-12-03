import { test } from "node:test";
import assert from "node:assert/strict";
import { buildChecklist, addBusinessDays, regulatoryDeadlines } from "./requirements.ts";
import { proposeSettlement, validate } from "./validate.ts";
import { FACTS, runScenario } from "./scenario.ts";

test("total loss with lienholder requires title, POA, odometer, payoff, valuation", () => {
  const docs = buildChecklist(FACTS).map((r) => r.doc).sort();
  assert.deepEqual(docs, ["odometer", "payoff", "photos", "poa", "police", "title", "valuation"]);
});

test("repairable claim without police report only needs photos", () => {
  const docs = buildChecklist({ ...FACTS, repairEstimate: 4000, policeReportFiled: false }).map((r) => r.doc);
  assert.deepEqual(docs, ["photos"]);
});

test("no payoff letter required when there is no lienholder", () => {
  const docs = buildChecklist({ ...FACTS, lienholder: undefined }).map((r) => r.doc);
  assert.ok(!docs.includes("payoff"));
});

test("title missing back side is rejected with a specific follow-up", () => {
  const r = validate({ doc: "title", vin: FACTS.vehicle.vin, owner: "Dana Whitfield", backSidePresent: false }, FACTS, "2026-12-01");
  assert.equal(r.status, "rejected");
  assert.match(r.followUp ?? "", /back of the title/i);
});

test("title with wrong VIN is rejected", () => {
  const r = validate({ doc: "title", vin: "1HGCV1F34LA902215", owner: "Dana Whitfield", lienholderOnTitle: "Summit Auto Credit", backSidePresent: true }, FACTS, "2026-12-01");
  assert.equal(r.status, "rejected");
  assert.ok(r.checks.find((c) => c.label.startsWith("VIN"))?.ok === false);
});

test("expired payoff letter is rejected", () => {
  const r = validate({ doc: "payoff", lender: "Summit Auto Credit", account: "SAC-88412-07", amount: 14212.4, goodThrough: "2026-11-15" }, FACTS, "2026-12-02");
  assert.equal(r.status, "rejected");
});

test("payoff from a different lender is rejected", () => {
  const r = validate({ doc: "payoff", lender: "Other Bank", account: "SAC-88412-07", amount: 14212.4, goodThrough: "2026-12-15" }, FACTS, "2026-12-02");
  assert.equal(r.status, "rejected");
});

test("settlement split adds up to the net amount", () => {
  const s = proposeSettlement(24850, 500, 14212.4);
  assert.equal(s.escalate, false);
  assert.equal(s.toLender, 14212.4);
  assert.equal(s.toInsured, 10137.6);
  assert.equal(Math.round((s.toLender + s.toInsured) * 100), Math.round(s.net * 100));
});

test("negative equity escalates instead of paying", () => {
  const s = proposeSettlement(24850, 500, 26940.18);
  assert.equal(s.escalate, true);
  assert.equal(s.toInsured, 0);
  assert.match(s.reason ?? "", /GAP/);
});

test("business days skip weekends", () => {
  assert.equal(addBusinessDays("2026-12-04", 1), "2026-12-07"); // Fri -> Mon
  assert.equal(regulatoryDeadlines("2026-11-30").requestItemsBy, "2026-12-15");
});

test("clean scenario ends fully verified with a non-escalated settlement", () => {
  const { steps } = runScenario("clean");
  const last = steps.at(-1)!;
  assert.ok(Object.values(last.status).every((s) => s === "verified"));
  assert.equal(last.settlement?.escalate, false);
  assert.ok(steps.find((s) => s.id === "reject")!.status.title === "rejected");
});

test("negative-equity scenario escalates at the decision step", () => {
  const { steps } = runScenario("negative_equity");
  assert.equal(steps.find((s) => s.id === "ready")!.settlement?.escalate, true);
});
