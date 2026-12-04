import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { MAX_SPOKEN_CHARS, mintRealtime, realtimeEnabled, speak, spokenText, transcribe, voiceConfigured } from "./elevenlabs.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.ELEVENLABS_KEY;
  delete process.env.ELEVENLABS_REALTIME;
});

test("spoken text keeps the reply's words and numbers", () => {
  const reply = "Thanks Dana! I still need two things:\n\n1. Loss runs: dated within the last 90 days.\n2. **Hood report**: UL 300, serviced within 6 months.\n\n- Sales: $6,400,000, 22% liquor (appetite guide §3.2).";
  const said = spokenText(reply);
  assert.equal(said, "Thanks Dana! I still need two things:\n1. Loss runs: dated within the last 90 days.\n2. Hood report: UL 300, serviced within 6 months.\nSales: $6,400,000, 22% liquor (appetite guide section 3.2).");
});

test("spoken text is capped", () => {
  assert.equal(spokenText("a".repeat(MAX_SPOKEN_CHARS + 500)).length, MAX_SPOKEN_CHARS);
});

test("voice is off without a key", () => {
  assert.equal(voiceConfigured(), false);
  process.env.ELEVENLABS_KEY = "test-key";
  assert.equal(voiceConfigured(), true);
});

test("transcribe sends the audio and key, and returns the trimmed text", async () => {
  process.env.ELEVENLABS_KEY = "test-key";
  let seen: { url: string; key: string | null; model: unknown; file: unknown } | undefined;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const form = init.body as FormData;
    seen = { url, key: new Headers(init.headers).get("xi-api-key"), model: form.get("model_id"), file: form.get("file") };
    return Response.json({ text: "  We have 3 restaurants in Austin.  " });
  }) as typeof fetch;
  const r = await transcribe(new Blob(["audio"], { type: "audio/webm" }));
  assert.equal(r.text, "We have 3 restaurants in Austin.");
  assert.equal(seen?.url, "https://api.elevenlabs.io/v1/speech-to-text");
  assert.equal(seen?.key, "test-key");
  assert.equal(seen?.model, "scribe_v2");
  assert.ok(seen?.file instanceof Blob);
});

test("a rejected key is reported without leaking it", async () => {
  process.env.ELEVENLABS_KEY = "secret-key";
  globalThis.fetch = (async () => Response.json({ detail: { status: "invalid_api_key", message: "Invalid API key secret-key" } }, { status: 401 })) as typeof fetch;
  await assert.rejects(speak("Hello"), (err: Error) => /Text to speech failed \(401\)/.test(err.message) && /ELEVENLABS_KEY/.test(err.message) && !err.message.includes("secret-key"));
});

test("realtime needs a key and can be switched off", () => {
  assert.equal(realtimeEnabled(), false);
  process.env.ELEVENLABS_KEY = "test-key";
  assert.equal(realtimeEnabled(), true);
  process.env.ELEVENLABS_REALTIME = "off";
  assert.equal(realtimeEnabled(), false);
});

test("a realtime secret is minted with the relay session, and the key stays in the header", async () => {
  process.env.ELEVENLABS_KEY = "test-key";
  let seen: { url: string; key: string | null; body: { session: { model: string; tools: { name: string }[]; audio: { output: { voice?: string } } }; expires_after: { seconds: number } } } | undefined;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    seen = { url, key: new Headers(init.headers).get("xi-api-key"), body: JSON.parse(String(init.body)) };
    return Response.json({ value: "ek_abc", expires_at: 1796346000 });
  }) as typeof fetch;
  const r = await mintRealtime();
  assert.equal(r.secret, "ek_abc");
  assert.equal(r.voice, "eric");
  assert.equal(seen?.url, "https://api.elevenlabs.io/v1/convai/realtime/client_secrets");
  assert.equal(seen?.key, "test-key");
  assert.equal(seen?.body.session.model, "eleven_realtime_v1_mini");
  assert.deepEqual(seen?.body.session.tools.map((t) => t.name), ["ask_agency"]);
  assert.equal(seen?.body.expires_after.seconds, 600);
  assert.ok(!JSON.stringify(seen?.body).includes("test-key"));
});

test("a rejected voice falls back to the default voice; any other refusal is reported", async () => {
  process.env.ELEVENLABS_KEY = "test-key";
  const voices: (string | undefined)[] = [];
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    const voice = JSON.parse(String(init.body)).session.audio.output.voice;
    voices.push(voice);
    return voice ? Response.json({ detail: "Unknown voice" }, { status: 422 }) : Response.json({ value: "ek_abc" });
  }) as typeof fetch;
  assert.equal((await mintRealtime()).voice, null);
  assert.deepEqual(voices, ["eric", undefined]);

  globalThis.fetch = (async () => Response.json({ detail: "Realtime models are not available for this workspace." }, { status: 403 })) as typeof fetch;
  await assert.rejects(mintRealtime(), /Starting a realtime call failed \(403\)\. Realtime models are not available/);
});
