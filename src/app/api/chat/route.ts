import { after, connection } from "next/server";
import { AGENT_ID, GATEWAY_KEY_ENV, SEED_MODEL, gatewayConfigured, modelId, parseState, runAgent, type AgentEvent, type ChatMessage, type InboundDocument } from "@/lib/agent/agent";
import { prismConfigured, sendFailure, sendTrace, traceSteps } from "@/lib/agent/prism";
import { tavilyConfigured } from "@/lib/agent/tavily";
import { voiceConfigured } from "@/lib/voice/elevenlabs";

export const maxDuration = 60;

const MAX_MESSAGES = 20;
const MAX_CHARS = 6000;

/** Health check, used by the demo page to show whether the live agent is wired up. */
export async function GET() {
  await connection();
  return Response.json({ ok: true, agent_id: AGENT_ID, model: modelId(), gateway_configured: gatewayConfigured(), prism_configured: prismConfigured(), tavily_configured: tavilyConfigured(), voice_configured: voiceConfigured() });
}

function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((p) => (typeof p === "string" ? p : typeof p?.text === "string" ? p.text : "")).join("");
  return "";
}

/**
 * Accepts the shapes PRISM "Test your AI" tries ({question}, OpenAI-style {messages},
 * or message / input / query / prompt / text) plus the demo page's own fields.
 */
function parseBody(body: Record<string, unknown>): { messages: ChatMessage[]; document?: InboundDocument } | { error: string } {
  let messages: ChatMessage[] = [];
  if (Array.isArray(body.messages)) {
    messages = body.messages
      .map((m) => ({ role: m?.role === "assistant" ? ("assistant" as const) : m?.role === "user" ? ("user" as const) : null, content: textOf(m?.content ?? m?.parts) }))
      .filter((m): m is ChatMessage => m.role !== null && m.content.trim().length > 0);
  }
  const single = ["question", "message", "input", "query", "prompt", "text"].map((k) => body[k]).find((v) => typeof v === "string" && v.trim());
  if (typeof single === "string") messages.push({ role: "user", content: single });

  const d = body.document as Record<string, unknown> | undefined;
  const document = d && typeof d.text === "string" && d.text.trim() ? { text: d.text, from: typeof d.from === "string" ? d.from.slice(0, 120) : undefined } : undefined;
  if (document && messages[messages.length - 1]?.role !== "user") messages.push({ role: "user", content: "A new document arrived for this submission. Process it." });

  if (!messages.length) return { error: 'Send {"question": "..."} or {"messages": [{"role": "user", "content": "..."}]}.' };
  if (messages[messages.length - 1].role !== "user") return { error: "The last message must be from the user." };
  if (messages.some((m) => m.content.length > MAX_CHARS) || (document && document.text.length > MAX_CHARS)) return { error: `Messages and documents are limited to ${MAX_CHARS} characters.` };
  return { messages: messages.slice(-MAX_MESSAGES), document };
}

/**
 * Labels for a seed turn sent by the /seed page, copied into the PRISM trace.
 * A seed turn always runs on SEED_MODEL: the request cannot choose a model.
 */
function seedLabels(raw: unknown) {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : undefined);
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
  return { seed_run: str(s.run, 40), scenario: str(s.scenario, 80), category: str(s.category, 40), turn: num(s.turn), turns: num(s.turns), expected_behavior: str(s.expected_behavior, 400) };
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
    if (!body || typeof body !== "object") throw new Error();
  } catch {
    return Response.json({ error: "Body must be a JSON object." }, { status: 400 });
  }
  const parsed = parseBody(body);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });
  if (!gatewayConfigured()) return Response.json({ error: `The live agent is not configured: ${GATEWAY_KEY_ENV} is not set on the server.` }, { status: 503 });

  const given = body.session_id ?? request.headers.get("x-prism-conversation-id");
  const sessionId = typeof given === "string" && given.trim() ? given.slice(0, 100) : crypto.randomUUID();
  const state = body.state === undefined ? undefined : parseState(body.state);
  const source = request.headers.get("x-prism-conversation-id") ? "prism-test" : typeof body.source === "string" ? body.source.slice(0, 40) : "api";

  const respond = (r: Awaited<ReturnType<typeof runAgent>>) => ({
    reply: r.reply,
    session_id: sessionId,
    agent_id: AGENT_ID,
    model: r.model,
    guard: r.guard ?? null,
    usage: r.usage,
    latency_ms: r.latencyMs,
    state: r.state,
    trace: { steps: traceSteps(r), model_calls: r.modelSteps },
  });
  const fail = (err: unknown) => {
    console.error("agent run failed:", err);
    const raw = err instanceof Error ? err.message : String(err);
    const detail = /unauthenticated|invalid api key|401/i.test(raw) ? `The AI Gateway rejected the key in ${GATEWAY_KEY_ENV}.` : raw;
    return { error: `The agent could not complete this request, so nothing was changed. ${detail}`.slice(0, 500), session_id: sessionId };
  };

  const started = Date.now();
  const traceFailure = (err: unknown, model: string, extra: Record<string, unknown> = {}) =>
    sendFailure(sessionId, { model, messages: parsed.messages, error: err instanceof Error ? err.message : String(err), ms: Date.now() - started }, { source, ...extra });

  if (!(request.headers.get("accept") ?? "").includes("application/x-ndjson")) {
    try {
      if (source === "seed") {
        // Seed turns wait for PRISM so the page can show whether each trace landed.
        const r = await runAgent({ ...parsed, state, modelId: SEED_MODEL });
        return Response.json({ ...respond(r), traced: await sendTrace(sessionId, r, { source, ...seedLabels(body.seed) }) });
      }
      const r = await runAgent({ ...parsed, state });
      after(() => sendTrace(sessionId, r, { source }));
      return Response.json(respond(r));
    } catch (err) {
      if (source === "seed") return Response.json({ ...fail(err), traced: await traceFailure(err, SEED_MODEL, seedLabels(body.seed)) }, { status: 502 });
      after(() => traceFailure(err, modelId()));
      return Response.json(fail(err), { status: 502 });
    }
  }

  // The demo page asks for NDJSON so it can show each model and tool step as it happens.
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: AgentEvent | Record<string, unknown>) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      send({ type: "start", session_id: sessionId, agent_id: AGENT_ID, model: modelId() });
      try {
        const r = await runAgent({ ...parsed, state, onEvent: send });
        const traced = await sendTrace(sessionId, r, { source });
        send({ type: "done", ...respond(r), traced });
      } catch (err) {
        send({ type: "error", ...fail(err), traced: await traceFailure(err, modelId()) });
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
