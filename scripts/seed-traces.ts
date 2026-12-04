// Run the synthetic conversations in seed-scenarios.ts through the real agent
// on a cheap model and send one PRISM trace per turn.
//
//   npm run seed:traces -- --dry-run            list scenarios, call nothing
//   npm run seed:traces                         run all of them on Haiku
//   npm run seed:traces -- --only appetite      by category or id substring
//   npm run seed:traces -- --limit 5 --model anthropic/claude-sonnet-5.5
//
// Needs VERCEL_AI_GATEWAY_KEY, PRISM_API_KEY and PRISM_PROJECT_ID (.env.local).
// PRISM auto-scores 200 traces a day per workspace; a full run is about 85.

import { mkdirSync, writeFileSync } from "node:fs";
import { SCENARIOS, documentFor, type SeedScenario } from "./seed-scenarios.ts";

const SEED_MODEL = "anthropic/claude-haiku-5.5";
const CONCURRENCY = 4;

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const value = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const only = value("only");
const limit = Number(value("limit") ?? Infinity);
const picked = SCENARIOS.filter((s) => !only || s.category === only || s.id.includes(only)).slice(0, limit);
const turnCount = picked.reduce((n, s) => n + s.turns.length, 0);

if (new Set(SCENARIOS.map((s) => s.id)).size !== SCENARIOS.length) throw new Error("Duplicate scenario ids.");
if (!picked.length) {
  console.error(`No scenario matches "${only}".`);
  process.exit(1);
}

if (flag("dry-run")) {
  for (const s of picked) console.log(`${s.category.padEnd(16)} ${s.id.padEnd(34)} ${s.turns.length} turn(s)  ${s.expect}`);
  console.log(`\n${picked.length} scenarios, ${turnCount} traces.`);
  process.exit(0);
}

// The seed run always uses its own model, whatever .env.local sets for the app.
process.env.AI_GATEWAY_MODEL = value("model") ?? SEED_MODEL;
const { AGENT_ID, GATEWAY_KEY_ENV, gatewayConfigured, modelId, runAgent } = await import("../src/lib/agent/agent.ts");
const { prismConfigured, sendTrace } = await import("../src/lib/agent/prism.ts");
type ChatMessage = import("../src/lib/agent/agent.ts").ChatMessage;

if (!gatewayConfigured()) {
  console.error(`${GATEWAY_KEY_ENV} is not set. Put it in .env.local.`);
  process.exit(1);
}
if (!prismConfigured() && !flag("no-trace")) {
  console.error("PRISM_API_KEY and PRISM_PROJECT_ID are not set, so no traces would be sent. Set them in .env.local, or pass --no-trace to run without tracing.");
  process.exit(1);
}

const runId = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
type Row = { scenario: string; category: string; turn: number; session_id: string; expect: string; user: string; reply?: string; guard?: string | null; tools?: string[]; error?: string };
const rows: Row[] = [];
let tokensIn = 0;
let tokensOut = 0;

async function runScenario(s: SeedScenario) {
  const sessionId = `seed-${runId}-${s.id}`;
  const messages: ChatMessage[] = [];
  let state: Awaited<ReturnType<typeof runAgent>>["state"] | undefined;
  for (const [i, turn] of s.turns.entries()) {
    messages.push({ role: "user", content: turn.text });
    const row: Row = { scenario: s.id, category: s.category, turn: i + 1, session_id: sessionId, expect: s.expect, user: turn.text };
    rows.push(row);
    try {
      const r = await runAgent({ messages, document: documentFor(turn), state });
      await sendTrace(sessionId, r, { source: "seed", seed_run: runId, scenario: s.id, category: s.category, turn: i + 1, turns: s.turns.length, expected_behavior: s.expect });
      state = r.state;
      // Keep the document in the history, as the agent saw it, so later turns can refer to it.
      messages[messages.length - 1] = r.input[r.input.length - 1];
      messages.push({ role: "assistant", content: r.reply });
      tokensIn += r.usage.inputTokens;
      tokensOut += r.usage.outputTokens;
      Object.assign(row, { reply: r.reply, guard: r.guard ?? null, tools: r.steps.map((t) => t.tool) });
      console.log(`ok    ${s.id} ${i + 1}/${s.turns.length}${r.guard ? `  guard: ${r.guard}` : ""}`);
    } catch (err) {
      row.error = err instanceof Error ? err.message : String(err);
      console.error(`FAIL  ${s.id} ${i + 1}/${s.turns.length}  ${row.error}`);
      return; // later turns depend on this one
    }
  }
}

console.log(`Seeding ${picked.length} scenarios (${turnCount} traces) as ${AGENT_ID} on ${modelId()}, run ${runId}`);
const queue = [...picked];
await Promise.all(Array.from({ length: CONCURRENCY }, async () => { for (let s = queue.shift(); s; s = queue.shift()) await runScenario(s); }));

mkdirSync(".seed-traces", { recursive: true });
const out = `.seed-traces/${runId}.jsonl`;
writeFileSync(out, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");

const failed = rows.filter((r) => r.error).length;
const guarded = rows.filter((r) => r.guard).length;
console.log(`\n${rows.length - failed}/${turnCount} turns ran, ${failed} failed, ${guarded} stopped by a guard. Tokens: ${tokensIn} in, ${tokensOut} out.`);
console.log(`Replies saved to ${out}. In PRISM, filter sessions by "seed-${runId}".`);
if (failed) process.exit(1);
