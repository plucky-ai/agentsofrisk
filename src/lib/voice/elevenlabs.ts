// ElevenLabs over plain HTTP: speech to text for what the owner says on a live
// call, and text to speech for the agent's reply. The agent in between is the
// same one the text thread uses (POST /api/chat). A realtime call swaps both
// steps for one ElevenLabs Realtime session the browser holds open; this file
// only mints its short-lived secret. Off until ELEVENLABS_KEY is set.

import { postTrace, type TraceOutcome } from "../agent/prism.ts";
import { REALTIME_MAX_SECONDS, realtimeSession } from "./relay.ts";

const HOST = "https://api.elevenlabs.io";
export const VOICE_KEY_ENV = "ELEVENLABS_KEY";
/** Speech steps are traced under their own stable id, so they do not count as agent replies. */
export const VOICE_AGENT_ID = "aor-voice-io-v1";
export const VOICE_AGENT_NAME = "Agents of Risk: voice in and out (ElevenLabs)";
/** Eric, the same premade voice as the recorded call. */
export const AGENT_VOICE = { id: "cjVigY5qzO86Huf0OWal", name: "Eric" };

export const MAX_AUDIO_BYTES = 4_000_000;
export const MAX_SPOKEN_CHARS = 2500;

export const voiceConfigured = () => !!process.env[VOICE_KEY_ENV];
export const sttModel = () => process.env.ELEVENLABS_STT_MODEL || "scribe_v2";
export const ttsModel = () => process.env.ELEVENLABS_TTS_MODEL || "eleven_flash_v2_5";

/** Where the browser connects for a realtime call. The protocol is the OpenAI Realtime one. */
export const REALTIME_URL = "wss://api.elevenlabs.io/v1/convai/realtime";
export const realtimeModel = () => process.env.ELEVENLABS_REALTIME_MODEL || "eleven_realtime_v1_mini";
/** The realtime voice, by library name. Eric, like the other two paths, unless overridden. */
export const realtimeVoice = () => process.env.ELEVENLABS_REALTIME_VOICE || AGENT_VOICE.name.toLowerCase();
/** ELEVENLABS_REALTIME=off keeps every call on the turn-by-turn path. */
export const realtimeEnabled = () => voiceConfigured() && !/^(off|false|0)$/i.test(process.env.ELEVENLABS_REALTIME ?? "");

/** A failure the caller can show: which step failed and what ElevenLabs said, never the key. */
async function failure(step: string, res: Response): Promise<Error> {
  const body = await res.text().catch(() => "");
  let detail = body.slice(0, 200);
  try {
    const d = JSON.parse(body)?.detail;
    detail = (typeof d === "string" ? d : (d?.message ?? detail)).slice(0, 200);
  } catch {}
  if (res.status === 401) detail = `ElevenLabs rejected the key in ${VOICE_KEY_ENV}.`;
  return new Error(`${step} failed (${res.status}). ${detail}`.trim());
}

/** What the owner said, transcribed by ElevenLabs. An empty string means no words were heard. */
export async function transcribe(audio: Blob): Promise<{ text: string; model: string; ms: number }> {
  const started = Date.now();
  const model = sttModel();
  const form = new FormData();
  form.set("model_id", model);
  form.set("language_code", "en");
  form.set("tag_audio_events", "false");
  form.set("file", audio, `owner.${audio.type.includes("mp4") ? "mp4" : audio.type.includes("ogg") ? "ogg" : "webm"}`);
  const res = await fetch(`${HOST}/v1/speech-to-text`, { method: "POST", headers: { "xi-api-key": process.env[VOICE_KEY_ENV]! }, body: form, signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw await failure("Speech to text", res);
  const data = (await res.json()) as { text?: unknown };
  return { text: typeof data.text === "string" ? data.text.trim() : "", model, ms: Date.now() - started };
}

/**
 * The text as it should be said: the words of the reply, unchanged, with marks
 * a voice cannot read (section signs, list bullets, emphasis) spelled or dropped.
 */
export function spokenText(reply: string): string {
  return reply
    .replace(/§\s*/g, "section ")
    .replace(/[*_`#]+/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\n{2,}/g, "\n")
    .trim()
    .slice(0, MAX_SPOKEN_CHARS);
}

/** The reply read aloud by ElevenLabs, as an MP3 stream. `ms` is the time to the first byte. */
export async function speak(text: string): Promise<{ audio: ReadableStream<Uint8Array>; model: string; ms: number }> {
  const started = Date.now();
  const model = ttsModel();
  const res = await fetch(`${HOST}/v1/text-to-speech/${AGENT_VOICE.id}/stream?output_format=mp3_44100_64`, {
    method: "POST",
    headers: { "xi-api-key": process.env[VOICE_KEY_ENV]!, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: model }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok || !res.body) throw await failure("Text to speech", res);
  return { audio: res.body, model, ms: Date.now() - started };
}

/**
 * A short-lived secret for one realtime call, with the session (instructions,
 * tool, voice) fixed on it. The browser connects with this, never with the key.
 * If ElevenLabs does not accept the voice, the call uses the model's default voice.
 */
export async function mintRealtime(): Promise<{ secret: string; expiresAt: number | null; model: string; voice: string | null; ms: number }> {
  const started = Date.now();
  const model = realtimeModel();
  const mint = (voice: string | null) =>
    fetch(`${HOST}/v1/convai/realtime/client_secrets`, {
      method: "POST",
      headers: { "xi-api-key": process.env[VOICE_KEY_ENV]!, "Content-Type": "application/json" },
      body: JSON.stringify({ session: realtimeSession(model, voice), expires_after: { anchor: "created_at", seconds: REALTIME_MAX_SECONDS } }),
      signal: AbortSignal.timeout(15_000),
    });
  let voice: string | null = realtimeVoice();
  let res = await mint(voice);
  if (res.status === 400 || res.status === 422) {
    // Most likely the voice name. Try once with the model's default voice.
    voice = null;
    res = await mint(voice);
  }
  if (!res.ok) throw await failure("Starting a realtime call", res);
  const data = (await res.json()) as { value?: unknown; expires_at?: unknown };
  if (typeof data.value !== "string" || !data.value) throw new Error("Starting a realtime call failed. ElevenLabs returned no client secret.");
  return { secret: data.value, expiresAt: typeof data.expires_at === "number" ? data.expires_at : null, model, voice, ms: Date.now() - started };
}

/** One speech step sent to PRISM in the conversation's session. Never throws. */
export function traceVoice(
  sessionId: string,
  step: "speech_to_text" | "text_to_speech" | "realtime_start" | "realtime_turn",
  t: { model: string; input: string; output: string; ms: number; error?: string; extra?: Record<string, unknown> },
): Promise<TraceOutcome> {
  return postTrace({
    model: `elevenlabs/${t.model}`,
    input_messages: [{ role: "user", content: t.input }],
    output_message: t.output,
    latency_ms: t.ms,
    token_count_input: 0,
    token_count_output: 0,
    session_id: sessionId,
    agent_id: VOICE_AGENT_ID,
    agent_name: VOICE_AGENT_NAME,
    metadata: { source: "demo-voice", step, voice: step === "text_to_speech" ? AGENT_VOICE.name : undefined, error: t.error ?? null, ...t.extra },
  });
}
