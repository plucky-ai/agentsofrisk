import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { MAX_SPOKEN_CHARS, speak, spokenText, transcribe, voiceConfigured } from "./elevenlabs.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.ELEVENLABS_KEY;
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
