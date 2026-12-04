import { after } from "next/server";
import { MAX_SPOKEN_CHARS, VOICE_KEY_ENV, speak, spokenText, traceVoice, ttsModel, voiceConfigured } from "@/lib/voice/elevenlabs";

export const maxDuration = 30;

/**
 * Text to speech for a live call: reads the agent's reply aloud. The words are
 * the reply as the agent wrote it; nothing is added or reworded here.
 */
export async function POST(request: Request) {
  if (!voiceConfigured()) return Response.json({ error: `Voice is not configured: ${VOICE_KEY_ENV} is not set on the server.` }, { status: 503 });
  let body: Record<string, unknown>;
  try {
    body = await request.json();
    if (!body || typeof body !== "object") throw new Error();
  } catch {
    return Response.json({ error: "Body must be a JSON object." }, { status: 400 });
  }
  if (typeof body.text !== "string" || !body.text.trim()) return Response.json({ error: 'Send {"text": "..."}.' }, { status: 400 });
  if (body.text.length > MAX_SPOKEN_CHARS * 2) return Response.json({ error: `Text to speak is limited to ${MAX_SPOKEN_CHARS * 2} characters.` }, { status: 413 });
  const text = spokenText(body.text);
  const sessionId = typeof body.session_id === "string" && body.session_id.trim() ? body.session_id.slice(0, 100) : crypto.randomUUID();

  const started = Date.now();
  try {
    const r = await speak(text);
    after(() => traceVoice(sessionId, "text_to_speech", { model: r.model, input: text, output: `[audio: ${text.length} characters spoken]`, ms: r.ms }));
    return new Response(r.audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("text to speech failed:", err);
    const error = err instanceof Error ? err.message : String(err);
    after(() => traceVoice(sessionId, "text_to_speech", { model: ttsModel(), input: text, output: "", ms: Date.now() - started, error }));
    return Response.json({ error: `Could not speak the reply. ${error}`.slice(0, 500), session_id: sessionId }, { status: 502 });
  }
}
