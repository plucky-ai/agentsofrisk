"use client";

import { useEffect, useRef, useState } from "react";
import call from "@/content/sample-call.json";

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
 * The Talk phone of the demo: a recorded call between the owner and the agent,
 * read aloud by ElevenLabs. The orb plays the whole call; each message can also
 * be played on its own. `onPlaying` is told which clip is playing, or null.
 */
export function RecordedCall({ onPlaying }: { onPlaying?: (clip: number | null) => void }) {
  /** Index into CLIPS of the clip that is playing. */
  const [playing, setPlaying] = useState<number | null>(null);
  /** True while playing the whole call, so each clip starts the next. */
  const [whole, setWhole] = useState(false);
  const [failed, setFailed] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);
  const rows = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => () => player.current?.pause(), []);

  useEffect(() => {
    if (playing !== null) rows.current[playing]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [playing]);

  function stop() {
    player.current?.pause();
    onPlaying?.(null);
    setPlaying(null);
    setWhole(false);
  }

  function start(index: number, continueAfter: boolean) {
    const audio = (player.current ??= new Audio());
    audio.onended = () => (continueAfter && index + 1 < CLIPS.length ? start(index + 1, true) : stop());
    audio.src = CLIPS[index].src;
    setFailed(false);
    audio.play().catch((err) => {
      // Starting another clip interrupts this one. That is not a failure.
      if (err?.name === "AbortError") return;
      setFailed(true);
      stop();
    });
    onPlaying?.(index);
    setPlaying(index);
    setWhole(continueAfter);
  }

  const now = playing === null ? null : CLIPS[playing];
  const status = failed ? "This browser could not play the recording. The words are below." : !now ? `Play the recorded call (${clock(TOTAL)})` : now.agent ? "The assistant is speaking. Tap to stop." : "Dana is speaking. Tap to stop.";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col items-center px-5 pt-5 pb-4 text-center">
        <button onClick={() => (playing === null ? start(0, true) : stop())} aria-label={playing === null ? "Play the recorded call" : "Stop"} className={`orb orb--small ${now ? (now.agent ? "orb--speaking" : "orb--listening") : "orb--idle"}`} />
        <div className="mt-4 text-sm font-medium text-slate-900" aria-live="polite">
          {status}
        </div>
        <div className="mt-1 text-[11px] text-slate-500">A recording. Both voices are ElevenLabs.</div>
      </div>

      <ol className="min-h-0 flex-1 space-y-2 overflow-y-auto border-t border-slate-200 px-3 py-3 text-[13px] leading-snug">
        {CLIPS.map((c, i) => {
          const active = playing === i;
          return (
            <li
              key={c.src}
              ref={(el) => {
                rows.current[i] = el;
              }}
              className={`flex items-start gap-2 ${c.agent ? "" : "flex-row-reverse"}`}
            >
              <button
                onClick={() => (active && !whole ? stop() : start(i, false))}
                aria-label={`${active && !whole ? "Stop" : "Play"}: ${c.name}, ${clock(c.secs)}`}
                className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[10px] transition-colors ${active ? "bg-indigo-600 text-white" : "border border-slate-200 text-slate-700 hover:bg-slate-50"}`}
              >
                <span aria-hidden>{active && !whole ? "■" : "▶"}</span>
              </button>
              <div className={`max-w-[82%] rounded-2xl px-3 py-2 whitespace-pre-line ${c.agent ? "rounded-bl-md bg-slate-100 text-slate-900" : "rounded-br-md bg-indigo-600 text-white"} ${active ? "outline-2 outline-offset-2 outline-indigo-400" : ""}`}>
                <div className={`text-[11px] font-medium ${c.agent ? "text-slate-500" : "text-white/70"}`}>
                  {c.name} · {clock(c.secs)}
                </div>
                <div className="mt-0.5">{c.text}</div>
                {c.steps.length > 0 && <div className="mt-2 border-t border-slate-300 pt-1.5 text-[11px] text-slate-500">{c.steps.join(" · ")}</div>}
              </div>
            </li>
          );
        })}
        <li className="px-1 pt-2 text-[11px] leading-relaxed text-slate-500">
          A test call, not a customer. Dana&apos;s side is a script. The assistant&apos;s replies are what the live agent answered to those messages on {DATE}, unedited, and the notes under each one are the steps it took. The business and the people are fictional.
        </li>
      </ol>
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
