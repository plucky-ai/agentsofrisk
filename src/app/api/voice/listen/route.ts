import { after } from "next/server";
import { MAX_AUDIO_BYTES, VOICE_KEY_ENV, sttModel, traceVoice, transcribe, voiceConfigured } from "@/lib/voice/elevenlabs";

export const maxDuration = 30;

/**
 * Speech to text for a live call: takes the owner's recorded audio (multipart
 * field `audio`) and returns what they said. The transcript then goes to
 * POST /api/chat like any other message.
 */
export async function POST(request: Request) {
  if (!voiceConfigured()) return Response.json({ error: `Voice is not configured: ${VOICE_KEY_ENV} is not set on the server.` }, { status: 503 });
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Send multipart form data with an audio field." }, { status: 400 });
  }
  const audio = form.get("audio");
  if (!(audio instanceof Blob) || audio.size === 0) return Response.json({ error: "The audio field is missing or empty." }, { status: 400 });
  if (audio.size > MAX_AUDIO_BYTES) return Response.json({ error: "That recording is too long. Keep a message under about a minute." }, { status: 413 });
  const given = form.get("session_id");
  const sessionId = typeof given === "string" && given.trim() ? given.slice(0, 100) : crypto.randomUUID();
  const heard = `[audio from the owner: ${Math.round(audio.size / 1000)} kB, ${audio.type || "unknown type"}]`;

  const started = Date.now();
  try {
    const r = await transcribe(audio);
    after(() => traceVoice(sessionId, "speech_to_text", { model: r.model, input: heard, output: r.text, ms: r.ms }));
    return Response.json({ text: r.text, session_id: sessionId, model: r.model, latency_ms: r.ms });
  } catch (err) {
    console.error("speech to text failed:", err);
    const error = err instanceof Error ? err.message : String(err);
    after(() => traceVoice(sessionId, "speech_to_text", { model: sttModel(), input: heard, output: "", ms: Date.now() - started, error }));
    return Response.json({ error: `Could not transcribe that, so nothing was sent to the agent. ${error}`.slice(0, 500), session_id: sessionId }, { status: 502 });
  }
}
