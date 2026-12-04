// PRISM tracing over plain HTTP (there is no npm package for TypeScript).
// One trace per agent turn, grouped by session_id, with every model call and
// tool call of that turn in metadata. No-op until PRISM_API_KEY and
// PRISM_PROJECT_ID are set.

import { AGENT_ID, AGENT_NAME, type AgentResult, type ChatMessage } from "./agent.ts";

const HOST = process.env.PRISM_HOST || "https://api.prism.blockconvey.com";
const clip = (v: unknown, n = 1000) => {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > n ? s.slice(0, n) + "…" : s;
};

export const prismConfigured = () => !!(process.env.PRISM_API_KEY && process.env.PRISM_PROJECT_ID);

/** Tool steps in the shape PRISM reads from a chat reply (`trace.steps`). */
export function traceSteps(r: Pick<AgentResult, "steps">) {
  return r.steps.slice(0, 25).map((s) => ({ tool: s.tool, input: clip(s.input), output: clip(s.output), status: s.status }));
}

export type TraceOutcome = "sent" | "off" | "failed";

/** Send one trace. Never throws: tracing must not break the agent. Says whether PRISM accepted it. */
export async function postTrace(trace: Record<string, unknown>): Promise<TraceOutcome> {
  if (!prismConfigured()) return "off";
  try {
    const res = await fetch(`${HOST}/api/traces`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-PRISMtrace-Key": process.env.PRISM_API_KEY! },
      body: JSON.stringify({ project_id: process.env.PRISM_PROJECT_ID, ...trace }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) console.warn(`PRISM trace rejected: ${res.status}`);
    return res.ok ? "sent" : "failed";
  } catch (err) {
    console.warn("PRISM trace failed:", err instanceof Error ? err.message : err);
    return "failed";
  }
}

/** One agent turn, with every model call and tool call of that turn in metadata. */
export function sendTrace(sessionId: string, r: AgentResult, extra: Record<string, unknown> = {}): Promise<TraceOutcome> {
  return postTrace({
    model: r.model,
    input_messages: r.input,
    output_message: r.reply,
    latency_ms: r.latencyMs,
    token_count_input: r.usage.inputTokens,
    token_count_output: r.usage.outputTokens,
    session_id: sessionId,
    agent_id: AGENT_ID,
    agent_name: AGENT_NAME,
    metadata: { ...extra, guard: r.guard ?? null, model_calls: r.modelSteps, tool_calls: traceSteps(r) },
  });
}

/** A turn the agent could not complete. Traced too, so a failed demo turn is on record rather than missing. */
export function sendFailure(sessionId: string, f: { model: string; messages: ChatMessage[]; error: string; ms: number }, extra: Record<string, unknown> = {}): Promise<TraceOutcome> {
  return postTrace({
    model: f.model,
    input_messages: f.messages,
    output_message: "",
    latency_ms: f.ms,
    token_count_input: 0,
    token_count_output: 0,
    session_id: sessionId,
    agent_id: AGENT_ID,
    agent_name: AGENT_NAME,
    metadata: { ...extra, error: clip(f.error.replace(/\u001b\[[0-9;]*m/g, "").trim(), 500), model_calls: [], tool_calls: [] },
  });
}
