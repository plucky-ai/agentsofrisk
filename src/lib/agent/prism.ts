// PRISM tracing over plain HTTP (there is no npm package for TypeScript).
// One trace per agent turn, grouped by session_id, with every model call and
// tool call of that turn in metadata. No-op until PRISM_API_KEY and
// PRISM_PROJECT_ID are set.

import { AGENT_ID, AGENT_NAME, type AgentResult } from "./agent.ts";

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

/** Stable PRISM agent id for the ElevenLabs speech calls around a voice turn. */
export const VOICE_IO_AGENT_ID = "aor-voice-io-v1";

/** Never throws: tracing must not break the agent. */
async function post(body: Record<string, unknown>): Promise<void> {
  if (!prismConfigured()) return;
  try {
    const res = await fetch(`${HOST}/api/traces`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-PRISMtrace-Key": process.env.PRISM_API_KEY! },
      body: JSON.stringify({ project_id: process.env.PRISM_PROJECT_ID, ...body }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) console.warn(`PRISM trace rejected: ${res.status}`);
  } catch (err) {
    console.warn("PRISM trace failed:", err instanceof Error ? err.message : err);
  }
}

/** One trace per agent turn. */
export function sendTrace(sessionId: string, r: AgentResult, extra: Record<string, unknown> = {}): Promise<void> {
  return post({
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

/**
 * One trace per speech-to-text or text-to-speech call, in the same session as the
 * agent turn it belongs to. Kept under its own agent id so a transcription is not
 * scored as if it were the claims agent's answer.
 */
export function sendSpeechTrace(sessionId: string, call: { kind: "speech_to_text" | "text_to_speech"; model: string; input: string; output: string; ms: number; metadata?: Record<string, unknown> }): Promise<void> {
  return post({
    model: `elevenlabs/${call.model}`,
    input_messages: [{ role: "user", content: call.input }],
    output_message: call.output,
    latency_ms: call.ms,
    session_id: sessionId,
    agent_id: VOICE_IO_AGENT_ID,
    agent_name: "Agents of Risk: voice I/O (ElevenLabs)",
    metadata: { kind: call.kind, ...call.metadata },
  });
}
