// Voice for the claims agent, on ElevenLabs over plain HTTP: speech-to-text for
// what the caller said and text-to-speech for the agent's reply. Voice adds no
// reasoning of its own. The transcript goes to the same agent as a typed
// question, and what is spoken is the reply after it has passed the agent's guards.

export const VOICE_KEY_ENV = "ELEVENLABS_KEY";
export const STT_MODEL = "scribe_v2";
/** Multilingual v2 normalizes amounts and dates when speaking; Flash v2.5 does not by default. */
export const TTS_MODEL = "eleven_multilingual_v2";
const DEFAULT_VOICE_ID = "JBFqnCBsd6RMkjVDRZzb";
const HOST = "https://api.elevenlabs.io";

export const voiceConfigured = () => !!process.env[VOICE_KEY_ENV];
export const voiceId = () => process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID;

async function elevenLabsError(res: Response): Promise<Error> {
  if (res.status === 401) return new Error(`ElevenLabs rejected the key in ${VOICE_KEY_ENV}.`);
  const body = await res.json().catch(() => null);
  const detail = body?.detail?.message ?? (typeof body?.detail === "string" ? body.detail : "");
  return new Error(`ElevenLabs returned ${res.status}${detail ? `: ${String(detail).slice(0, 200)}` : ""}`);
}

export type Transcript = { text: string; model: string; ms: number; languageProbability?: number };

export async function transcribe(audio: Blob): Promise<Transcript> {
  const started = Date.now();
  const form = new FormData();
  form.set("model_id", STT_MODEL);
  form.set("language_code", "en");
  form.set("tag_audio_events", "false");
  form.set("file", audio, `speech.${audio.type.includes("mp4") ? "mp4" : audio.type.includes("mpeg") ? "mp3" : "webm"}`);
  const res = await fetch(`${HOST}/v1/speech-to-text`, { method: "POST", headers: { "xi-api-key": process.env[VOICE_KEY_ENV]! }, body: form, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw await elevenLabsError(res);
  const body = await res.json();
  return { text: String(body.text ?? "").trim(), model: STT_MODEL, ms: Date.now() - started, languageProbability: typeof body.language_probability === "number" ? body.language_probability : undefined };
}

export type Speech = { audio: ArrayBuffer; mime: string; model: string; voiceId: string; ms: number };

export async function speak(text: string): Promise<Speech> {
  const started = Date.now();
  const voice = voiceId();
  const res = await fetch(`${HOST}/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_64`, {
    method: "POST",
    headers: { "xi-api-key": process.env[VOICE_KEY_ENV]!, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: TTS_MODEL }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw await elevenLabsError(res);
  return { audio: await res.arrayBuffer(), mime: "audio/mpeg", model: TTS_MODEL, voiceId: voice, ms: Date.now() - started };
}

/**
 * The reply as it should be read aloud. Only changes how things are pronounced:
 * no word or figure is added, removed or reworded, and dollar amounts are left
 * exactly as the agent wrote them.
 */
export function toSpeech(reply: string): string {
  return reply
    .replace(/[*_`#]+/g, "")
    .replace(/§§\s*/g, "sections ")
    .replace(/§\s*/g, "section ")
    .replace(/\bTex\. Ins\. Code\b/g, "Texas Insurance Code")
    // A VIN is read one character at a time.
    .replace(/\b(?=[A-HJ-NPR-Z0-9]*[A-Z])(?=[A-HJ-NPR-Z0-9]*\d)[A-HJ-NPR-Z0-9]{17}\b/g, (vin) => vin.split("").join(" "))
    .replace(/[ \t]+/g, " ")
    .trim();
}
