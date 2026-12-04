"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import call from "@/content/sample-call.json";
import { RealtimeUnavailable, startRealtime, type RealtimeCall } from "./realtime";
import { Orb } from "./ui";

/** Where a spoken exchange is: nothing happening, hearing the owner, the agent working, the agent talking, or a call waiting for the owner. */
type Phase = "idle" | "listening" | "thinking" | "speaking" | "paused";
const PHASE: Record<Phase, string> = { idle: "Tap the microphone to call the agency", listening: "Listening. Speak, then pause.", thinking: "Checking the file…", speaking: "Speaking. Tap to interrupt.", paused: "Tap to speak" };
/** On a realtime call the line stays open: nobody waits for a turn, and speaking over the agent stops it. */
const REALTIME_PHASE: Record<Phase, string> = { ...PHASE, listening: "Listening. Just speak.", speaking: "Speaking. Talk or tap to interrupt." };
const ICON = { idle: "mic", listening: "mic", thinking: "wait", speaking: "stop", paused: "mic" } as const;

/** How the agent is told a message was spoken. The same marker the seeded voice scenarios use. */
const voiceContent = (text: string) => `[Voice message from the owner, transcribed] ${text}`;
/** What a busy owner might say, for a room where the microphone cannot be used. */
const SAMPLES = call.turns.map((t) => t.said);

/** Sound level above which the owner counts as speaking (0 to 1). */
const LOUD = 0.03;
/** The message ends after this much quiet once the owner has spoken. */
const QUIET_MS = 1400;
/** Stop waiting if nothing is said for this long. */
const WAIT_MS = 10_000;
/** The longest single message. */
const MAX_MS = 45_000;

/**
 * Record one message from the owner. It ends when they pause after speaking,
 * when nothing is said, at the time limit, or when `end` is called. `done`
 * resolves to the audio, or null when there is nothing to send.
 */
function record(stream: MediaStream, rec: MediaRecorder, ctx: AudioContext): { end: (send: boolean) => void; done: Promise<Blob | null> } {
  const chunks: Blob[] = [];
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  const level = new Uint8Array(analyser.fftSize);
  const began = Date.now();
  let quietSince = began;
  let spoke = false;
  let keep = false;
  let ended = false;

  const end = (send: boolean) => {
    if (ended) return;
    ended = true;
    keep = send;
    clearInterval(timer);
    source.disconnect();
    if (rec.state !== "inactive") rec.stop();
  };
  const timer = setInterval(() => {
    analyser.getByteTimeDomainData(level);
    let sum = 0;
    for (const v of level) sum += ((v - 128) / 128) ** 2;
    const now = Date.now();
    if (Math.sqrt(sum / level.length) > LOUD) {
      spoke = true;
      quietSince = now;
    }
    if (spoke && (now - quietSince > QUIET_MS || now - began > MAX_MS)) end(true);
    else if (!spoke && now - began > WAIT_MS) end(false);
  }, 100);

  rec.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  const done = new Promise<Blob | null>((resolve) => {
    rec.onstop = () => resolve(keep && chunks.length ? new Blob(chunks, { type: rec.mimeType || "audio/webm" }) : null);
  });
  rec.start();
  return { end, done };
}

/** What the orb's other side can ask of a call: start it. */
export type CallHandle = { start: () => void };

async function errorOf(res: Response): Promise<string> {
  const body = await res.json().catch(() => null);
  return body?.error ?? `Request failed (${res.status})`;
}

/**
 * The live side of the demo's call. Just the orb: its microphone button starts the call.
 *
 * A call is realtime when ElevenLabs Realtime is available: one open session
 * hears the owner and speaks, and hands what was said to the same agent as a
 * text would go to. Otherwise the call takes turns: the microphone is recorded
 * and transcribed by ElevenLabs, the transcript goes to the agent, and
 * ElevenLabs reads the reply aloud. Then it listens again.
 */
export function LiveCall({
  ref,
  onRecording,
  off,
  busy,
  ask,
  sessionId,
  last,
}: {
  /** Lets the recording's microphone button start the call in the same tap. */
  ref?: Ref<CallHandle>;
  /** Play the recorded call instead. */
  onRecording: () => void;
  /** True when the agent cannot take a message right now. */
  off: boolean;
  busy: boolean;
  /** Send what the owner said to the agent. Resolves to its reply, or null if there was none. */
  ask: (shown: string, content: string) => Promise<string | null>;
  sessionId: () => string;
  /** The newest spoken exchange, to show under the orb. */
  last?: { shown: string; reply?: string; error?: string };
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [inCall, setInCall] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  /** True while the call is one open realtime session. */
  const [realtime, setRealtime] = useState(false);
  /** True while a call is being set up. */
  const [connecting, setConnecting] = useState(false);
  const session = useRef<RealtimeCall | null>(null);
  /** Whether the agent is answering, for callbacks that outlive a render. */
  const busyNow = useRef(busy);
  useEffect(() => {
    busyNow.current = busy;
  });
  /** True while a call is on. A ref, because the listen-reply-listen loop runs in callbacks that outlive a render. */
  const onCall = useRef(false);
  /** Bumped whenever the current exchange is abandoned, so late answers are dropped. */
  const seq = useRef(0);
  const mic = useRef<MediaStream | null>(null);
  /** Ends the message being recorded. `send` false throws it away. */
  const finish = useRef<((send: boolean) => void) | null>(null);
  const meter = useRef<AudioContext | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);

  useEffect(
    () => () => {
      onCall.current = false;
      seq.current++;
      finish.current?.(false);
      session.current?.stop();
      mic.current?.getTracks().forEach((t) => t.stop());
      meter.current?.close().catch(() => {});
      player.current?.pause();
    },
    [],
  );

  /** The microphone, asked for once per call. Null when the browser will not give it. */
  async function openMic(): Promise<MediaStream | null> {
    try {
      return (mic.current ??= await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }));
    } catch {
      return null;
    }
  }

  /** Hand what the owner said on a realtime call to the agent, once it is free. */
  async function relay(said: string): Promise<{ reply: string } | { error: string }> {
    for (let waited = 0; busyNow.current && waited < 60_000; waited += 100) await new Promise((r) => setTimeout(r, 100));
    // One more tick, so the thread has also seen that the last answer finished.
    await new Promise((r) => setTimeout(r, 0));
    const reply = await ask(said, voiceContent(said));
    return reply ? { reply } : { error: "The agency's assistant could not answer, so nothing was changed." };
  }

  /** Start the call as one realtime session, or take turns if that is not available. */
  async function connect() {
    const turn = ++seq.current;
    setConnecting(true);
    setPhase("thinking");
    const stream = await openMic();
    const current = () => seq.current === turn && onCall.current;
    if (!stream) {
      setConnecting(false);
      setNote("This browser could not use the microphone. Play a sample message instead.");
      return endCall();
    }
    try {
      const ctx = (meter.current ??= new AudioContext());
      await ctx.resume();
      const started = await startRealtime({
        sessionId: sessionId(),
        stream,
        ctx,
        ask: relay,
        onPhase: (p) => current() && setPhase(p),
        onNote: (n) => current() && setNote(n),
        onEnd: (reason) => {
          if (!current()) return;
          session.current = null;
          endCall();
          setNote(reason);
        },
      });
      if (!current()) return started.stop();
      session.current = started;
      setRealtime(true);
      setConnecting(false);
    } catch (err) {
      if (!current()) return;
      setConnecting(false);
      if (!(err instanceof RealtimeUnavailable)) console.error("realtime call failed to start:", err);
      // Say why only when ElevenLabs gave a reason; switched off on the server is not a fault.
      const why = err instanceof Error ? err.message : "";
      if (why) setNote(`Realtime voice is not available, so this call takes turns. ${why}`);
      listen();
    }
  }

  /** After the agent has spoken (or could not): listen again on a call, otherwise rest. */
  function next() {
    if (onCall.current) listen();
    else setPhase("idle");
  }

  /** Read the reply aloud with ElevenLabs. */
  async function speak(text: string, turn: number) {
    setPhase("speaking");
    try {
      const res = await fetch("/api/voice/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, session_id: sessionId() }) });
      if (!res.ok) throw new Error(await errorOf(res));
      const url = URL.createObjectURL(await res.blob());
      if (seq.current !== turn) return URL.revokeObjectURL(url);
      const audio = (player.current ??= new Audio());
      const done = () => {
        URL.revokeObjectURL(url);
        audio.onended = audio.onpause = audio.onerror = null;
        if (seq.current === turn) next();
      };
      audio.onended = audio.onpause = audio.onerror = done;
      audio.src = url;
      await audio.play();
    } catch (err) {
      if (seq.current !== turn) return;
      setNote(`The reply could not be read aloud, so it is written below. ${err instanceof Error ? err.message : ""}`.trim());
      // Do not start listening over a failed voice: let the owner read first.
      setPhase(onCall.current ? "paused" : "idle");
    }
  }

  /** One spoken exchange: send what the owner said, then speak the answer. */
  async function say(text: string) {
    const turn = ++seq.current;
    player.current ??= new Audio();
    setNote(null);
    setPhase("thinking");
    const reply = await ask(text, voiceContent(text));
    if (seq.current !== turn) return;
    if (!reply) return setPhase(onCall.current ? "paused" : "idle");
    await speak(reply, turn);
  }

  /** Turn the recording into words with ElevenLabs, then hand them to the agent. */
  async function hear(audio: Blob) {
    const turn = ++seq.current;
    setPhase("thinking");
    try {
      const form = new FormData();
      form.set("audio", audio);
      form.set("session_id", sessionId());
      const res = await fetch("/api/voice/listen", { method: "POST", body: form });
      if (!res.ok) throw new Error(await errorOf(res));
      const { text } = (await res.json()) as { text: string };
      if (seq.current !== turn) return;
      if (!text) {
        setNote("No words were heard, so nothing was sent. Tap the orb and try again.");
        return setPhase("paused");
      }
      await say(text);
    } catch (err) {
      if (seq.current !== turn) return;
      setNote(err instanceof Error ? err.message : String(err));
      setPhase("paused");
    }
  }

  /** Record the owner until they pause, tap the orb, or run out of time. */
  async function listen() {
    const turn = ++seq.current;
    setPhase("listening");
    if (!(await openMic())) {
      setNote("This browser could not use the microphone. Play a sample message instead.");
      return endCall();
    }
    if (seq.current !== turn || !onCall.current) {
      // The call ended while the browser was asking for the microphone.
      if (!onCall.current) {
        mic.current?.getTracks().forEach((t) => t.stop());
        mic.current = null;
      }
      return;
    }
    const stream = mic.current!;
    let rec: MediaRecorder;
    let ctx: AudioContext;
    try {
      rec = new MediaRecorder(stream);
      ctx = meter.current ??= new AudioContext();
      await ctx.resume();
    } catch {
      setNote("This browser cannot record audio. Play a sample message instead.");
      return endCall();
    }
    const take = record(stream, rec, ctx);
    finish.current = take.end;
    const audio = await take.done;
    if (finish.current === take.end) finish.current = null;
    if (seq.current !== turn || !onCall.current) return;
    if (!audio) return setPhase("paused");
    hear(audio);
  }

  function startCall() {
    if (off) return;
    setNote(null);
    onCall.current = true;
    setInCall(true);
    // Made during the tap, so the browser lets it play the reply later.
    player.current ??= new Audio();
    try {
      meter.current ??= new AudioContext();
    } catch {}
    connect();
  }

  function endCall() {
    onCall.current = false;
    seq.current++;
    setInCall(false);
    setConnecting(false);
    setRealtime(false);
    session.current?.stop();
    session.current = null;
    finish.current?.(false);
    mic.current?.getTracks().forEach((t) => t.stop());
    mic.current = null;
    player.current?.pause();
    setPhase("idle");
  }

  /** The orb is the one control on a call: start, send now, interrupt, or speak again. */
  function tapOrb() {
    if (phase === "idle") startCall();
    else if (session.current) session.current.interrupt();
    else if (phase === "listening") finish.current?.(true);
    else if (phase === "speaking") {
      // Pausing ends the reply; with nothing playing yet, move on directly.
      if (player.current && !player.current.paused) player.current.pause();
      else {
        seq.current++;
        next();
      }
    } else if (phase === "paused") listen();
  }

  useImperativeHandle(ref, () => ({ start: startCall }));

  const can = !off;
  const label = connecting ? "Connecting…" : (realtime ? REALTIME_PHASE : PHASE)[phase];

  return (
    <div className="flex flex-col items-center text-center">
      <Orb
        state={phase}
        buttons={
          phase === "idle"
            ? [
                { icon: "play", label: "Play the recorded call", onClick: onRecording, disabled: busy },
                { icon: "mic", label: "Try it live: call the agent", onClick: startCall, disabled: off || busy },
              ]
            : [{ icon: ICON[phase], label, onClick: tapOrb, disabled: phase === "thinking" }]
        }
      />
      <div className="mt-4 text-sm font-medium text-slate-900" aria-live="polite">
        {label}
      </div>
      {inCall && (
        <button onClick={endCall} className="mt-3 inline-flex h-9 shrink-0 items-center rounded-full bg-rose-600 px-4 text-xs font-medium text-white">
          End call
        </button>
      )}
      {note && (
        <div role="status" className="mt-3 text-[11px] leading-relaxed text-rose-700">
          {note}
        </div>
      )}

      {last && (
        <div className="mt-3 w-full max-w-sm space-y-2 text-left text-[12px] leading-snug">
          <div className="text-slate-500">
            <span className="font-semibold text-slate-700">You said:</span> {last.shown}
          </div>
          {last.reply && (
            <div className="whitespace-pre-line text-slate-900">
              <span className="font-semibold">Agency:</span> {last.reply}
            </div>
          )}
          {last.error && <div className="text-rose-700">{last.error}</div>}
        </div>
      )}

      <div className="mt-4 flex flex-wrap justify-center gap-1.5">
        {SAMPLES.map((v, k) => (
          <button key={v} onClick={() => say(v)} disabled={!can || busy || phase !== "idle"} title={v} className="shrink-0 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] whitespace-nowrap text-slate-700 hover:bg-slate-50 disabled:opacity-40">
            🎙 Sample message {k + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
