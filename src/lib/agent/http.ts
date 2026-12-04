// Response bodies shared by the chat and voice endpoints.

import { AGENT_ID, GATEWAY_KEY_ENV, type AgentResult } from "./agent.ts";
import { traceSteps } from "./prism.ts";

export function replyPayload(r: AgentResult, sessionId: string) {
  return {
    reply: r.reply,
    session_id: sessionId,
    agent_id: AGENT_ID,
    model: r.model,
    guard: r.guard ?? null,
    usage: r.usage,
    latency_ms: r.latencyMs,
    state: r.state,
    trace: { steps: traceSteps(r), model_calls: r.modelSteps },
  };
}

export function failPayload(err: unknown, sessionId: string) {
  console.error("agent run failed:", err);
  const raw = err instanceof Error ? err.message : String(err);
  const detail = /unauthenticated|invalid api key|401/i.test(raw) ? `The AI Gateway rejected the key in ${GATEWAY_KEY_ENV}.` : raw;
  return { error: `The agent could not complete this request, so nothing was changed. ${detail}`.slice(0, 500), session_id: sessionId };
}
