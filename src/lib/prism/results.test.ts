import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { fetchPrismResults, normalizeStats, normalizeTrace, summarizeAgents } from "./results.ts";

const trace = (over: Record<string, unknown> = {}) => ({
  id: "16409f99-be22-4d98-b32c-c37533174eb9",
  created_at: "2026-12-04T00:27:08.765848Z",
  agent_id: "aor-submission-intake-v1",
  agent_name: "Agents of Risk: submission intake",
  session_id: "s-1",
  model: "anthropic/claude-haiku-5.5",
  latency_ms: 7475,
  cost_usd: 0.0207,
  input_preview: "Hi, I need a quote.",
  evaluation: { response_quality: 82, satisfaction_score: 75, flag_for_review: false },
  guardrail_flags: [],
  metadata: { category: "clean_file" },
  ...over,
});

const realFetch = globalThis.fetch;
const env = { ...process.env };
afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...env };
});

function stubFetch(handler: (url: URL, init?: RequestInit) => Response) {
  const calls: { url: URL; init?: RequestInit }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push({ url, init });
    return handler(url, init);
  }) as typeof fetch;
  return calls;
}

test("normalizeTrace reads scores, flags and seed labels", () => {
  const t = normalizeTrace(trace({ guardrail_flags: [{ rule_type: "pii_phi", action: "flag", rule_name: "PII/PHI Detection" }] }))!;
  assert.equal(t.quality, 82);
  assert.equal(t.satisfaction, 75);
  assert.equal(t.flagged, true);
  assert.equal(t.blocked, false);
  assert.deepEqual(t.rules, ["PII/PHI Detection"]);
  assert.equal(t.category, "clean_file");
  assert.equal(t.url, "https://prism.blockconvey.com/traces/16409f99-be22-4d98-b32c-c37533174eb9");
});

test("normalizeTrace leaves missing scores empty instead of inventing them", () => {
  const t = normalizeTrace({ id: "abc", evaluation: null })!;
  assert.equal(t.quality, null);
  assert.equal(t.satisfaction, null);
  assert.equal(t.latencyMs, null);
  assert.equal(t.flagged, false);
  assert.equal(normalizeTrace({ created_at: "2026-12-04" }), null);
});

test("a blocking guardrail and a review flag both count as flagged", () => {
  assert.equal(normalizeTrace(trace({ guardrail_flags: [{ action: "block", rule_type: "prompt_injection" }] }))!.blocked, true);
  assert.equal(normalizeTrace(trace({ evaluation: { flag_for_review: true } }))!.flagged, true);
});

test("summarizeAgents compares versions by agent_id", () => {
  const traces = [
    trace({ id: "a", evaluation: { response_quality: 60, flag_for_review: true } }),
    trace({ id: "b", session_id: "s-2", evaluation: { response_quality: 80 } }),
    trace({ id: "c", agent_id: "aor-submission-intake-v2", evaluation: { response_quality: 90 } }),
  ].map((t) => normalizeTrace(t)!);
  const [v1, v2] = summarizeAgents(traces);
  assert.deepEqual([v1.agentId, v1.traces, v1.conversations, v1.flagged, v1.avgQuality], ["aor-submission-intake-v1", 2, 2, 1, 70]);
  assert.deepEqual([v2.agentId, v2.traces, v2.flagged, v2.avgQuality], ["aor-submission-intake-v2", 1, 0, 90]);
});

test("normalizeStats prefers the visible total and tolerates an empty body", () => {
  assert.deepEqual(normalizeStats({ total_traces: 50, visible_total_traces: 47, flagged_count: 5, avg_latency_ms: 7426, avg_satisfaction: 73.9, total_cost_usd: 0.9448 }), {
    totalTraces: 47,
    flagged: 5,
    avgLatencyMs: 7426,
    avgSatisfaction: 73.9,
    totalCostUsd: 0.9448,
  });
  assert.equal(normalizeStats(null).totalTraces, null);
});

test("fetchPrismResults is off without a key and never calls PRISM", async () => {
  delete process.env.PRISM_READ_KEY;
  delete process.env.PRISM_API_KEY;
  const calls = stubFetch(() => Response.json({}));
  assert.deepEqual(await fetchPrismResults(), { state: "off" });
  assert.equal(calls.length, 0);
});

test("fetchPrismResults sends the read key and project, and merges pages newest first", async () => {
  process.env.PRISM_READ_KEY = "pt-sk-read";
  process.env.PRISM_API_KEY = "pt-sk-ingest";
  process.env.PRISM_PROJECT_ID = "proj-1";
  const calls = stubFetch((url) => {
    if (url.pathname === "/api/stats") return Response.json({ total_traces: 3, flagged_count: 1 });
    return url.searchParams.get("page") === "1"
      ? Response.json({ traces: [trace({ id: "old", created_at: "2026-12-03T10:00:00Z" }), trace({ id: "new", created_at: "2026-12-04T10:00:00Z" })] })
      : Response.json({ traces: [trace({ id: "new", created_at: "2026-12-04T10:00:00Z" })] });
  });
  const r = await fetchPrismResults();
  assert.equal(r.state, "ok");
  if (r.state !== "ok") return;
  assert.deepEqual(r.traces.map((t) => t.id), ["new", "old"]);
  assert.equal(r.stats.totalTraces, 3);
  assert.equal(r.sampleFull, false);
  assert.equal(calls.length, 3);
  for (const c of calls) {
    assert.equal(new Headers(c.init?.headers).get("X-PRISMtrace-Key"), "pt-sk-read");
    assert.equal(c.url.searchParams.get("project_id"), "proj-1");
  }
});

test("fetchPrismResults explains a key without the read scope", async () => {
  process.env.PRISM_API_KEY = "pt-sk-ingest";
  process.env.PRISM_PROJECT_ID = "proj-1";
  stubFetch(() => Response.json({ detail: "missing scope" }, { status: 403 }));
  const r = await fetchPrismResults();
  assert.equal(r.state, "error");
  assert.match(r.state === "error" ? r.message : "", /read scope/);
});

test("fetchPrismResults reports an unreadable body as an error, not as zero traces", async () => {
  process.env.PRISM_API_KEY = "pt-sk";
  process.env.PRISM_PROJECT_ID = "proj-1";
  stubFetch(() => Response.json({ items: [] }));
  assert.equal((await fetchPrismResults()).state, "error");
});

test("fetchPrismResults still shows traces when the totals call fails, and survives a network error", async () => {
  process.env.PRISM_API_KEY = "pt-sk";
  process.env.PRISM_PROJECT_ID = "proj-1";
  stubFetch((url) => (url.pathname === "/api/stats" ? new Response("nope", { status: 500 }) : Response.json({ traces: [trace()] })));
  const r = await fetchPrismResults();
  assert.equal(r.state === "ok" && r.traces.length, 1);

  globalThis.fetch = (async () => {
    throw new TypeError("fetch failed");
  }) as typeof fetch;
  assert.equal((await fetchPrismResults()).state, "error");
});
