import assert from "node:assert/strict";
import { test } from "node:test";
import { RELAY_TOOL, realtimeSession, resampler, unbackedNumbers } from "./relay.ts";

const REPLY = "Thanks Dana! Sales: $6,400,000, 22% liquor (appetite guide §3.2). Loss runs must be dated within the last 90 days. Your renewal is January 1, 2027.";

test("a voice that keeps the reply's figures is not flagged", () => {
  assert.deepEqual(unbackedNumbers("One moment. Thanks Dana. Sales are $6,400,000 with 22% liquor, section 3.2. Loss runs within 90 days, renewing January 1, 2027.", [REPLY]), []);
});

test("a figure the agent never wrote is flagged once", () => {
  assert.deepEqual(unbackedNumbers("Sales are $6,500,000 and your premium will be about $18,000. Again, $18,000.", [REPLY]), [6500000, 18000]);
});

test("the caller's own figures and small counts are allowed", () => {
  assert.deepEqual(unbackedNumbers("You said 3 restaurants and 12 years. I need 4 things.", [REPLY, "We have 3 restaurants, 12 years in business."]), []);
});

test("the session gives the voice one tool and no way to answer alone", () => {
  const s = realtimeSession("eleven_realtime_v1_mini", "eric");
  assert.deepEqual(s.tools.map((t) => t.name), [RELAY_TOOL]);
  assert.match(s.instructions, /Do not answer from your own knowledge/);
  assert.equal(s.audio.output.voice, "eric");
  assert.equal(s.audio.input.format.rate, 24000);
  assert.equal("voice" in realtimeSession("eleven_realtime_v1_mini", null).audio.output, false);
});

test("resampling keeps the length and level across chunks", () => {
  const down = resampler(48000, 24000);
  const chunk = new Float32Array(2400).fill(0.5);
  const a = down(chunk);
  const b = down(chunk);
  assert.equal(a.length + b.length, 2400);
  assert.ok([...a, ...b].every((v) => v === Math.round(0.5 * 32767)));
  // A rate that does not divide evenly still yields the right amount over time.
  const odd = resampler(44100, 24000);
  let n = 0;
  for (let i = 0; i < 20; i++) n += odd(new Float32Array(2205)).length;
  assert.equal(n, 24000);
  assert.deepEqual([...resampler(24000, 24000)(Float32Array.of(-1, 0, 1))], [-32768, 0, 32767]);
});
