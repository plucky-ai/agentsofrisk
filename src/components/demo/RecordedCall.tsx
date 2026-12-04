"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import call from "@/content/sample-call.json";
import type { CallHandle } from "./LiveCall";
import { Orb } from "./ui";

// The conversation in src/content/sample-call.json was produced by sending the
// owner's three messages to the deployed agent (POST /api/chat) and saving its
// replies unedited. Both sides were then read aloud with ElevenLabs. How to
// redo it after the agent changes: docs/ELEVENLABS.md.

/** What each tool call means to someone who does not read tool names. */
const STEP: Record<string, (n: number) => string> = {
  get_submission_file: () => "Read the file",
  submit_extraction: () => "Checked the application details",
  request_document: (n) => `Requested ${n} document${n === 1 ? "" : "s"}`,
  check_appetite: () => "Checked the market's guide",
  hand_off_submission: () => "Handed the file to the broker",
  escalate_to_broker: () => "Passed it to the broker",
};

function steps(tools: string[]): string[] {
  const counts = new Map<string, number>();
  for (const t of tools) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].map(([tool, n]) => STEP[tool]?.(n) ?? tool);
}

const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, "0")}`;

/** The clips in the order they are heard: the owner, then the agent, for each turn. */
const CLIPS = call.turns.flatMap((t) => [
  { agent: false, name: "Dana, the owner", src: t.ownerAudio, secs: t.ownerSecs, text: t.said, steps: [] as string[] },
  { agent: true, name: "The agency's assistant", src: t.agentAudio, secs: t.agentSecs, text: t.reply, steps: steps(t.tools) },
]);
const TOTAL = CLIPS.reduce((n, c) => n + c.secs, 0);
const DATE = new Date(call.recordedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

/**
 * The recorded side of the demo's call: the owner and the agent, read aloud by
 * ElevenLabs. Just the orb: its play button plays the whole call, and the words
 * being said appear under it. Its microphone button hands over to the live call.
 * `onPlaying` is told which clip is playing, or null.
 */
export function RecordedCall({
  ref,
  live,
  backup,
  onLive,
  onPlaying,
}: {
  /** Lets the live call's play button start the recording in the same tap. */
  ref?: Ref<CallHandle>;
  /** Why a live call cannot start, or null when it can. */
  live: string | null;
  /** Why a live call failed and this recording took over, or null when it was chosen. */
  backup?: string | null;
  onLive: () => void;
  onPlaying?: (clip: number | null) => void;
}) {
  /** Index into CLIPS of the clip that is playing. */
  const [playing, setPlaying] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);

  /** The clips held in memory once fetched, so the backup still plays if the network drops after the page has loaded. */
  const held = useRef<(string | undefined)[]>([]);

  useEffect(() => {
    let gone = false;
    const urls = held.current;
    CLIPS.forEach((c, i) => {
      fetch(c.src)
        .then((r) => (r.ok ? r.blob() : Promise.reject()))
        .then((b) => {
          if (!gone) urls[i] = URL.createObjectURL(b);
        })
        .catch(() => {});
    });
    return () => {
      gone = true;
      player.current?.pause();
      urls.forEach((u) => u && URL.revokeObjectURL(u));
      urls.length = 0;
    };
  }, []);

  function stop() {
    player.current?.pause();
    onPlaying?.(null);
    setPlaying(null);
  }

  function start(index: number) {
    const audio = (player.current ??= new Audio());
    audio.onended = () => (index + 1 < CLIPS.length ? start(index + 1) : stop());
    audio.src = held.current[index] ?? CLIPS[index].src;
    setFailed(false);
    audio.play().catch((err) => {
      // Starting another clip interrupts this one. That is not a failure.
      if (err?.name === "AbortError") return;
      setFailed(true);
      stop();
    });
    onPlaying?.(index);
    setPlaying(index);
  }

  useImperativeHandle(ref, () => ({ start: () => start(0) }));

  const now = playing === null ? null : CLIPS[playing];
  const status = failed ? "This browser could not play the recording. Tap play to try again." : !now ? "Play a recorded call, or try it live" : now.agent ? "The assistant is speaking. Tap to stop." : "Dana is speaking. Tap to stop.";

  return (
    <div className="flex flex-col items-center text-center">
      <Orb
        state={now ? (now.agent ? "speaking" : "listening") : "idle"}
        buttons={
          now
            ? [{ icon: "stop", label: "Stop the recording", onClick: stop }]
            : [
                { icon: "play", label: `Play the recorded call (${clock(TOTAL)})`, onClick: () => start(0) },
                { icon: "mic", label: live ?? "Try it live: call the agent", onClick: onLive, disabled: live !== null },
              ]
        }
      />
      <div className="mt-6 text-sm font-medium text-slate-900" aria-live="polite">
        {status}
      </div>
      <div className="mt-1 text-[11px] text-slate-500">{now ? "A recording. Both voices are ElevenLabs." : (live ?? "▶ plays a recording. 🎙 is a live call. Both voices are ElevenLabs.")}</div>
      {backup && (
        <div role="status" className="mt-3 max-w-sm text-[11px] leading-relaxed text-rose-700">
          The live call stopped: {/[.!?]$/.test(backup) ? backup : `${backup}.`} This is the recorded call instead.
        </div>
      )}
      {now && (
        <div className="mt-4 max-w-sm text-left text-[12px] leading-snug whitespace-pre-line text-slate-900">
          <span className="font-semibold">{now.name}:</span> {now.text}
          {now.steps.length > 0 && <div className="mt-1.5 text-[11px] text-slate-500">{now.steps.join(" · ")}</div>}
        </div>
      )}
      <div className="mt-4 max-w-sm text-[11px] leading-relaxed text-slate-500">
        A test call, not a customer. Dana&apos;s side is a script. The assistant&apos;s replies are what the live agent answered to those messages on {DATE}, unedited. The business and the people are fictional.
      </div>
    </div>
  );
}

/**
 * The debug view of the recorded call: what the agent did on each turn when the
 * recording was made. `playing` is the index of the clip being heard, if any.
 */
export function CallSteps({ playing }: { playing: number | null }) {
  return (
    <>
      <div className="text-slate-500">
        Recorded {DATE} · {call.model} · agent {call.agentId} · session {call.sessionId}. These are the steps the live agent took then.
      </div>
      {call.turns.map((t, i) => {
        const active = playing !== null && playing >> 1 === i;
        return (
          <div key={t.ownerAudio} className={active ? "" : "opacity-60"}>
            <div className="font-semibold text-sky-300">
              {active ? "▸" : "▹"} Voice message {i + 1}: {t.said.slice(0, 70)}
              {t.said.length > 70 ? "…" : ""}
            </div>
            <div className="mt-1 space-y-1 border-l border-slate-700 pl-3 font-mono text-[11px]">
              {t.tools.map((tool, k) => (
                <div key={k} className="text-emerald-300">
                  tool {tool} <span className="text-slate-500">· {STEP[tool]?.(1) ?? "ran"}</span>
                </div>
              ))}
              {t.guard && <div className="text-amber-300">Guard triggered: {t.guard}</div>}
              <div className="text-[10px] text-slate-500">answered in {(t.answeredMs / 1000).toFixed(1)}s</div>
            </div>
          </div>
        );
      })}
    </>
  );
}
