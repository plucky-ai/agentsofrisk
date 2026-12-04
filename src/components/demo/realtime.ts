// The browser side of a realtime call. One WebSocket to ElevenLabs Realtime
// (the OpenAI Realtime protocol) carries the microphone up and the voice down,
// so turn-taking and interruptions happen there, with no upload between turns.
// The voice only relays: its one tool hands the caller's words to the agency's
// agent, and the reply it reads back is that agent's.

import { REALTIME_RATE, RELAY_TOOL, resampler, unbackedNumbers } from "@/lib/voice/relay";

export type RealtimePhase = "listening" | "thinking" | "speaking";
export type RealtimeCall = {
  /** Stop the voice mid-sentence. */
  interrupt: () => void;
  /** End the call. The microphone stream is left to the caller of `startRealtime`. */
  stop: () => void;
};

/** Thrown when a realtime call cannot start, so the call can take turns the slower way instead. */
export class RealtimeUnavailable extends Error {}

export type RealtimeHooks = {
  sessionId: string;
  stream: MediaStream;
  ctx: AudioContext;
  /** Hand the caller's words to the agency's agent. */
  ask: (said: string) => Promise<{ reply: string } | { error: string }>;
  onPhase: (phase: RealtimePhase) => void;
  onNote: (note: string) => void;
  /** The session ended on its own (a time limit or a dropped connection). */
  onEnd: (reason: string) => void;
};

/** Collects the microphone in 50 ms pieces off the main thread. */
const MIC_TAP = `class MicTap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(Math.round(sampleRate / 20)); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) for (let i = 0; i < ch.length; i++) {
      this.buf[this.n++] = ch[i];
      if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice(0)); this.n = 0; }
    }
    return true;
  }
}
registerProcessor("mic-tap", MicTap);`;
const tapped = new WeakSet<AudioContext>();

function toBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromBase64(b64: string): Float32Array<ArrayBuffer> {
  const raw = atob(b64);
  const out = new Float32Array(raw.length >> 1);
  // 16-bit little-endian samples.
  for (let i = 0; i < out.length; i++) out[i] = (((raw.charCodeAt(2 * i + 1) << 8) | raw.charCodeAt(2 * i)) << 16) / 2147483648;
  return out;
}

export async function startRealtime(h: RealtimeHooks): Promise<RealtimeCall> {
  const res = await fetch("/api/voice/realtime", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session_id: h.sessionId }) }).catch(() => null);
  const start = (await res?.json().catch(() => null)) as { realtime?: boolean; secret?: string; url?: string; error?: string } | null;
  if (!res?.ok || !start?.realtime || !start.secret || !start.url) throw new RealtimeUnavailable(start?.error ?? "");

  const { ctx } = h;
  try {
    if (!tapped.has(ctx)) {
      const url = URL.createObjectURL(new Blob([MIC_TAP], { type: "application/javascript" }));
      await ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
      tapped.add(ctx);
    }
  } catch {
    throw new RealtimeUnavailable("This browser cannot stream the microphone.");
  }

  // The secret goes in the subprotocol list, the way browsers authenticate on this protocol.
  const ws = new WebSocket(start.url, ["realtime", `openai-insecure-api-key.${start.secret}`]);
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new RealtimeUnavailable("The realtime connection timed out.")), 8000);
    ws.onopen = () => (clearTimeout(timer), resolve());
    ws.onerror = ws.onclose = () => (clearTimeout(timer), reject(new RealtimeUnavailable("The realtime connection was refused.")));
  }).catch((err) => {
    ws.onopen = ws.onerror = ws.onclose = null;
    ws.close();
    throw err;
  });

  let closed = false;
  const send = (event: Record<string, unknown>) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(event));
  };

  // Microphone up.
  const source = ctx.createMediaStreamSource(h.stream);
  const tap = new AudioWorkletNode(ctx, "mic-tap", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
  const silent = ctx.createGain();
  silent.gain.value = 0;
  const convert = resampler(ctx.sampleRate, REALTIME_RATE);
  tap.port.onmessage = (e: MessageEvent<Float32Array>) => send({ type: "input_audio_buffer.append", audio: toBase64(convert(e.data)) });
  // The tap is silent, but it has to reach the output for the browser to keep running it.
  source.connect(tap).connect(silent).connect(ctx.destination);

  // Voice down: each piece is queued to start where the last one ends.
  const playing = new Set<AudioBufferSourceNode>();
  let nextAt = 0;
  /** True after an interruption, until the next response starts: late audio for the cut-off reply is dropped. */
  let dropping = false;
  /** Tool calls not yet answered. */
  let asking = 0;
  /** True from the end of the caller's speech (or a tool result) until the voice starts or the response ends. */
  let awaiting = false;
  let phase: RealtimePhase | null = null;
  const settle = () => {
    if (closed) return;
    const now: RealtimePhase = playing.size ? "speaking" : asking || awaiting ? "thinking" : "listening";
    if (now !== phase) h.onPhase((phase = now));
  };
  const play = (b64: string) => {
    const samples = fromBase64(b64);
    if (!samples.length) return;
    const buffer = ctx.createBuffer(1, samples.length, REALTIME_RATE);
    buffer.copyToChannel(samples, 0);
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(ctx.destination);
    const at = Math.max(ctx.currentTime + 0.04, nextAt);
    node.start(at);
    nextAt = at + buffer.duration;
    playing.add(node);
    node.onended = () => {
      playing.delete(node);
      settle();
    };
  };
  const hush = () => {
    for (const node of playing) {
      node.onended = null;
      try {
        node.stop();
      } catch {}
    }
    playing.clear();
    nextAt = 0;
  };

  // One turn, for the trace: what was heard, what the voice said, and the reply it was relaying.
  let heard: string[] = [];
  let spoken: string[] = [];
  let passed = "";
  let reply = "";
  let interrupted = false;
  let stoppedAt = 0;
  let answeredMs = 0;
  const report = () => {
    const turn = { heard: heard.join(" ").trim() || passed, spoken: spoken.join(" ").trim(), reply, interrupted, ms: answeredMs };
    heard = [];
    spoken = [];
    passed = reply = "";
    interrupted = false;
    answeredMs = 0;
    if (!turn.heard && !turn.spoken) return;
    const bad = turn.reply ? unbackedNumbers(turn.spoken, [turn.reply, turn.heard]) : [];
    if (bad.length) h.onNote(`The voice said a figure that is not in the agent's written reply (${bad.join(", ")}). The written reply below is the answer.`);
    fetch("/api/voice/realtime/trace", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session_id: h.sessionId, ...turn }) }).catch(() => {});
  };

  // The relay tool. Calls are answered one at a time, in the order they were made.
  const answered = new Set<string>();
  let line: Promise<void> = Promise.resolve();
  const relay = (callId: string, args: string) => {
    if (answered.has(callId)) return;
    answered.add(callId);
    let message = "";
    try {
      message = String(JSON.parse(args)?.message ?? "").trim();
    } catch {}
    asking++;
    settle();
    line = line.then(async () => {
      let output = "ERROR: no message was passed. Ask the caller to say it again.";
      if (message) {
        const r = await h.ask(message).catch((err) => ({ error: err instanceof Error ? err.message : String(err) }));
        if ("reply" in r) {
          passed = passed ? `${passed} ${message}` : message;
          reply = reply ? `${reply}\n${r.reply}` : r.reply;
          output = r.reply;
        } else output = `ERROR: ${r.error}`;
      }
      asking--;
      if (closed) return;
      send({ type: "conversation.item.create", item: { type: "function_call_output", call_id: callId, output } });
      send({ type: "response.create" });
      awaiting = true;
      settle();
    });
  };

  ws.onmessage = (e) => {
    let m: Record<string, unknown>;
    try {
      m = JSON.parse(String(e.data));
    } catch {
      return;
    }
    const item = m.item as { type?: string; name?: string; call_id?: string; arguments?: string } | undefined;
    switch (m.type) {
      case "input_audio_buffer.speech_started":
        // The caller is talking: stop the voice at once.
        if (playing.size) {
          hush();
          dropping = interrupted = true;
        }
        awaiting = false;
        break;
      case "input_audio_buffer.speech_stopped":
        stoppedAt = Date.now();
        awaiting = true;
        break;
      case "conversation.item.input_audio_transcription.completed":
        if (typeof m.transcript === "string" && m.transcript.trim()) heard.push(m.transcript.trim());
        break;
      case "response.created":
        dropping = false;
        break;
      case "response.output_audio.delta":
      case "response.audio.delta":
        if (dropping || typeof m.delta !== "string") break;
        if (!answeredMs && stoppedAt) answeredMs = Date.now() - stoppedAt;
        awaiting = false;
        play(m.delta);
        break;
      case "response.output_audio_transcript.done":
      case "response.audio_transcript.done":
        if (typeof m.transcript === "string" && m.transcript.trim()) spoken.push(m.transcript.trim());
        break;
      case "response.output_item.done":
        if (item?.type === "function_call" && item.name === RELAY_TOOL && item.call_id) relay(item.call_id, item.arguments ?? "");
        break;
      case "response.done":
        awaiting = false;
        // A response that asked the agent is only half the turn; the turn ends when the reply has been read.
        if (!asking) report();
        break;
      case "error":
        console.warn("realtime:", m.error);
        break;
    }
    settle();
  };

  const release = () => {
    closed = true;
    tap.port.onmessage = null;
    source.disconnect();
    tap.disconnect();
    silent.disconnect();
    hush();
  };
  ws.onerror = null;
  ws.onclose = (e) => {
    if (closed) return;
    release();
    h.onEnd(e.code === 1000 ? "The call reached its time limit." : "The realtime connection closed, so the call has ended.");
  };

  settle();
  return {
    interrupt() {
      if (!playing.size) return;
      hush();
      dropping = interrupted = true;
      send({ type: "response.cancel" });
      settle();
    },
    stop() {
      if (closed) return;
      report();
      release();
      ws.close();
    },
  };
}
