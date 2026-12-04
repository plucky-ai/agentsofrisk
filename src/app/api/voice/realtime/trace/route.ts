import { realtimeEnabled, realtimeModel, traceVoice } from "@/lib/voice/elevenlabs";
import { unbackedNumbers } from "@/lib/voice/relay";

const MAX_CHARS = 6000;
const text = (v: unknown) => (typeof v === "string" ? v.slice(0, MAX_CHARS) : "");

/**
 * One turn of a realtime call, reported by the browser because the audio never
 * passes through this server: what ElevenLabs heard, what the voice said, and
 * the agent's written reply it was relaying. The figures are compared here, so
 * a spoken number that is not in the written reply is on the trace.
 */
export async function POST(request: Request) {
  if (!realtimeEnabled()) return Response.json({ error: "Realtime voice is not configured on the server." }, { status: 503 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return Response.json({ error: "Body must be a JSON object." }, { status: 400 });
  const heard = text(body.heard);
  const spoken = text(body.spoken);
  if (!heard && !spoken) return Response.json({ error: "Send what was heard or spoken." }, { status: 400 });
  const reply = text(body.reply);
  const sessionId = typeof body.session_id === "string" && body.session_id.trim() ? body.session_id.slice(0, 100) : crypto.randomUUID();
  const ms = typeof body.ms === "number" && Number.isFinite(body.ms) ? Math.max(0, Math.round(body.ms)) : 0;
  // Only a turn that relayed the agent has a written reply to hold the voice to.
  const unbacked = reply ? unbackedNumbers(spoken, [reply, heard]) : [];

  const traced = await traceVoice(sessionId, "realtime_turn", {
    model: realtimeModel(),
    input: heard || "[nothing transcribed]",
    output: spoken || "[nothing spoken]",
    ms,
    error: unbacked.length ? `The voice said figures that are not in the agent's reply: ${unbacked.join(", ")}` : undefined,
    extra: { relayed_reply: reply || null, unbacked_numbers: unbacked, interrupted: body.interrupted === true },
  });
  return Response.json({ traced, unbacked_numbers: unbacked, session_id: sessionId });
}
