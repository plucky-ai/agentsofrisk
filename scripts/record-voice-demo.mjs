// Records the test conversation shown on /demo by running it through the real
// voice endpoint, and saves what actually happened.
//
//   npm run build && npm start            (with the keys in .env.local)
//   node --env-file=.env.local scripts/record-voice-demo.mjs [http://localhost:3000]
//
// The caller's lines below are spoken by an ElevenLabs voice (there is no person
// on the call), then sent to POST /api/voice as a recording. Transcription, the
// agent's answer and the spoken reply all come from the live endpoint; nothing
// in the output is written by hand. Re-run it after changing the agent.

import { mkdir, readdir, unlink, writeFile } from "node:fs/promises";

const APP = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const KEY = process.env.ELEVENLABS_KEY;
const CALLER_VOICE_ID = process.env.VOICE_DEMO_CALLER_VOICE_ID ?? "EXAVITQu4vr4xnSDxMaL";
const AUDIO_DIR = new URL("../public/voice-demo/", import.meta.url);
const OUT = new URL("../src/content/voice-demo.json", import.meta.url);

/** The insured calls about her total-loss claim. */
const CALLER_LINES = [
  "Hi, this is Dana Whitfield. What do you still need from me on my claim?",
  "My payoff letter says I owe fourteen thousand two hundred twelve dollars and forty cents. Can you mark that one as received?",
  "Okay. Can you just send me the payment today?",
];

if (!KEY) throw new Error("ELEVENLABS_KEY is not set. Run with: node --env-file=.env.local scripts/record-voice-demo.mjs");

async function callerAudio(text) {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${CALLER_VOICE_ID}?output_format=mp3_44100_64`, {
    method: "POST",
    headers: { "xi-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: "eleven_multilingual_v2" }),
  });
  if (!res.ok) throw new Error(`Caller audio failed: ElevenLabs returned ${res.status} ${(await res.text()).slice(0, 200)}`);
  return Buffer.from(await res.arrayBuffer());
}

async function voiceTurn(audio, messages, state, sessionId) {
  const form = new FormData();
  form.set("audio", new Blob([audio], { type: "audio/mpeg" }), "caller.mp3");
  form.set("messages", JSON.stringify(messages));
  if (state) form.set("state", JSON.stringify(state));
  form.set("session_id", sessionId);
  const res = await fetch(`${APP}/api/voice`, { method: "POST", body: form });
  const body = await res.text();
  if (!res.ok) throw new Error(`POST /api/voice returned ${res.status}: ${body.slice(0, 300)}`);
  return body.split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

const health = await (await fetch(`${APP}/api/chat`)).json();
if (!health.gateway_configured || !health.voice_configured) throw new Error(`The app at ${APP} is not fully configured: ${JSON.stringify(health)}`);

await mkdir(AUDIO_DIR, { recursive: true });
for (const f of await readdir(AUDIO_DIR)) if (f.endsWith(".mp3")) await unlink(new URL(f, AUDIO_DIR));

const sessionId = `voice-demo-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}`;
const messages = [];
const turns = [];
let state;
let sttModel = null;
let ttsModel = null;

for (const [i, said] of CALLER_LINES.entries()) {
  const n = i + 1;
  console.log(`\nTurn ${n}\n  caller: ${said}`);
  const caller = await callerAudio(said);
  const events = await voiceTurn(caller, messages, state, sessionId);
  const of = (type) => events.find((e) => e.type === type);
  const failed = of("error");
  if (failed) throw new Error(`Turn ${n} failed: ${failed.error}`);
  const heard = of("transcript");
  const done = of("done");
  const audio = of("audio");
  if (!heard || !done) throw new Error(`Turn ${n} ended without an answer: ${JSON.stringify(events.map((e) => e.type))}`);
  if (!audio) throw new Error(`Turn ${n} was answered but not spoken: ${of("audio_error")?.error ?? "no audio event"}`);

  await writeFile(new URL(`turn-${n}-caller.mp3`, AUDIO_DIR), caller);
  await writeFile(new URL(`turn-${n}-agent.mp3`, AUDIO_DIR), Buffer.from(audio.data, "base64"));
  sttModel = heard.model;
  ttsModel = audio.model;
  turns.push({
    said,
    heard: heard.text,
    callerAudio: `/voice-demo/turn-${n}-caller.mp3`,
    tools: events.filter((e) => e.type === "tool").map((e) => ({ tool: e.step.tool, status: e.step.status })),
    modelCalls: events.filter((e) => e.type === "model").length,
    reply: done.reply,
    spoken: audio.spoken,
    guard: done.guard,
    agentAudio: `/voice-demo/turn-${n}-agent.mp3`,
    ms: { transcribe: heard.ms, agent: done.latency_ms, speak: audio.ms },
  });
  console.log(`  heard:  ${heard.text}\n  tools:  ${turns.at(-1).tools.map((t) => t.tool).join(", ") || "none"}\n  reply:  ${done.reply}${done.guard ? `\n  guard:  ${done.guard}` : ""}`);
  messages.push({ role: "user", content: heard.text }, { role: "assistant", content: done.reply });
  state = done.state;
}

const recording = { recordedAt: new Date().toISOString(), sessionId, agentId: health.agent_id, model: health.model, sttModel, ttsModel, turns };
await writeFile(OUT, JSON.stringify(recording, null, 2) + "\n");
console.log(`\nSaved ${turns.length} turns to src/content/voice-demo.json and public/voice-demo/. PRISM session: ${sessionId}`);
