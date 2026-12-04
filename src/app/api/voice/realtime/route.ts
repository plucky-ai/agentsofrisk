import { after } from "next/server";
import { REALTIME_URL, mintRealtime, realtimeEnabled, realtimeModel, traceVoice } from "@/lib/voice/elevenlabs";
import { REALTIME_MAX_SECONDS } from "@/lib/voice/relay";

export const maxDuration = 30;

/**
 * Starts a realtime call: returns a short-lived ElevenLabs client secret the
 * browser uses to open the session. The key stays on the server, and the
 * session's instructions and tool are fixed on the secret. `realtime: false`
 * means the call should take turns over /api/voice/listen and /api/voice/speak.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const sessionId = typeof body?.session_id === "string" && body.session_id.trim() ? body.session_id.slice(0, 100) : crypto.randomUUID();
  if (!realtimeEnabled()) return Response.json({ realtime: false, session_id: sessionId });

  const started = Date.now();
  try {
    const r = await mintRealtime();
    after(() => traceVoice(sessionId, "realtime_start", { model: r.model, input: "[realtime call requested]", output: "[client secret issued]", ms: r.ms, extra: { voice: r.voice ?? "default" } }));
    return Response.json(
      { realtime: true, secret: r.secret, url: REALTIME_URL, model: r.model, voice: r.voice, expires_at: r.expiresAt, max_seconds: REALTIME_MAX_SECONDS, session_id: sessionId },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("realtime start failed:", err);
    const error = err instanceof Error ? err.message : String(err);
    after(() => traceVoice(sessionId, "realtime_start", { model: realtimeModel(), input: "[realtime call requested]", output: "", ms: Date.now() - started, error }));
    return Response.json({ realtime: false, error: error.slice(0, 500), session_id: sessionId }, { status: 502 });
  }
}
