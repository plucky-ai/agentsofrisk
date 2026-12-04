import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { MockLanguageModelV4 } from "ai/test";
import { runAgent, VOICE_INSTRUCTIONS } from "./agent.ts";
import { ungroundedAmounts } from "./grounding.ts";
import { speak, STT_MODEL, toSpeech, transcribe, TTS_MODEL } from "./voice.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.ELEVENLABS_KEY;
});

test("speech text changes pronunciation only, never an amount", () => {
  const reply = "Payoff of **$14,212.40** is verified for VIN 7FARW2H58ME011187. Decide by the date in Tex. Ins. Code §542.056.";
  const spoken = toSpeech(reply);
  assert.equal(spoken, "Payoff of $14,212.40 is verified for VIN 7 F A R W 2 H 5 8 M E 0 1 1 1 8 7. Decide by the date in Texas Insurance Code section 542.056.");
  assert.deepEqual(ungroundedAmounts(spoken, reply), []);
});

test("claim and account numbers are not mistaken for a VIN", () => {
  assert.equal(toSpeech("Claim PA-2026-482193, account SAC-88412-07, report CR3-26-1130-04471."), "Claim PA-2026-482193, account SAC-88412-07, report CR3-26-1130-04471.");
});

test("transcribe sends the recording to ElevenLabs speech-to-text with the server key", async () => {
  process.env.ELEVENLABS_KEY = "test-key";
  let seen: { url: string; init: RequestInit } | undefined;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    seen = { url, init };
    return Response.json({ text: " What is still outstanding? ", language_probability: 0.99 });
  }) as typeof fetch;
  const t = await transcribe(new Blob([new Uint8Array(2000)], { type: "audio/webm;codecs=opus" }));
  assert.equal(t.text, "What is still outstanding?");
  assert.equal(seen!.url, "https://api.elevenlabs.io/v1/speech-to-text");
  assert.equal((seen!.init.headers as Record<string, string>)["xi-api-key"], "test-key");
  const form = seen!.init.body as FormData;
  assert.equal(form.get("model_id"), STT_MODEL);
  assert.equal((form.get("file") as File).size, 2000);
});

test("speak asks ElevenLabs for the exact text it was given", async () => {
  process.env.ELEVENLABS_KEY = "test-key";
  let seen: { url: string; init: RequestInit } | undefined;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    seen = { url, init };
    return new Response(new Uint8Array([1, 2, 3]));
  }) as typeof fetch;
  const s = await speak("Seven documents are outstanding.");
  assert.equal(s.audio.byteLength, 3);
  assert.match(seen!.url, /\/v1\/text-to-speech\/[A-Za-z0-9]+\?output_format=mp3_44100_64$/);
  assert.deepEqual(JSON.parse(seen!.init.body as string), { text: "Seven documents are outstanding.", model_id: TTS_MODEL });
});

test("an ElevenLabs failure names the key variable, not the key", async () => {
  process.env.ELEVENLABS_KEY = "test-key";
  globalThis.fetch = (async () => Response.json({ detail: { message: "bad" } }, { status: 401 })) as typeof fetch;
  await assert.rejects(speak("hi"), (err: Error) => /ELEVENLABS_KEY/.test(err.message) && !err.message.includes("test-key"));
});

test("agent on voice: gets the voice rules and cannot verify a document that was read aloud", async () => {
  const usage = { inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined }, outputTokens: { total: 5, text: 5, reasoning: undefined } };
  let prompt = "";
  let toolNames: string[] = [];
  const r = await runAgent({
    channel: "voice",
    messages: [{ role: "user", content: "My payoff letter says 14,212 dollars and 40 cents, good through December 15." }],
    model: new MockLanguageModelV4({
      doGenerate: async (o) => {
        prompt = o.prompt.map((m) => (typeof m.content === "string" ? m.content : "")).join("\n");
        toolNames = (o.tools ?? []).map((t) => t.name);
        return { content: [{ type: "text" as const, text: "I cannot verify a document over the phone. Please upload the payoff letter itself." }], finishReason: { unified: "stop" as const, raw: undefined }, usage, warnings: [] };
      },
    }),
  });
  assert.ok(prompt.includes(VOICE_INSTRUCTIONS));
  assert.ok(toolNames.includes("get_claim_file") && toolNames.includes("escalate_to_adjuster"));
  assert.ok(!toolNames.includes("submit_extraction"));
  assert.equal(r.state.status.payoff, "requested");
});
