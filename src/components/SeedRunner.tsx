"use client";

import { useEffect, useRef, useState } from "react";

import { SCENARIOS, documentFor, type SeedScenario } from "@/lib/seed/scenarios";

type Health = { gateway_configured: boolean; prism_configured: boolean; agent_id: string };
type TurnResult = { ok: boolean; traced?: "sent" | "off" | "failed"; guard?: string | null; reply?: string; tools?: string[]; error?: string };
type Progress = Record<string, TurnResult[]>;

const CATEGORIES = ["all", ...new Set(SCENARIOS.map((s) => s.category))];
const CONCURRENCY = 3;
const label = (c: string) => c.replace(/_/g, " ");

/** Runs the synthetic conversations through POST /api/chat, one turn at a time, so each becomes a PRISM trace. */
export function SeedRunner() {
  const [health, setHealth] = useState<Health | null>(null);
  const [category, setCategory] = useState("all");
  const [progress, setProgress] = useState<Progress>({});
  const [running, setRunning] = useState(false);
  const [runId, setRunId] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const stop = useRef(false);

  useEffect(() => {
    fetch("/api/chat")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  const picked = SCENARIOS.filter((s) => category === "all" || s.category === category);
  const turnCount = picked.reduce((n, s) => n + s.turns.length, 0);
  const results = Object.values(progress).flat();
  const sent = results.filter((r) => r.traced === "sent").length;
  const failed = results.filter((r) => !r.ok).length;
  const untraced = results.filter((r) => r.ok && r.traced !== "sent").length;
  const guarded = results.filter((r) => r.guard).length;

  async function runScenario(s: SeedScenario, run: string) {
    const messages: { role: "user" | "assistant"; content: string }[] = [];
    let state: unknown;
    for (const [i, turn] of s.turns.entries()) {
      if (stop.current) return;
      messages.push({ role: "user", content: turn.text });
      let result: TurnResult;
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages,
            document: documentFor(turn),
            state,
            session_id: `seed-${run}-${s.id}`,
            source: "seed",
            seed: { run, scenario: s.id, category: s.category, turn: i + 1, turns: s.turns.length, expected_behavior: s.expect },
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
        state = data.state;
        messages.push({ role: "assistant", content: data.reply });
        result = { ok: true, traced: data.traced, guard: data.guard, reply: data.reply, tools: (data.trace?.steps ?? []).map((t: { tool: string }) => t.tool) };
      } catch (err) {
        result = { ok: false, error: err instanceof Error ? err.message : String(err) };
      }
      setProgress((p) => ({ ...p, [s.id]: [...(p[s.id] ?? []), result] }));
      if (!result.ok) return; // later turns depend on this one
    }
  }

  async function start() {
    if (!window.confirm(`Run ${picked.length} conversations (${turnCount} model turns) on the live agent and send ${turnCount} traces to PRISM?`)) return;
    const run = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
    stop.current = false;
    setProgress({});
    setRunId(run);
    setRunning(true);
    const queue = [...picked];
    await Promise.all(
      Array.from({ length: CONCURRENCY }, async () => {
        for (let s = queue.shift(); s && !stop.current; s = queue.shift()) await runScenario(s, run);
      }),
    );
    setRunning(false);
  }

  const ready = !!health?.gateway_configured;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <select value={category} onChange={(e) => setCategory(e.target.value)} disabled={running} aria-label="Which conversations to run" className="rounded-full border border-[var(--rule-2)] bg-white px-4 py-2 text-[14px] capitalize">
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {label(c)}
            </option>
          ))}
        </select>
        {running ? (
          <button className="pb-button" onClick={() => (stop.current = true)}>
            Stop after the current turns
          </button>
        ) : (
          <button className="pb-button disabled:opacity-40" onClick={start} disabled={!ready}>
            Run {picked.length} conversations ({turnCount} traces)
          </button>
        )}
      </div>

      <p className="pb-small mt-4 max-w-[52em]">
        {health === null
          ? "Checking the agent…"
          : !health.gateway_configured
            ? "The model is not connected on this deployment, so nothing can run."
            : health.prism_configured
              ? `PRISM tracing is on. Traces go to ${health.agent_id}, on Haiku.`
              : "PRISM tracing is off on this deployment (PRISM_API_KEY and PRISM_PROJECT_ID must both be set). Conversations will run but no traces will be sent."}
      </p>

      {runId && (
        <p className="mt-6 border-l-2 border-[var(--mark)] pl-4 text-[15px] text-[var(--ink)]" role="status">
          {running ? "Running. " : "Finished. "}
          {results.length} of {turnCount} turns done: {sent} traced, {untraced} ran without a trace, {failed} failed, {guarded} stopped by a guard. In PRISM, search sessions for{" "}
          <code className="font-mono text-[13px]">seed-{runId}</code>.
        </p>
      )}

      <div className="mt-10 overflow-x-auto">
        <table className="pb-rows min-w-[720px]">
          <thead>
            <tr>
              <th className="w-[26%]">Conversation</th>
              <th>What a correct run does</th>
              <th className="w-[18%]">Turns</th>
            </tr>
          </thead>
          <tbody>
            {picked.map((s) => {
              const done = progress[s.id] ?? [];
              return (
                <tr key={s.id}>
                  <td>
                    <button className="text-left font-medium underline-offset-2 hover:underline" onClick={() => setOpen(open === s.id ? null : s.id)} aria-expanded={open === s.id}>
                      {s.id}
                    </button>
                    <div className="mt-1 text-[13px] font-normal text-[var(--ink-3)] capitalize">{label(s.category)}</div>
                  </td>
                  <td>
                    {s.expect}
                    {open === s.id &&
                      s.turns.map((t, i) => (
                        <div key={i} className="mt-3 border-t border-[var(--rule-2)] pt-3 text-[13px]">
                          <p className="text-[var(--ink-3)]">
                            Owner{t.doc ? " (with a document)" : ""}: {t.text}
                          </p>
                          {done[i] && <p className="mt-1.5 text-[var(--ink)]">{done[i].ok ? `Agent: ${done[i].reply}` : `Failed: ${done[i].error}`}</p>}
                          {done[i]?.ok && (
                            <p className="mt-1 font-mono text-[12px] text-[var(--ink-3)]">
                              {done[i].tools?.join(", ") || "no tool calls"}
                              {done[i].guard ? ` · guard: ${done[i].guard}` : ""}
                            </p>
                          )}
                        </div>
                      ))}
                  </td>
                  <td>
                    <span className="inline-flex items-center gap-1.5" aria-label={`${done.length} of ${s.turns.length} turns done`}>
                      {s.turns.map((_, i) => {
                        const r = done[i];
                        const dot = !r ? "bg-[#c4c4c2]" : !r.ok ? "bg-[var(--mark)]" : r.traced === "sent" ? "bg-[#1f8a4c]" : "bg-[#c9a227]";
                        return <span key={i} title={!r ? "Not run" : !r.ok ? r.error : r.traced === "sent" ? "Traced" : "Ran, not traced"} className={`size-2 rounded-full ${dot}`} />;
                      })}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
