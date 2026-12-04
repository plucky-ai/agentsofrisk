import { AGENT_ID, GATEWAY_KEY_ENV, gatewayConfigured, modelId, parseState, runAgent, type AgentEvent, type ChatMessage } from "@/lib/agent/agent";
import { failPayload, replyPayload } from "@/lib/agent/http";
import { sendSpeechTrace, sendTrace } from "@/lib/agent/prism";
import { speak, toSpeech, transcribe, VOICE_KEY_ENV, voiceConfigured } from "@/lib/agent/voice";

// Speech-to-text, the agent turn and text-to-speech all run inside one request.
export const maxDuration = 120;

const MAX_AUDIO_BYTES = 2_000_000;
const MIN_AUDIO_BYTES = 1_000;
const MAX_MESSAGES = 20;
const MAX_CHARS = 6000;

function json(raw: FormDataEntryValue | null): unknown {
  if (typeof raw !== "string") return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function parseHistory(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m): m is ChatMessage => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim().length > 0 && m.content.length <= MAX_CHARS)
    .map((m) => ({ role: m.role, content: m.content }))
    .slice(-(MAX_MESSAGES - 1));
}

/**
 * One voice turn. Multipart form: `audio` (the recording), and optionally
 * `messages` (earlier turns, JSON), `state` (claim state, JSON) and `session_id`.
 * Replies with NDJSON events: start, transcript, model, tool, done, then audio
 * or audio_error. An error event ends the turn.
 */
export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Body must be multipart form data with an audio file." }, { status: 400 });
  }
  const audio = form.get("audio");
  if (!(audio instanceof Blob)) return Response.json({ error: 'Send the recording as the "audio" form field.' }, { status: 400 });
  if (audio.size > MAX_AUDIO_BYTES) return Response.json({ error: "The recording is too long. Keep it under 30 seconds." }, { status: 413 });
  if (audio.size < MIN_AUDIO_BYTES) return Response.json({ error: "The recording was empty. Nothing was sent to the agent." }, { status: 400 });
  if (!voiceConfigured()) return Response.json({ error: `Voice is not configured: ${VOICE_KEY_ENV} is not set on the server.` }, { status: 503 });
  if (!gatewayConfigured()) return Response.json({ error: `The live agent is not configured: ${GATEWAY_KEY_ENV} is not set on the server.` }, { status: 503 });

  const given = form.get("session_id");
  const sessionId = typeof given === "string" && given.trim() ? given.slice(0, 100) : crypto.randomUUID();
  const history = parseHistory(json(form.get("messages")));
  const rawState = json(form.get("state"));
  const state = rawState === undefined ? undefined : parseState(rawState);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: AgentEvent | Record<string, unknown>) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      send({ type: "start", session_id: sessionId, agent_id: AGENT_ID, model: modelId() });
      try {
        // 1. What did the caller say?
        let heard;
        try {
          heard = await transcribe(audio);
        } catch (err) {
          console.error("speech-to-text failed:", err);
          send({ type: "error", error: `Could not transcribe the recording, so nothing was sent to the agent. ${err instanceof Error ? err.message : ""}`.trim(), session_id: sessionId });
          return;
        }
        const audioNote = `[audio, ${Math.round(audio.size / 1024)} KB, ${audio.type || "unknown type"}]`;
        await sendSpeechTrace(sessionId, { kind: "speech_to_text", model: heard.model, input: audioNote, output: heard.text, ms: heard.ms, metadata: { language_probability: heard.languageProbability ?? null } });
        if (!heard.text) {
          send({ type: "error", error: "No speech was detected in the recording. Nothing was sent to the agent.", session_id: sessionId });
          return;
        }
        if (heard.text.length > MAX_CHARS) heard.text = heard.text.slice(0, MAX_CHARS);
        send({ type: "transcript", text: heard.text, ms: heard.ms, model: heard.model });

        // 2. The same agent, guards and tools as a typed question.
        let r;
        try {
          r = await runAgent({ messages: [...history, { role: "user", content: heard.text }], state, channel: "voice", onEvent: send });
        } catch (err) {
          send({ type: "error", ...failPayload(err, sessionId) });
          return;
        }
        await sendTrace(sessionId, r, { source: "voice", channel: "voice", stt_model: heard.model, stt_ms: heard.ms });
        send({ type: "done", ...replyPayload(r, sessionId) });

        // 3. Speak the reply that passed the guards. If speech fails, the written reply stands.
        const spoken = toSpeech(r.reply);
        try {
          const s = await speak(spoken);
          await sendSpeechTrace(sessionId, { kind: "text_to_speech", model: s.model, input: spoken, output: `[audio, ${Math.round(s.audio.byteLength / 1024)} KB, ${s.mime}]`, ms: s.ms, metadata: { voice_id: s.voiceId } });
          send({ type: "audio", mime: s.mime, data: Buffer.from(s.audio).toString("base64"), ms: s.ms, model: s.model, spoken });
        } catch (err) {
          console.error("text-to-speech failed:", err);
          send({ type: "audio_error", error: `The reply could not be spoken. ${err instanceof Error ? err.message : ""}`.trim() });
        }
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
